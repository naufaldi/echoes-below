import {applyAction,createSave,legalActions} from './server/game.js';
let s=createSave({name:'Wren',classId:'scout',raceId:'elf',appearanceId:'moss',backgroundId:'envoy',rulesVersion:'echo-v1'});
const t=(id:string)=>{s=JSON.parse(JSON.stringify(applyAction(s,id,n=>n)));};
t('enter');t('ledge');t('scrit-talk');console.log(legalActions(s).map(a=>a.id).join(' '));t('distract');t('prison');t('pick');t('ledger');t('bell');console.log(s.sceneId,legalActions(s).map(a=>a.id+':'+a.label));
