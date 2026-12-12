import type {PublicSave} from '../../../shared/types.js';
type Entity = PublicSave['scene']['entities'][number];
const slots: Readonly<Record<string, {slot:string; scenes:readonly string[]}>>={
 'side:water-names':{slot:'elian',scenes:['archive-1','archive-3']},
 'side:borrowed-memory':{slot:'sera',scenes:['archive-5','archive-7']},
};
/** Private candidate only. Missing assets and wrong entity kinds keep standard presentation. */
export function sideNpcPreviewSlot(entity:Entity, sceneId:string, optedIn:ReadonlySet<string>, verified:ReadonlySet<string>){
 if(entity.kind!=='npc'||!Object.hasOwn(slots,entity.id))return;
 const candidate=slots[entity.id];
 if(candidate.scenes.includes(sceneId)&&optedIn.has(candidate.slot)&&verified.has(candidate.slot))return candidate.slot;
}
