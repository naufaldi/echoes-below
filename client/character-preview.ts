import {releaseCast,releasedModel} from './release-media.js';
import {guardV3PrivateContactUrl} from './guard-private-contact.js';
import {renderCharacterAsset,isRoguePreview} from './rogue-preview.js';
import type {Actor} from '../shared/types.js';
import {ENEMY_ROLES} from '../shared/enemy-roles.js';

/** Role-specific presentation slots, independent of shared model classes and saved outcomes. */
export const HERO_SLOTS={guardian:'fighter',scout:'rogue',adept:'wizard',cleric:'cleric'} as const;
// Only these shipped filenames are eligible for a race-specific body. Match a
// companion first and never let player names or arbitrary save fields select a URL.
const BODIES:Readonly<Record<string,Readonly<Record<string,string>>>>={
 human:{guardian:'human-fighter',scout:'human-rogue'},
 elf:{adept:'elf-wizard',cleric:'elf-cleric'},
 dwarf:{guardian:'dwarf-guard',scout:'dwarf-scout',adept:'dwarf-wizard',cleric:'dwarf-cleric'},
 halfling:{guardian:'halfling-guard',scout:'halfling-scout',adept:'halfling-wizard',cleric:'halfling-cleric'},
};
const NPC_SLOTS:Readonly<Record<string,string>>={
 'local-belfry':'kes-roofer','local-post':'night-clerk','local-barge':'anja-barge','local-press':'vela-press','local-window':'harl-vale','local-kiln':'harl-vale','local-hearth':'harl-vale','local-mint':'bess-mint','local-orchard':'jory-orchard','local-switch':'ren-switch','local-crypt':'sael-choir','local-foundry':'ione-foundry',
 'chime-nell':'nell-vale','little-nell':'nell-vale',scrit:'scrit',apprentice:'ilyra','ink-apprentice':'ilyra','ally:apprentice-testimony':'ilyra','field-medic':'field-medic',guards:'goblin-guard','guard-extra':'goblin-guard',vark:'commander-vark',courier:'courier','index-librarian':'ilyra','index-sentinel':'bone-sentinel','bell-sentry':'goblin-guard','side:ferry-return':'ferryman','ally:ferry-return':'ferryman','ally:medic-return':'field-medic',
};
const SIDE_NPCS:Readonly<Record<string,{slot:string;name:string}>>={
 'side:water-tally':{slot:'sael-choir',name:'Nima, the water carrier'},
 'side:stolen-play':{slot:'courier',name:'Joss, the stage carpenter'},
 'side:echo-child':{slot:'night-clerk',name:'Leth, the clay mender'},
 'side:evacuation-list':{slot:'kes-roofer',name:'Dara, the lift runner'},
 'side:novice-name':{slot:'vela-press',name:'Pell, the slate keeper'},
 'side:unpaid-oath':{slot:'harl-vale',name:'Hale, the memorial mason'},
 'side:shelter-plan':{slot:'ren-switch',name:'Venn, the refuge surveyor'},
 'side:keeper-keepsake':{slot:'bess-mint',name:'Iven, the last courier'},
 'side:water-names':{slot:'elian',name:'Elian, the ferry clerk'},
 'side:borrowed-memory':{slot:'sera',name:'Sera, the witness keeper'},
};
const NPC_NAMES:Readonly<Record<string,string>>={'council marshal rusk':'council-marshal-rusk','the glassblower':'glassblower','keeper neris':'keeper-neris','the ferryman':'ferryman','warden ys':'warden-ys','archivist sel':'archivist-sel','conductor aras':'conductor-aras','surveyor tavin':'tavin','tavin, surveyor':'tavin','tavin':'tavin','ilyra, restored librarian':'ilyra','the courier':'courier'};
// Stable combatant IDs from server/encounters.ts. The ordinary roles remain reusable.
const NAMED_ENCOUNTERS:Readonly<Record<string,{slot:string;role:Actor['enemyRole'];name:string}>>={
 vark:{slot:'commander-vark',role:'hobgoblin_commander',name:'commander vark'},
 'roots-6-foe-1':{slot:'rootbound-warden',role:'bone_warden',name:'the rootbound warden'},
 'archive-7-foe-1':{slot:'archivist-sel',role:'bone_warden',name:'archivist sel'},
 'market-7-foe-1':{slot:'council-marshal-rusk',role:'hobgoblin_commander',name:'council marshal rusk'},
 'choir-7-foe-1':{slot:'conductor-aras',role:'resonant_adept',name:'conductor aras'},
 'depth-7-foe-1':{slot:'heart-custodian',role:'core_colossus',name:'the heartâ€™s custodian'},
};
const LEGACY_ENEMIES:Readonly<Record<string,string>>={'goblin sentry':'goblin-guard','goblin guard':'goblin-guard','commander vark':'commander-vark'};
function lookup(map:Readonly<Record<string,string>>,key:string){return Object.hasOwn(map,key)?map[key]:undefined;}
export const CHARACTER_PREVIEW_SLOTS=[...new Set(['mira-pathfinder','oren-watch','dwarf-fighter',...Object.values(HERO_SLOTS),...Object.values(BODIES).flatMap(row=>Object.values(row)),...Object.values(SIDE_NPCS).map(n=>n.slot),...Object.values(NPC_SLOTS),...Object.values(NPC_NAMES),...Object.values(LEGACY_ENEMIES),...Object.values(NAMED_ENCOUNTERS).map(n=>n.slot),...Object.keys(ENEMY_ROLES).map(role=>role.replaceAll('_','-'))])];
type VisualActor=Pick<Actor,'id'|'classId'>&Partial<Pick<Actor,'name'|'enemyRole'|'side'|'assetId'|'raceId'|'appearanceId'>>&{entityKind?:'npc'};
export function sideNpcSlot(subject:Partial<Pick<VisualActor,'id'|'name'|'entityKind'>>){
 if(subject.entityKind!=='npc'||!subject.id||!Object.hasOwn(SIDE_NPCS,subject.id))return;
 const npc=SIDE_NPCS[subject.id];
 return npc.name===subject.name?npc.slot:undefined;
}
export function sideSpeakerId(name:string){return Object.keys(SIDE_NPCS).find(id=>SIDE_NPCS[id].name===name);}
const defenders=new Set([...Object.values(NAMED_ENCOUNTERS).map(n=>n.slot),...Object.keys(ENEMY_ROLES).map(role=>role.replaceAll('_','-'))]);
export function characterSlot(a:VisualActor):string|undefined{
 if(a.id==='encounter'&&a.side==='enemy'&&a.name==='Nell Vale')return 'nell-vale';
 if(a.id==='fork-ally'&&a.classId==='goblin')return 'goblin-scout';
 if(a.side==='enemy'&&/^exp-[012]$/.test(a.id)&&a.appearanceId&&defenders.has(a.appearanceId))return a.appearanceId;
 const namedEncounter=Object.hasOwn(NAMED_ENCOUNTERS,a.id)?NAMED_ENCOUNTERS[a.id]:undefined;
 if(a.side==='enemy'&&namedEncounter&&(a.enemyRole?namedEncounter.role===a.enemyRole:(a.name??'').toLowerCase()===namedEncounter.name))return namedEncounter.slot;
 if(a.enemyRole&&Object.hasOwn(ENEMY_ROLES,a.enemyRole))return a.enemyRole.replaceAll('_','-');
 const named=sideNpcSlot(a)??lookup(NPC_SLOTS,a.id)??(a.side==='enemy'?lookup(NPC_NAMES,(a.name??'').toLowerCase()):undefined);
 if(named)return named;
 if(a.side==='enemy')return lookup(LEGACY_ENEMIES,(a.name??'').toLowerCase().replace(/ \d+$/,''));
 return Object.hasOwn(HERO_SLOTS,a.classId)?HERO_SLOTS[a.classId as keyof typeof HERO_SLOTS]:undefined;
}
/** The fallback rigs share bodies. Cache by the visible headpiece, never the player's name. */
export function stockDetail(actor:Pick<Actor,'classId'>&Partial<VisualActor>){
 // A portrait and a dressed clone may share the same base GLB with a different resident.
 if(actor.id&&sideNpcSlot(actor))return actor.id;
 const slot=actor.id?characterSlot({...actor,id:actor.id}):undefined;
 switch(slot){
  case 'nell-vale':case 'scrit':case 'courier':case 'commander-vark':case 'field-medic':case 'glassblower':case 'ilyra':case 'ferryman':case 'goblin-guard':case 'goblin-scout':return slot;
 }
 if(actor.raceId==='dwarf'||actor.raceId==='halfling'||actor.raceId==='elf')return actor.raceId;
 return actor.classId==='cleric'&&actor.side!=='enemy'?'sun':'';
}
// An explicit loopback review can still replace the release with an isolated
// candidate set. Never interpret a public URL or a character name as a file.
function reviewSlots(){
 if(!import.meta.env?.DEV||typeof window==='undefined'||window.location.hostname!=='127.0.0.1')return;
 const params=new URLSearchParams(window.location.search);
 if(params.get('elfRoguePreview')==='1')return [];
 const list=params.get('characterPreview')??(params.get('studio')==='local'?document.querySelector<HTMLMetaElement>('meta[name="echoes-local-cast"]')?.content:undefined);
 return list?.split(',').filter(id=>/^[a-z0-9-]{1,80}$/.test(id));
}
const review=reviewSlots();
export function localCast(){return review??(typeof window!=='undefined'?releaseCast:[]);}
export function modelUrl(slot:string){
 if(import.meta.env?.DEV&&review)return review.includes(slot)?'/__echoes_character_review/'+slot+'.glb':undefined;
 return releasedModel(slot);
}
export function creditedModel(slot:string,url:string){
 if(modelUrl(slot)!==url)return false;
 if(import.meta.env?.DEV&&review)return !!document.querySelector<HTMLMetaElement>('meta[name="echoes-tripo"]')?.content.split(',').includes(slot);
 return true;
}
export function previewCharacterUrl(actor:VisualActor){
 const slot=previewSlot(actor,localCast());
 if(import.meta.env?.DEV&&review&&slot==='goblin-guard'&&actor.side==='enemy'&&new URLSearchParams(window.location.search).get('guardContact')==='v3')return guardV3PrivateContactUrl;
 if(slot)return modelUrl(slot);
}

