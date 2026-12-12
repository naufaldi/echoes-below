import {createContext,useContext,type ComponentType,type ReactNode} from 'react';
import type {Actor,PublicSave} from '../../shared/types';
import {actorHeight} from '../../shared/visual-identity';
import {demoActor} from '../CastBook';
import {WorldLabelSilhouette} from '../WorldLabels';
import type {StoryPose} from '../character-performance';
import type {Vec3} from './kit';

// Chapter authors place the people in the description without inventing combatants,
// targets or save entries. Use the same rig, fallback, dye and mixer as the party.
type Performance={actor:Actor;face:[number,number];selected:boolean;labelMode:'none';reduced:boolean;onSelect:()=>void;talking?:boolean;pose?:StoryPose};
export const CompanyPlayer=createContext<ComponentType<Performance>|null>(null);
type Costume={role:Actor['classId'];dye:string;race?:Actor['raceId'];enemy?:Actor['enemyRole'];guest?:string};
const wardrobe={
 baker:{role:'cleric',race:'dwarf',dye:'moss'},
 porter:{role:'guardian',race:'human',dye:'harbour'},
 apprentice:{role:'scout',race:'human',dye:'cedar'},
 singer:{role:'cleric',race:'elf',dye:'lilac'},
 child:{role:'scout',race:'halfling',dye:'moon'},
 chorister:{role:'scout',race:'elf',dye:'harbour'},
 elder:{role:'adept',race:'dwarf',dye:'moss'},
 matron:{role:'cleric',race:'human',dye:'cedar'},
 clerk:{role:'adept',race:'halfling',dye:'moon'},
 warden:{role:'guardian',race:'dwarf',dye:'ash'},
 sentinel:{role:'skeleton',enemy:'bone_sentinel',dye:'ash'},
 guard:{role:'goblin',enemy:'goblin_guard',dye:'ember'},
 runner:{role:'goblin',enemy:'goblin_scout',dye:'moss'},
 colossus:{role:'vark',enemy:'core_colossus',dye:'ash'},
 blower:{role:'cleric',guest:'The glassblower',dye:'ember'},
 tavin:{role:'scout',guest:'Tavin',dye:'cedar'},
 ys:{role:'cleric',guest:'Warden Ys',dye:'cedar'},
 aras:{role:'adept',guest:'Conductor Aras',dye:'lilac'},
 neris:{role:'cleric',guest:'Keeper Neris',dye:'harbour'}
} as const satisfies Record<string,Costume>;
type Role=keyof typeof wardrobe;
const quiet=()=>{};
export function roomState(save:PublicSave){
 const {id,entities}=save.scene;
 return {settled:save.facts.some(f=>f.id==='decision:'+id),won:save.facts.some(f=>f.id==='victory:'+id),
  fork:entities.some(e=>e.id==='fork-ally')};
}
type PlayerProps={who:Role;at:Vec3;yaw:number;size?:number;talk?:boolean;pose?:StoryPose;part?:string};
const CompanyContext=createContext<{save:PublicSave;reduced:boolean}|null>(null);
export function Company({save,reduced,children}:{save:PublicSave;reduced:boolean;children:ReactNode}){
 if(save.mode!=='explore'||save.enemies.length||save.journey&&save.journey.stage!=='road')return null;
 return <CompanyContext.Provider value={{save,reduced}}>{children}</CompanyContext.Provider>;
}
export function Player({who,at,yaw,size=1,talk,pose,part}:PlayerProps){
 const Character=useContext(CompanyPlayer),scene=useContext(CompanyContext);
 if(!Character||!scene)return null;
 const {save,reduced}=scene,{role,race,enemy,dye,guest}:Costume=wardrobe[who];
 if(guest&&save.scene.entities.some(e=>e.kind==='npc'&&e.name===guest))return null;
 // A traveler can walk right up to an action or a marker. Give the party
 // and interactive witnesses precedence in tight spaces.
 const near=({position:[x,y]}:Pick<Actor,'position'>)=>Math.hypot(x-at[0],y+at[2])<.94;
 if(at[1]<1.6&&(save.party.some(near)||save.scene.entities.some(e=>e.kind==='npc'&&near(e))))return null;
 const id='company-'+save.scene.id+'-'+(part??who);
 const actor:Actor={...demoActor(id,role,[0,0]),name:guest??who,raceId:race,enemyRole:enemy,appearanceId:dye,side:guest||enemy?'enemy':'party'};
 return <group name={id} position={at} rotation-y={yaw}>
  <WorldLabelSilhouette id={id} radius={.51*size} height={actorHeight(actor)*size}/>
  <group scale={size}><Character actor={actor} face={[0,-1]} selected={false} labelMode="none" reduced={reduced} onSelect={quiet} talking={talk} pose={pose}/></group>
 </group>;
}

/** Each reflection gets its own mixer and socket registration. It cannot
 * replace the living character when a combat or playback beat arrives. */
export function Reflection({person,at,yaw}:{person:Actor;at:Vec3;yaw:number}){
 const Character=useContext(CompanyPlayer),scene=useContext(CompanyContext);
 if(!Character||!scene)return null;
 const actor:Actor={...person,id:'mirror-'+person.id,position:[0,0],motion:undefined,hp:person.maxHp,guard:false};
 return <group position={at} scale={.882} rotation-y={yaw}>
  <Character actor={actor} face={[0,-1]} selected={false} labelMode="none" reduced={scene.reduced} onSelect={quiet} talking={person.id==='mira'}/>
 </group>;
}
