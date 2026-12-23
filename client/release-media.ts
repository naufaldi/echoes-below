import {CREDITS} from './asset-credits-data.js';

// The credits generator already enumerates the exact runtime files from both
// manifests. Reuse that index so the first frame never waits on a network manifest.
export const CAST_ROOT='/assets/cast-v1/',VOICE_ROOT='/assets/voices-v1/';
function slots(root:string,extension:string){
 const dir=root.slice(1);
 return CREDITS.flatMap(group=>group.files).filter(file=>file.startsWith(dir)&&file.endsWith(extension)).map(file=>file.slice(dir.length,-extension.length));
}
export const releaseCast=slots(CAST_ROOT,'.glb');
export const releaseCues=slots(VOICE_ROOT,'.mp3').map(id=>id.startsWith('fx-')?id:id.slice(0,16));
export function releasedModel(slot:string){
 return releaseCast.includes(slot)?CAST_ROOT+slot+'.glb':undefined;
}

// Only the loopback audit needs the full queue. Gameplay resolves individual slots.
export function reviewModels(legacy:readonly string[]){
 return [...new Set([...legacy,...releaseCast.map(slot=>releasedModel(slot)!)])];
}
