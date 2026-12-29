import {GameError,type Save,publicSave,sceneTitle,assertSaveVersion} from '../server/game.js';
export interface Statement{bind(...values:unknown[]):Statement;first<T=Record<string,unknown>>():Promise<T|null>;all<T=Record<string,unknown>>():Promise<{results:T[]}>;run():Promise<{success?:boolean;error?:string;meta:{changes:number}}>}
export interface Database{prepare(sql:string):Statement;batch(statements:Statement[]):Promise<Awaited<ReturnType<Statement['run']>>[]>}
export const ADVENTURE_LIMIT=30;
type StoredCommand={hash:string;result:string};
function decodeSave(body:string|null){
 if(body===null)throw new GameError(404,'NOT_FOUND','That adventure is not available on this device.');
 const save=JSON.parse(body) as Save;assertSaveVersion(save);return save;
}
function replay(row:StoredCommand,hash:string){
 if(row.hash!==hash)throw new GameError(409,'COMMAND_REUSED','This action identifier already belongs to another request.');
 return JSON.parse(row.result);
}
export class Store{
 constructor(public db:Database,public owner:string){}
 async read(id:string){const row=await this.db.prepare('SELECT body FROM saves WHERE id=? AND owner=?').bind(id,this.owner).first<{body:string}>();return decodeSave(row?.body??null);}
 async readAction(saveId:string,commandId:string,hash:string){
  const row=await this.db.prepare(`SELECT c.hash,c.result,
   CASE WHEN c.id IS NULL THEN (SELECT body FROM saves WHERE id=? AND owner=?) END AS body
   FROM (SELECT 1) LEFT JOIN commands c ON c.owner=? AND c.id=?`)
   .bind(saveId,this.owner,this.owner,commandId).first<StoredCommand|{hash:null;body:string|null}>();
  if(row&&row.hash!==null)return {duplicate:replay(row,hash)};
  return {before:decodeSave(row?.body??null)};
 }
 async create(s:Save){
  const first={id:crypto.randomUUID(),label:sceneTitle(s.sceneId)},body=JSON.stringify({...s,checkpointIds:[...s.checkpointIds,first]});
  // A restored path consumes a library slot too. Check and insert in one write,
  // and only create the checkpoint when this owner's adventure actually exists.
  const [created]=await this.db.batch([
   this.db.prepare('INSERT INTO saves(id,owner,revision,body,updated_at) SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM saves WHERE owner=?)<?').bind(s.id,this.owner,s.revision,body,s.updatedAt,this.owner,ADVENTURE_LIMIT),
   this.db.prepare('INSERT INTO checkpoints(id,owner,save_id,body) SELECT ?,owner,id,body FROM saves WHERE id=? AND owner=?').bind(first.id,s.id,this.owner)
  ]);
  if(!created?.meta.changes)throw new GameError(429,'SAVE_LIMIT',`All ${ADVENTURE_LIMIT} adventure slots are full. Continue an existing adventure.`);
  s.checkpointIds.push(first);return publicSave(s);
 }
 async duplicate(id:string,hash:string){const row=await this.db.prepare('SELECT hash,result FROM commands WHERE owner=? AND id=?').bind(this.owner,id).first<StoredCommand>();return row?replay(row,hash):null;}
 async commit(before:Save,after:Save,commandId:string,hash:string){
  const checkpointId=after.sceneId!==before.sceneId?crypto.randomUUID():null;
  if(checkpointId)after.checkpointIds.push({id:checkpointId,label:sceneTitle(after.sceneId)});
  const result=JSON.stringify(publicSave(after)),body=JSON.stringify(after);
  const statements=[this.db.prepare('INSERT INTO commands(owner,id,save_id,hash,result) SELECT ?,?,?,?,? FROM saves WHERE id=? AND owner=? AND revision=? ON CONFLICT(owner,id) DO NOTHING').bind(this.owner,commandId,after.id,hash,result,before.id,this.owner,before.revision),this.db.prepare('UPDATE saves SET revision=?,body=?,updated_at=? WHERE id=? AND owner=? AND revision=? AND EXISTS(SELECT 1 FROM commands WHERE owner=? AND id=? AND hash=?)').bind(after.revision,body,after.updatedAt,after.id,this.owner,before.revision,this.owner,commandId,hash)];
  if(checkpointId)statements.push(this.db.prepare('INSERT INTO checkpoints(id,owner,save_id,body) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM commands WHERE owner=? AND id=? AND hash=? AND result=?)').bind(checkpointId,this.owner,after.id,body,this.owner,commandId,hash,result));
  const rows=await this.db.batch(statements);
  if(Array.isArray(rows)&&rows.length===statements.length&&statements.every((_,i)=>rows[i]?.success===true&&rows[i].error===undefined&&rows[i].meta?.changes===1))return JSON.parse(result);
  const stored=await this.duplicate(commandId,hash);if(!stored)throw new GameError(409,'STALE_REVISION','Another choice landed first. Reload your adventure.');return stored;
 }
 /** caller has verified ownership by reading the save */
 async history(saveId:string){return (await this.db.prepare('SELECT id,speaker,player_text AS playerText,reply_text AS replyText,created_at AS createdAt FROM dialogues WHERE owner=? AND save_id=? ORDER BY created_at DESC LIMIT 50').bind(this.owner,saveId).all()).results.reverse();}
 /** caller has verified ownership by reading the save */
 async dialogue(saveId:string,speaker:string,playerText:string,text:string){const id=crypto.randomUUID(),createdAt=new Date().toISOString();await this.db.prepare('INSERT INTO dialogues(id,owner,save_id,speaker,player_text,reply_text,created_at) VALUES(?,?,?,?,?,?,?)').bind(id,this.owner,saveId,speaker,playerText,text,createdAt).run();return{id,speaker,text,source:'ai',createdAt};}
}
export async function hash(value:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');}
