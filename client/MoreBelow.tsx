import {useEffect,useRef,useState} from 'react';
import {endsBelow} from './more-below';

/** #279 The last child of a scrolling panel: a quiet "More below" on its bottom edge while its end is out of sight. The browser reports the crossing (resize and new content included), so nothing is measured per frame. */
export default function MoreBelow(){
 const end=useRef<HTMLElement>(null),[clipped,setClipped]=useState(false);
 useEffect(()=>{
  const el=end.current;if(!el?.parentElement||typeof IntersectionObserver!=='function')return;
  const watch=new IntersectionObserver(entries=>setClipped(endsBelow(entries.at(-1)!)),{root:el.parentElement});
  watch.observe(el);return()=>watch.disconnect();
 },[]);
 return <><i ref={end} className="more-end" aria-hidden="true"/>{clipped&&<span className="more-cue" aria-hidden="true"><span>More below <b>▾</b></span></span>}</>;
}
