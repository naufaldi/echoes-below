import {useSyncExternalStore} from 'react';
// #97 Below 1000px (200% zoom on a 1440 or 1920 screen: about 720×450 and 960×475) the HUD stacks: the actions become a bottom drawer and the story box spans the width. Keep in step with style.css.
export const NARROW_QUERY='(max-width: 999px)';
const query=typeof matchMedia==='function'?matchMedia(NARROW_QUERY):null;
/** NAU-477: while a critical page is held, the drawer stays shut so the story box keeps the whole page, and its toggle says why. */
export function drawerToggle({open,held,reply}:{open:boolean;held:boolean;reply:boolean}){return held?{open:false,label:'Read on to choose',disabled:true}:{open,label:reply?'Your reply':'What will you do?',disabled:false};}
export function useNarrow(){return useSyncExternalStore(f=>{query?.addEventListener('change',f);return()=>query?.removeEventListener('change',f);},()=>!!query?.matches,()=>false);}
