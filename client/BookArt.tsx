import type {Journey} from '../shared/journey';
/** Public chapter art. Each illustration is requested only on the page where it appears. */
export function chapterArt(chapter:number){
 const scene=['relay','archive','market','roots','choir','depth','morning'][chapter-1]??'relay';
 return '/assets/illustrations/'+scene+'.webp';
}
export function crossingArt(journey:Journey){
 if(journey.guest)return chapterArt(journey.chapter);
 if(journey.stop)return '/assets/illustrations/'+journey.stop+'.webp';
 if(journey.stage==='vow')return chapterArt(7);
 const landing=journey.location??({2:'slipway',4:'doorstep',6:'workshop'} as Record<number,string>)[journey.chapter];
 return landing?'/assets/illustrations/'+landing+'.webp':chapterArt(journey.chapter);
}
export function BellMark(){
 return <svg width="32" height="36" viewBox="0 0 40 44" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
  <path d="M20 1 38 12v20L20 43 2 32V12zM2 12l10 2 8-13 8 13 10-2M2 32l9-4m18 0 9 4M12 34l8 9 8-9"/>
  <path d="M9 28c6-5 1-15 11-15s5 10 11 15H9ZM20 10v3m-2 18a2 2 0 0 0 4 0M12 25h16"/>
 </svg>;
}
export function Flourish(){
 return <span aria-hidden="true" className="flourish"><i/><i/><i/></span>;
}
