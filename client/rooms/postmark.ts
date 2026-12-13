import type {PostalMark} from '../../shared/journey';
import type {Layout} from './SetPieces';

// The seal and lock must match at a glance. Heights are relative to
// the middle of the impression, facing the positive Z axis.
export function impression(l:Layout,sign:PostalMark,x:number,y:number,z:number){
 if(sign==='hand'){
  l.box('#ffc560',x,y-.062,z,.225,.17,.053);
  for(let i=-1;i<=2;i++)l.box('#ffc560',x-.036+i*.061,y+.092,z,.044,.24-.05*Math.abs(i-.334),.051);
  l.box('#ffc560',x-.145,y-.004,z,.058,.166,.058,0,0,.5);
 }else if(sign==='wing'){
  for(let i=0;i<4;i++)l.box('#ffe1ad',x+i*.031,y-.115+i*.079,z,.217+i*.041,.053,.055,0,0,.286);
 }else{
  l.ring('#ffca70',x,y+.112,z,.089);
  l.stem('#ffca70',x,y-.078,z,.023,.243);
  for(let i=0;i<2;i++)l.box('#ffca70',x+.042,y-.186+i*.065,z,.104,.034,.05);
 }
}
