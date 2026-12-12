import type {Actor} from '../shared/types.js';

export const PROJECTILE_FLIGHT_SECONDS=.38;
export function projectileStyle(kind:'ranged'|'spell',source:Pick<Actor,'enemyRole'>,hasPrivateVenomSocket=false){
 // Curated records Resonant bolt as a ranged attack. Its Cast_Spell clip and sound share the spell release.
 return kind==='spell'||source.enemyRole==='resonant_adept'?'spell':source.enemyRole==='slime_spitter'?'acid':source.enemyRole==='venom_stalker'&&hasPrivateVenomSocket?'venom':'arrow';
}
export function acidFloaterDelay(style:'acid'|'venom'|'arrow'|'spell'|undefined,reduced:boolean,releaseSeconds:number){
 return (style==='acid'||style==='venom')&&!reduced?(releaseSeconds+PROJECTILE_FLIGHT_SECONDS)*1000:0;
}

/** A saved miss flies beside the target. This never changes target or damage. */
export function acidMissEnd(start:[number,number,number],end:[number,number,number],height=0):[number,number,number]{
 const clearance=Math.max(.62,height*.53);
 const dx=end[0]-start[0],dz=end[2]-start[2],len=Math.hypot(dx,dz);
 return len>.001?[end[0]-clearance*dz/len,end[1],end[2]+clearance*dx/len]:[end[0]+clearance,end[1],end[2]];
}
