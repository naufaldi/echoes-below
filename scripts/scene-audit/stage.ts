import type {Point} from './checks.js';
/** Reads the drawn cast from the React trees. Works on the production bundle, so the game needs no test hooks. */
export interface Fiber {tag:number;memoizedProps:any;memoizedState:unknown;stateNode:any;child:Fiber|null;sibling:Fiber|null}
export interface Stage {cast:Record<string,Point[]>;marks:Record<string,Point>;waiting:boolean;root?:any}
const HOST=5,SUSPENSE=13;
function body(fiber:Fiber|null):any{
 for(let f=fiber;f;f=f.sibling){const found=f.tag===HOST?f.stateNode:body(f.child);if(found)return found;}
}
const shown=(object:any)=>{let top=object;for(let o=object;o;o=o.parent){if(!o.visible)return false;top=o;}return !!top?.isScene;};
export function readStage(roots:Iterable<{current:Fiber}>):Stage{
 const stage:Stage={cast:{},marks:{},waiting:false};
 const visit=(first:Fiber|null)=>{
  for(let f=first;f;f=f.sibling){
   if(f.tag===SUSPENSE&&f.memoizedState)stage.waiting=true;
   const p=f.memoizedProps;
   // CharacterModel is the only component given both an actor and a loaded model.
   if(p?.actor&&typeof p.url==='string'&&p.onSelect){
    const instance=body(f.child),object=instance?.object;
    if(object&&shown(object)){
     object.updateWorldMatrix(true,false);const m=object.matrixWorld.elements;
     (stage.cast[p.actor.id]??=[]).push([m[12],m[14]]);stage.marks[p.actor.id]=[p.actor.position[0],-p.actor.position[1]];
     stage.root??=instance.root;
    }
   }
   visit(f.child);
  }
 };
 for(const root of roots)visit(root.current);
 return stage;
}
