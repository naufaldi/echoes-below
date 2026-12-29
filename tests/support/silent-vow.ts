import assert from 'node:assert/strict';
import {applyAction,legalActions,publicSave,type Save} from '../../server/game.js';
import {endingParagraphs} from '../../client/ending-recap.js';

export const input={name:'Wren',classId:'scout',raceId:'elf',appearanceId:'moss',backgroundId:'envoy'} as const;
export const LEAD='The chime stays silent. No one decides for Larkspur Row.';
export const go=(s:Save,id:string)=>{assert.ok(legalActions(s).some(a=>a.id===id),s.sceneId+' offers '+id);return applyAction(s,id,n=>n);};
export const page=(s:Save)=>{const v=publicSave(s);assert.equal(v.mode,'complete');return {id:v.recap!.endingId,ending:v.ending!,paragraphs:endingParagraphs(v,v.recap!.title,v.recap!.row)};};
export const silent=(s:Save)=>page(go(s,'chime:vow:relay'));