export function previewSlot(actor:VisualActor,optedIn:readonly string[]){
 const slot=characterSlot(actor);
 const heroSlot=lookup(HERO_SLOTS,actor.classId);
 if(slot==='glassblower'&&!optedIn.includes(slot)&&optedIn.includes('cleric'))return 'cleric';
 if(slot==='goblin-guard'&&actor.id==='guard-extra'&&optedIn.includes('goblin-scout'))return 'goblin-scout';
 if(slot==='rogue'&&(actor.id==='mira'||actor.id==='mirror-mira')&&actor.raceId==='elf'&&actor.side!=='enemy'&&optedIn.includes('mira-pathfinder'))return 'mira-pathfinder';
 if(slot==='fighter'&&(actor.id==='oren'||actor.id==='mirror-oren')&&actor.raceId==='dwarf'&&actor.side!=='enemy'&&optedIn.includes('oren-watch'))return 'oren-watch';
 if(heroSlot&&slot===heroSlot&&actor.side!=='enemy'){
  const race=actor.raceId??'human';
  const body=Object.hasOwn(BODIES,race)?lookup(BODIES[race],actor.classId):undefined;
  if(body&&optedIn.includes(body))return body;
  // The first local pack included only one short actor.
  if(race==='dwarf'&&slot==='fighter'&&optedIn.includes('dwarf-fighter'))return 'dwarf-fighter';
  if((race==='dwarf'||race==='halfling')&&optedIn.includes(heroSlot)){
   const shared=lookup(BODIES.human,actor.classId);
   if(shared&&optedIn.includes(shared))return shared;
  }
 }
 return slot&&optedIn.includes(slot)?slot:undefined;
}

// Only companions borrowing a party body need a signature. Mirrors share the
// original's look. Keep the authored defaults and all other actors untouched.
const signatures={
 mira:{id:'mira',breadth:.88,restYaw:.62,portraitYaw:42},
 oren:{id:'oren',breadth:1.14,restYaw:-.25,portraitYaw:5},
} as const;
export function companionSignature(actor:VisualActor){
 if(actor.side==='enemy'||actor.entityKind==='npc'||actor.enemyRole||!Object.hasOwn(HERO_SLOTS,actor.classId))return;
 if((actor.id==='mira'||actor.id==='mirror-mira')&&!(actor.classId==='scout'&&actor.raceId==='elf'))return signatures.mira;
 if((actor.id==='oren'||actor.id==='mirror-oren')&&!(actor.classId==='guardian'&&actor.raceId==='dwarf'))return signatures.oren;
}

/** Shared world/portrait asset choice, including a stock fallback for a missing model. */
export function characterPresentation(actor:VisualActor){
 const baseline={asset:renderCharacterAsset(actor),preserveAsset:Boolean(isRoguePreview(actor))};
 const preview=previewCharacterUrl(actor);
 return {primary:preview?{asset:preview,preserveAsset:true}:baseline,baseline};
}
