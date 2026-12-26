import type {Actor,Entity,PublicSave} from '../shared/types.js';
import {companionSignature,stockDetail,sideSpeakerId,sideNpcSlot,characterPresentation,previewCharacterUrl} from './character-preview.js';
/** Portrait rules from CHARACTERS.md §6: one rendered snapshot per look, with optional painted overrides for named characters. */
export const PORTRAIT_EXPRESSIONS=['neutral','smile','worried','angry','hurt'] as const;
export type PortraitExpression=typeof PORTRAIT_EXPRESSIONS[number];
export type PortraitSubject=Pick<Actor,'id'|'classId'|'appearanceId'>&Partial<Pick<Actor,'raceId'|'assetId'|'name'|'side'|'enemyRole'>>&{entityKind?:'npc'};
/** Everything that changes how the model looks, and nothing else: hp, name and position never trigger a new snapshot. */
export interface PortraitLook{signature?:ReturnType<typeof companionSignature>;detail?:string;asset:string;preserveAsset:boolean;fallback:{asset:string;preserveAsset:boolean}|null;classId:Actor['classId'];raceId:string;appearanceId:string;assetId:string}
export function portraitLook(s:PortraitSubject):PortraitLook{const {primary,baseline}=characterPresentation(s);return {...primary,signature:companionSignature(s),detail:stockDetail(s),fallback:primary!==baseline?baseline:null,classId:s.classId,raceId:s.raceId??'human',appearanceId:s.appearanceId,assetId:s.assetId??''};}
export function portraitKey(look:PortraitLook,expression:PortraitExpression='neutral'){return [look.asset,look.classId,look.raceId,look.appearanceId,look.assetId,look.detail??'',look.signature?.id??'',expression].join('|');}
/** Engine ids that are the same named character in §6.2. */
const CHARACTER_IDS:Record<string,string>={'index-librarian':'ilyra',apprentice:'ilyra','ink-apprentice':'ilyra'};
export const portraitCharacterId=(id:string)=>CHARACTER_IDS[id]??id;
export const overrideFile=(characterId:string,expression:PortraitExpression)=>`${characterId}-${expression}.png`;
/** A painted override replaces only that character and expression; a missing expression falls back to neutral, then to the render (null). The hero is customised by the player, so it always renders. */
export function resolveOverride(id:string,expression:PortraitExpression,files:ReadonlySet<string>|readonly string[]):string|null{
 const characterId=portraitCharacterId(id);if(characterId==='hero')return null;const has=(f:string)=>Array.isArray(files)?files.includes(f):(files as ReadonlySet<string>).has(f);
 for(const e of expression==='neutral'?['neutral' as const]:[expression,'neutral' as const]){const file=overrideFile(characterId,e);if(has(file))return '/assets/portraits/'+file;}
 return null;
}
/** Manifest entries name files relative to public/assets/portraits/. Anything malformed is ignored rather than probed. */
export function manifestFiles(manifest:unknown):Set<string>{const files=(manifest as {files?:unknown})?.files;return new Set(Array.isArray(files)?files.map(f=>typeof f==='string'?f:(f as {file?:unknown})?.file).filter((f):f is string=>typeof f==='string'&&/^[a-z0-9-]+-(neutral|smile|worried|angry|hurt)\.png$/.test(f)):[]);}
/** Dialogue clip that poses each expression (§4.4); other expressions fall back to the neutral snapshot when the model lacks their clip. Neutral uses Idle, not Talk: a looping Talk clip can start on any gesture, and the Imp's first Talk frame holds its mace over its face. */
const EXPRESSION_CLIPS:Record<PortraitExpression,string[]>={neutral:[],smile:['Victory','Nod'],worried:['Worried'],angry:['Shake'],hurt:['Hit']};
export function expressionClip(names:string[],expression:PortraitExpression):string|undefined{for(const c of EXPRESSION_CLIPS[expression]){const match=names.find(n=>n.split('|').some(part=>part.toLowerCase()===c.toLowerCase()));if(match)return match;}}
/** The look of whoever is speaking: a party member or enemy by id, otherwise a scene NPC with the same model rule the world uses. */
export function portraitSubjectFor(id:string,save:{party:Actor[];enemies:Actor[];scene:{entities:Entity[]}}&Partial<Pick<PublicSave,'logs'|'revision'>>):PortraitSubject|null{
 const actor=[...save.party,...save.enemies].find(a=>a.id===id);if(actor)return actor;
 const npcs=save.scene.entities.filter(e=>e.kind==='npc');
 const npc=npcs.find(e=>e.id===id)??(id==='apprentice'?npcs.find(e=>e.id==='ink-apprentice'):undefined);
 if(npc)return npcPortraitSubject(npc);
 // A completed request removes the NPC from the room before its farewell is read.
 // Only the current authored line can stand in for the departed speaker.
 const resident=sideSpeakerId(id);
 if(!resident)return null;
 const present=npcs.find(e=>e.id===resident&&e.name===id);
 if(present){const subject=npcPortraitSubject(present);return previewCharacterUrl(subject)?subject:null;}
 if(!save.logs?.some(l=>l.revision===save.revision&&l.source==='authored'&&l.speaker===id))return null;
 const subject:PortraitSubject={id:resident,name:id,entityKind:'npc',classId:'cleric',appearanceId:'ash',side:'party'};
 return previewCharacterUrl(subject)?subject:null;
}
/** Neutral PNG rendered from the exact private rig for two authored Archive speakers.
 * No preview slot, no baked portrait. All other looks use the existing studio. */
export function privateStoryPortraitUrl(subject:PortraitSubject|undefined|null){
 if(!import.meta.env?.DEV||!subject)return;
 // The verified launcher pack contains models only. Use the live model portrait.
 if(new URLSearchParams(window.location.search).get('studio')==='local')return;
 const slot=sideNpcSlot(subject);
 if((slot==='elian'||slot==='sera')&&previewCharacterUrl(subject)==='/__echoes_character_review/'+slot+'.glb')return '/__echoes_character_review/'+slot+'-neutral.png';
}
export function npcPortraitSubject(e:Entity){
 return {id:e.id,name:e.name,...(e.kind==='npc'&&sideNpcSlot({id:e.id,name:e.name,entityKind:'npc'})?{entityKind:'npc' as const}:{}),classId:npcModelClass(e),appearanceId:npcAppearance(e),side:(e.id.startsWith('ally:')||e.id.startsWith('side:')?'party':'enemy') as Actor['side']};
}
export function npcModelClass(e:Pick<Entity,'id'|'modelClassId'>&Partial<Pick<Entity,'name'>>):Actor['classId']{
 if(e.id==='fork-ally'&&(e.name==='Scrit’s runner'||e.name==='Scrit’s cousin'))return 'goblin';
 return e.modelClassId??(e.id==='courier'?'scout':e.id==='vark'?'vark':'goblin');}
const PARTY_MODELS:readonly Actor['classId'][]=['guardian','scout','adept','cleric'];
/** An NPC on a party model (the courier, the ferryman) wears the darker `ash` palette unless its look is authored, so it never reads as Mira or the hero (#98, until #11 gives NPCs their own models). The world and the portrait share this. */
export function npcAppearance(e:Pick<Entity,'id'|'modelClassId'|'appearanceId'>){return e.appearanceId??(PARTY_MODELS.includes(npcModelClass(e))?'ash':'moss');}
