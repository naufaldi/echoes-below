import {guardV3PrivateContactUrl} from './guard-private-contact.js';
import {renderCharacterAsset,isRoguePreview} from './rogue-preview.js';
import type {Actor} from '../shared/types.js';
import {ENEMY_ROLES} from '../shared/enemy-roles.js';

/** Role-specific presentation slots, independent of shared model classes and saved outcomes. */
export const HERO_SLOTS={guardian:'fighter',scout:'rogue',adept:'wizard',cleric:'cleric'} as const;
const HUMAN_HERO_VARIANTS:Readonly<Record<string,string>>={guardian:'human-fighter',scout:'human-rogue'};
const NPC_SLOTS:Readonly<Record<string,string>>={
 scrit:'scrit',apprentice:'ilyra','ink-apprentice':'ilyra','field-medic':'field-medic',guards:'goblin-guard','guard-extra':'goblin-guard',vark:'commander-vark',courier:'courier','index-librarian':'ilyra','side:ferry-return':'ferryman','ally:ferry-return':'ferryman','ally:medic-return':'field-medic',
};
const ARCHIVE_SIDE_NPCS:Readonly<Record<string,{slot:string;name:string}>>={
 'side:water-names':{slot:'elian',name:'Elian, the ferry clerk'},
 'side:borrowed-memory':{slot:'sera',name:'Sera, the witness keeper'},
};
const NPC_NAMES:Readonly<Record<string,string>>={'keeper neris':'keeper-neris','the ferryman':'ferryman','warden ys':'warden-ys','archivist sel':'archivist-sel','conductor aras':'conductor-aras','surveyor tavin':'tavin','tavin, surveyor':'tavin','tavin':'tavin','ilyra, restored librarian':'ilyra','the courier':'courier'};
// Stable combatant IDs from server/encounters.ts. The ordinary roles remain reusable.
const NAMED_ENCOUNTERS:Readonly<Record<string,{slot:string;role:Actor['enemyRole'];name:string}>>={
 vark:{slot:'commander-vark',role:'hobgoblin_commander',name:'commander vark'},
 'roots-6-foe-1':{slot:'rootbound-warden',role:'bone_warden',name:'the rootbound warden'},
 'archive-7-foe-1':{slot:'archivist-sel',role:'bone_warden',name:'archivist sel'},
 'market-7-foe-1':{slot:'council-marshal-rusk',role:'hobgoblin_commander',name:'council marshal rusk'},
 'choir-7-foe-1':{slot:'conductor-aras',role:'resonant_adept',name:'conductor aras'},
 'depth-7-foe-1':{slot:'heart-custodian',role:'core_colossus',name:'the heart’s custodian'},
};
const LEGACY_ENEMIES:Readonly<Record<string,string>>={'goblin sentry':'goblin-guard','goblin guard':'goblin-guard','commander vark':'commander-vark'};
function lookup(map:Readonly<Record<string,string>>,key:string){return Object.hasOwn(map,key)?map[key]:undefined;}
export const CHARACTER_PREVIEW_SLOTS=[...Object.values(HERO_SLOTS),...Object.values(HUMAN_HERO_VARIANTS),...Object.values(ARCHIVE_SIDE_NPCS).map(n=>n.slot),...new Set([...Object.values(NPC_SLOTS),...Object.values(NPC_NAMES),...Object.values(LEGACY_ENEMIES),...Object.values(NAMED_ENCOUNTERS).map(n=>n.slot),...Object.keys(ENEMY_ROLES).map(role=>role.replaceAll('_','-'))])];
type VisualActor=Pick<Actor,'id'|'classId'>&Partial<Pick<Actor,'name'|'enemyRole'|'side'|'assetId'|'raceId'>>&{entityKind?:'npc'};
export function archiveSideNpcSlot(subject:Pick<VisualActor,'id'|'name'|'entityKind'>){
 const npc=Object.hasOwn(ARCHIVE_SIDE_NPCS,subject.id)?ARCHIVE_SIDE_NPCS[subject.id]:undefined;
 return subject.entityKind==='npc'&&npc?.name===subject.name?npc?.slot:undefined;
}
export function characterSlot(a:VisualActor):string|undefined{
 const namedEncounter=Object.hasOwn(NAMED_ENCOUNTERS,a.id)?NAMED_ENCOUNTERS[a.id]:undefined;
 if(a.side==='enemy'&&namedEncounter&&(a.enemyRole?namedEncounter.role===a.enemyRole:(a.name??'').toLowerCase()===namedEncounter.name))return namedEncounter.slot;
 if(a.enemyRole&&Object.hasOwn(ENEMY_ROLES,a.enemyRole))return a.enemyRole.replaceAll('_','-');
 const named=archiveSideNpcSlot(a)??lookup(NPC_SLOTS,a.id)??(a.side==='enemy'?lookup(NPC_NAMES,(a.name??'').toLowerCase()):undefined);
 if(named)return named;
 if(a.side==='enemy')return lookup(LEGACY_ENEMIES,(a.name??'').toLowerCase().replace(/ \d+$/,''));
 return Object.hasOwn(HERO_SLOTS,a.classId)?HERO_SLOTS[a.classId as keyof typeof HERO_SLOTS]:undefined;
}
export function previewCharacterUrl(actor:VisualActor){
 if(!import.meta.env?.DEV||typeof window==='undefined'||window.location.hostname!=='127.0.0.1')return;
 const optedIn=new URLSearchParams(window.location.search).get('characterPreview')?.split(',')??[];
 const slot=previewSlot(actor,optedIn);
 if(slot==='goblin-guard'&&actor.side==='enemy'&&new URLSearchParams(window.location.search).get('guardContact')==='v3')return guardV3PrivateContactUrl;
 if(slot)return '/__echoes_character_review/'+slot+'.glb';
}

export function previewSlot(actor:VisualActor,optedIn:readonly string[]){
 const slot=characterSlot(actor);
 const heroSlot=lookup(HERO_SLOTS,actor.classId);
 const humanVariant=(!actor.side||actor.side==='party')&&(actor.raceId??'human')==='human'&&slot===heroSlot?lookup(HUMAN_HERO_VARIANTS,actor.classId):undefined;
 if(humanVariant&&optedIn.includes(humanVariant))return humanVariant;
 return slot&&optedIn.includes(slot)?slot:undefined;
}

/** Shared world/portrait asset choice, including the stock fallback for a missing private file. */
export function characterPresentation(actor:VisualActor){
 const baseline={asset:renderCharacterAsset(actor),preserveAsset:Boolean(isRoguePreview(actor))};
 const preview=previewCharacterUrl(actor);
 return {primary:preview?{asset:preview,preserveAsset:true}:baseline,baseline};
}
