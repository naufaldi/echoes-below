import {CHAPTER_PAGES} from '../../shared/chapter-pages.js';
/** Runs before the game in each frame: opens the case's save, fixes preferences and listens for failures. */
const q=new URLSearchParams(location.search),saveId=q.get('save')!,audit={roots:new Set<any>(),errors:[] as string[],contexts:new Set<any>()};
Object.assign(window,{__audit:audit,__REACT_DEVTOOLS_GLOBAL_HOOK__:{supportsFiber:true,isDisabled:false,renderers:new Map(),inject:()=>1,checkDCE(){},onCommitFiberRoot:(_:number,root:any)=>{audit.roots.add(root);},onCommitFiberUnmount(){},onPostCommitFiberRoot(){},setStrictMode(){}}});
const settings:Record<string,string>={'echoes-guide-seen':'seen','echoes-motion-choice':q.get('motion')!,['echoes-chapter-pages:'+saveId]:JSON.stringify(CHAPTER_PAGES.flatMap(p=>['title:'+p.chapter,'recap:'+p.chapter]))};
Storage.prototype.getItem=key=>settings[key]??null;Storage.prototype.setItem=(key,value)=>{settings[key]=String(value);};
const note=(e:unknown)=>{audit.errors.push(String(e instanceof Error?e.message:e).slice(0,200));};
addEventListener('error',e=>{const src=(e.target as any)?.src??(e.target as any)?.href;if(e.message||String(src).startsWith(location.origin))note(e.message||'Could not load '+src);},true);
addEventListener('unhandledrejection',e=>note(e.reason));
const log=console.error;console.error=(...a)=>{note(a.map(x=>x instanceof Error?x.message:x).join(' '));log.apply(console,a);};
const open=window.fetch.bind(window);
window.fetch=(url,init)=>String(url).startsWith('/api/dev/preview/')?open('/api/saves/'+saveId):open(url,init);
const context=HTMLCanvasElement.prototype.getContext as any;
HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,...a:any[]){const c=context.apply(this,a);if(c&&String(a[0]).startsWith('webgl'))audit.contexts.add(c);return c;} as any;
