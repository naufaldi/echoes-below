import type {PublicSave} from '../shared/types.js';
import type {QuestProgress} from '../shared/quests.js';

type Visit=Pick<PublicSave,'id'|'mode'|'revision'|'quests'|'companionStoryId'>;
const progress=(q:QuestProgress)=>q.steps.filter(s=>s.done).length;
/** Read only discovered steps. A reload shows the next task, never a recycled reward. */
export function questCue(save:Visit,previous?:Visit){
 if(!save.quests?.length||save.mode!=='explore'||save.companionStoryId)return;
 const last=previous?.id===save.id&&previous.revision+1===save.revision?previous.quests:undefined;
 const changed=last?save.quests.filter(q=>{
  const old=last.find(p=>p.id===q.id);
  return old?old.status!==q.status||progress(old)!==progress(q):q.status==='active'||q.status==='completed';
 }):[];
 const side=(q:QuestProgress)=>q.kind==='side';
 const active=save.quests.filter(q=>q.status==='active');
 const quest=changed.find(q=>side(q)&&q.status==='completed')??changed.find(side)??changed[0]??active.find(side)??active[0];
 if(!quest)return;
 const title=quest.title;
 const status=quest.status==='completed'?'Quest complete':quest.status==='missed'?'Opportunity passed':quest.status==='declined'?'Left aside':side(quest)?'Optional quest':'Main quest';
 const detail=quest.status==='active'?quest.steps.find(s=>!s.done)?.label:quest.status==='completed'&&side(quest)?'+2 camp rations':undefined;
 return {id:quest.id,title,status,detail,done:progress(quest),total:quest.steps.length};
}