import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildApp} from '../../server/app.js';
import type {GameLog,PublicSave} from '../../shared/types.js';

// NAU-517: "The story so far" must still hold the opening, every decision, setback and roll after a long run, across a reload.
export const MIRA='“My brother travelled with these caravans,” Mira says. “His name is Tavin. I would like to find more than his footprints.”';
export const OREN='“We bring back everyone we can,” Oren answers. “That is the promise I can keep.”';
export type Written=GameLog&{inFight:boolean};
export type Page={battle?:{title:string;exchanges:number};speaker?:string;text?:string;source?:string;check?:unknown};
export const same=(page:Page|GameLog,line:GameLog)=>page.speaker===line.speaker&&page.text===line.text&&page.source===line.source&&JSON.stringify(page.check??null)===JSON.stringify(line.check??null);
async function openJournal(database:string){
 const app=await buildApp({database,ai:false,dice:n=>n});
 const csrf=(await app.inject({url:'/api/session'})).json().csrfToken as string;
 const get=async(url:string)=>{const r=await app.inject({url});return {status:r.statusCode,data:r.json()};};
 const post=async(url:string,payload:object)=>{const r=await app.inject({url,method:'POST',headers:{'x-csrf-token':csrf},payload});return {status:r.statusCode,data:r.json()};};
 /** The journal as the player rereads it: the earlier pages, then the lines still on the save, oldest first. */
 const story=async(id:string)=>{const save=await get('/api/saves/'+id),journal=await get('/api/saves/'+id+'/journal');assert.equal(save.status,200);assert.equal(journal.status,200,JSON.stringify(journal.data));return {save:save.data as PublicSave,missing:journal.data.missing as boolean,pages:[...journal.data.pages as Page[],...(save.data as PublicSave).logs]};};
 return {app,get,post,story};
}
export function tempDb(t:{after(fn:()=>Promise<void>):void}){
 const dir=mkdtempSync(join(tmpdir(),'journal-')),database=join(dir,'echoes.sqlite');
 let current:Awaited<ReturnType<typeof openJournal>>|undefined;
 // Windows keeps the SQLite files locked until Fastify's onClose hook finishes.
 t.after(async()=>{await current?.app.close();rmSync(dir,{recursive:true,force:true});});
 return {database,async reopen(){await current?.app.close();return current=await openJournal(database);}};
}
