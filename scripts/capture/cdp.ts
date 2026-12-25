import type {ChildProcess} from 'node:child_process';
import type {Readable,Writable} from 'node:stream';
/** Chrome DevTools Protocol over the browser's own pipe: no port, no extra package, no browser download. */
export function connect(browser:ChildProcess){
 const out=browser.stdio[3] as Writable,input=browser.stdio[4] as Readable;
 const waiting=new Map<number,{done:(v:any)=>void;fail:(e:Error)=>void}>();let next=0,buffer='',closed:Error|undefined;
 const close=(e:Error)=>{closed??=e;for(const w of waiting.values())w.fail(closed);waiting.clear();};
 input.setEncoding('utf8');
 input.on('data',(chunk:string)=>{buffer+=chunk;for(let end=buffer.indexOf('\0');end>=0;end=buffer.indexOf('\0')){const m=JSON.parse(buffer.slice(0,end));buffer=buffer.slice(end+1);const w=waiting.get(m.id);if(!w)continue;waiting.delete(m.id);if(m.error)w.fail(Error(m.error.message));else w.done(m.result);}});
 input.on('close',()=>close(Error('The browser closed its connection.')));
 browser.on('exit',code=>close(Error(`The browser exited (${code}).`)));
 const send=(method:string,params:object={},sessionId?:string)=>new Promise<any>((done,fail)=>{if(closed)return fail(closed);const id=++next;waiting.set(id,{done,fail});out.write(JSON.stringify({id,method,params,sessionId})+'\0');});
 return {send};
}
