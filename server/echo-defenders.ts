import type {Actor} from '../shared/types.js';
import type {ExpeditionRoom} from '../shared/campaign.js';

type Member=[name:string,look:string,asset?:Actor['assetId']];
// Echo uses one stat line per creature family. Names and costumes distinguish the
// targets of a move without changing their reach, initiative, actions or dice.
const groups:Record<ExpeditionRoom['enemy'],Member[]>={
 skeleton:[['Bone warden','bone-warden'],['Bell sentry','bone-sentinel'],['Oathkeeper','bone-sentinel']],
 spider:[['Cavern hunter','cavern-hunter'],['Venom stalker','venom-stalker'],['Web spinner','cavern-hunter']],
 slime:[['Slime brute','slime-brute'],['Ink droplet','slime-spitter'],['Hollow ooze','slime-brute']],
 goblin:[['Watch captain','hobgoblin-commander'],['Goblin guard','goblin-guard'],['Goblin scout','goblin-scout']],
 vark:[['Resonant guardian','core-colossus'],['Bound sentry','bone-sentinel']]
};
const captains:Partial<Record<ExpeditionRoom['id'],Member>>={
 'archive-7':['Archivist Sel','archivist-sel','mage'],
 'market-6':['Furnace minder','core-colossus','knight'],
 'market-7':['Council Marshal Rusk','council-marshal-rusk','knight'],
 'roots-6':['The Rootbound Warden','rootbound-warden','skeleton'],
 'choir-7':['Conductor Aras','conductor-aras','mage'],
 'depth-6':['Core colossus','core-colossus','knight'],
 'depth-7':['The Heart’s Custodian','heart-custodian','knight']
};
export function nameDefenders(room:ExpeditionRoom,enemies:Actor[]){
 for(const [i,enemy] of enemies.entries()){
  const [name,appearanceId,assetId]=(i===0?captains[room.id]:undefined)??groups[room.enemy][i];
  enemy.name=name;enemy.appearanceId=appearanceId;
  if(assetId)enemy.assetId=assetId;
 }
}
