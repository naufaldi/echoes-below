import {modelUrl} from './character-preview.js';

// Only the next fixed entrance. No alternate routes, optional witnesses or
// combat opponents. Resolve slots exactly like the visible models do.
const upcoming=new Map<string,string[]>([
 ['approach',['counterweight-frame','counterweight-block','counterweight-pawl','counterweight-pin']],
 ['hall',['goblin-guard','scrit','goblin-scout','goblin-cookpot']],
 ['cookfire',['courier','prison-gate-surround','prison-gate-leaf']],
 ['prison',['commander-vark','briarwatch-bell','resonance-seal']],
 ['archive-1',['ilyra']],
 ['archive-2',['bone-sentinel','archive-cabinet']],
 ['archive-3',['field-medic']],
]);
const props=new Map<string,string[]>([
 ['hall',['Banner_svYG8KZxjq.glb','Skull_EAsVEJwsv7.glb']],
 ['cookfire',['Bed_Twin1.gltf','Cage_Small.gltf','Bucket_83obI9bNun.glb','Chair_zMmKNm8w4a.glb','Chain_Coil.gltf']],
]);
export type Connection={saveData?:boolean;effectiveType?:string};
export function arrivalModels(scene:string,connection?:Connection){
 if(connection?.saveData||['slow-2g','2g','3g'].includes(connection?.effectiveType??''))return [];
 const files=(upcoming.get(scene)??[]).map(modelUrl).filter((url):url is string=>!!url);
 return files.concat((props.get(scene)??[]).map(file=>'/assets/expansion/'+file));
}
