import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSave,applyAction,legalActions,publicSave,type Save} from '../server/game.js';
import {CAMPAIGN_CONSEQUENCES} from '../server/campaign-consequences.js';
import {SIDE_ADVENTURES} from '../server/side-adventures.js';
import {CURATED_ENCOUNTERS} from '../server/encounters.js';
import {CURATED_RULES_VERSION} from '../shared/curated-rules.js';
import {EXPEDITION} from '../shared/campaign.js';
const win=(n:number)=>n===20?20:1,lose=()=>1;
const echo=()=>createSave({name:'Closer QA',classId:'guardian',backgroundId:'envoy',appearanceId:'moon'});
const tactical=()=>createSave({name:'Closer QA',classId:'guardian',backgroundId:'envoy',appearanceId:'moon',rulesVersion:CURATED_RULES_VERSION});
const action=(s:Save,id:string)=>legalActions(s).find(a=>a.id===id);
const has=(s:Save,id:string)=>!!action(s,id);
const warns=(s:Save,id:string,pattern:RegExp)=>{const a=action(s,id);assert.ok(a,`${id} should be legal`);assert.equal(a.dangerous,true,`${id} should be flagged`);assert.match(a.description,pattern,`${id}: ${a.description}`);};
const quiet=(s:Save,id:string)=>{const a=action(s,id);assert.ok(a,`${id} should be legal`);assert.doesNotMatch(a.description,/closes:/i,`${id}: ${a.description}`);};
const at=(s:Save,scene:Save['sceneId'])=>{s.sceneId=scene;return s;};

test('#13: resting at camp in Echo Rules spends the ration Scrit needs, so it must say so',()=>{
 let s=echo();warns(s,'rest',/Closes: the last ration, which someone below may need\.$/);assert.doesNotMatch(action(s,'rest')!.description,/Scrit|Vark/,'#64 G8: not met yet');
 s=applyAction(s,'rest',win);assert.equal(s.party.reduce((n,a)=>n+a.rations,0),0);
 s=applyAction(applyAction(s,'enter',win),'ledge',win);assert.equal(s.sceneId,'cookfire');
 assert.ok(!has(s,'offer'),'the warning describes a real closure');
});
test('#13: a tactical long rest at the opening camp warns without claiming the ward inquiry is lost',()=>{
 let s=tactical();warns(s,'camp:long',/Closes: the last ration, which someone below may need\.$/);assert.doesNotMatch(action(s,'camp:long')!.description,/Scrit|Vark|negotiation/);
 s=applyAction(s,'camp:long',win);s=at(s,'cookfire');assert.ok(!has(s,'offer'));
 s=applyAction(s,'scrit-talk',win);for(const q of ['supplies','captive','ward'])s=applyAction(s,`scrit:${q}`,win);assert.equal(s.flags.sealKnowledge,true);
});
test('resting stays quiet when a ration would remain for Scrit or Scrit is already fed',()=>{
 const spare=echo();spare.party[0].rations=2;quiet(spare,'rest');assert.ok(!action(spare,'rest')!.dangerous);
 const long=tactical();long.party[0].rations=4;quiet(long,'camp:long');
 const after=at(tactical(),'aftermath');quiet(after,'camp:long');
});
test('after resting has spent the rations, later actions do not repeat a closure that already happened',()=>{
 const e=applyAction(applyAction(applyAction(echo(),'rest',win),'enter',win),'ledge',win);e.flags.tracks=true;
 for(const id of ['fight','persuade','distract'])quiet(e,id);
 let t=at(applyAction(tactical(),'camp:long',win),'cookfire');t.flags.tracks=true;
 quiet(t,'fight');quiet(t,'distract');t=applyAction(t,'persuade',win);quiet(t,'prison');assert.ok(!action(t,'prison')!.dangerous);
});
test('prison: forcing the gate names the alarm it makes permanent, once',()=>{
 for(const make of [echo,tactical]){
  const s=at(make(),'prison');warns(s,'force',/Closes: a quiet approach to Vark.*extra sentry/);
  s.flags.alarm=true;assert.doesNotMatch(action(s,'force')!.description,/closes:/i);
 }
});
test('Echo cookfire: force, persuasion and distraction all warn that Scrit cannot be fed afterwards',()=>{
 const s=at(echo(),'cookfire');s.flags.tracks=true;
 warns(s,'fight',/Closes: .*ration to Scrit.*seal negotiation with Vark/);
 for(const id of ['persuade','distract'])warns(s,id,/[Cc]loses: .*ration to Scrit.*seal negotiation with Vark/);
 for(const id of ['persuade','distract']){const next=applyAction(s,id,win);assert.equal(next.flags.passage,true);assert.ok(!has(next,'offer'),id);}
 const fed=applyAction(s,'offer',win);assert.ok(!has(fed,'fight'));
});
test('tactical cookfire: fighting and distracting warn, while persuasion keeps Scrit available',()=>{
 const s=at(tactical(),'cookfire');s.flags.tracks=true;
 warns(s,'fight',/Closes: .*Scrit/);warns(s,'distract',/closes: .*Scrit/);quiet(s,'persuade');
 const slipped=applyAction(s,'distract',win);assert.ok(!has(slipped,'offer')&&!has(slipped,'scrit-talk'));
 const persuaded=applyAction(s,'persuade',win);assert.ok(has(persuaded,'offer')&&has(persuaded,'scrit-talk'));
});
test('tactical: leaving the cookfire with Scrit unfed warns; Echo has nothing left to close',()=>{
 const passage=at(tactical(),'cookfire');passage.flags.tracks=true;const p=applyAction(passage,'persuade',win);
 warns(p,'prison',/Closes: .*ration to Scrit/);assert.ok(!has(applyAction(p,'prison',win),'offer'));
 quiet(applyAction(applyAction(at(tactical(),'cookfire'),'offer',win),'scrit-talk',win),'prison');
 const e=at(echo(),'cookfire');e.flags.tracks=true;quiet(applyAction(e,'persuade',win),'prison');
});
test('#165: Curated warns only while the trail can still be finished, including conditional hall travel',()=>{
 const start=tactical();
 warns(start,'enter',/Closes: the chance to finish A trail worth following\./);
 quiet(applyAction(start,'quest:decline:relay-trail',win),'enter');
 const exhausted=['tracks:hero','tracks:mira','tracks:oren'].reduce((s,id)=>applyAction(s,id,lose),start);
 quiet(exhausted,'enter');
 assert.equal(publicSave(exhausted).quests?.find(q=>q.id==='relay-trail')?.status,'missed');
 const tracks=applyAction(start,'tracks:hero',win);
 quiet(tracks,'enter');
 const hall=applyAction(tracks,'enter',win);
 for(const id of ['ledge','quick'])warns(hall,id,/Closes: the chance to finish A trail worth following\./);
 warns(hall,'cautious',/A trail worth following if you leave the hall\./);
 const halted=applyAction(hall,'cautious',win);
 assert.equal(halted.sceneId,'hall');
 warns(halted,'cautious',/A trail worth following\./);
 for(const id of ['ledge','quick','cautious']){
  quiet(applyAction(hall,'chain:hero',win),id);
  quiet(applyAction(start,'enter',win),id);
 }
 const chime=createSave({name:'Piper',classId:'scout',appearanceId:'moon',backgroundId:'envoy',campaign:'seventh-chime',rulesVersion:CURATED_RULES_VERSION});
 const camp=['chime:go:post','chime:people','chime:return'].reduce((s,id)=>applyAction(s,id,win),chime);
 warns(camp,'enter',/Closes: the chance to ask Nell about her passenger; the chance to finish A trail worth following\./);
 quiet(camp,'chime:meet:open');
});
test('#165: a meal before introductions leaves one quest step at the cookfire',()=>{
 const fed=['enter','ledge','offer'].reduce((s,id)=>applyAction(s,id,win),tactical());
 warns(fed,'prison',/Closes: the chance to finish More than enemies\./);
 quiet(fed,'scrit-talk');
 const status=(s:Save)=>publicSave(s).quests?.find(q=>q.id==='relay-mercy')?.status;
 assert.equal(status(applyAction(fed,'prison',win)),'missed');
 const declined=applyAction(fed,'quest:decline:relay-mercy',win);
 quiet(declined,'prison');
 assert.equal(status(applyAction(declined,'prison',win)),'declined');
 const talked=applyAction(fed,'scrit-talk',win);
 quiet(talked,'prison');
 assert.equal(status(applyAction(talked,'prison',win)),'active');
});
test('#165: open passage agrees with the objective and available conversations after a check',()=>{
 for(const make of [echo,tactical]){
  const cook=['tracks:hero','enter','ledge'].reduce((s,id)=>applyAction(s,id,win),make());
  const slipped=JSON.parse(JSON.stringify(applyAction(cook,'distract',win))),view=publicSave(slipped);
  assert.equal(view.scene.entities.find(e=>e.id==='passage')?.open,true);
  assert.match(view.scene.objective,/open prison passage/);assert.match(view.scene.description,/Sparks/);
  assert.ok(has(slipped,'prison'));quiet(slipped,'prison');
  if(view.quests){
   assert.equal(view.quests.find(q=>q.id==='relay-mercy')?.status,'missed');
   assert.ok(!has(slipped,'quest:decline:relay-mercy'));
   assert.equal(publicSave(applyAction(cook,'distract',lose)).quests?.find(q=>q.id==='relay-mercy')?.status,'active');
   const legacy=applyAction(cook,'fight',win);
   legacy.mode='explore';legacy.flags.passage=true;legacy.enemies.forEach(e=>e.hp=0);
   delete legacy.flags.guardsDefeated;
   assert.equal(publicSave(legacy).quests?.find(q=>q.id==='relay-mercy')?.status,'missed');
   assert.ok(!has(legacy,'scrit-talk')&&!has(legacy,'offer'));
  }
  const peace=applyAction(cook,'persuade',win),scene=publicSave(peace).scene;
  assert.match(scene.description,/prison key/);
  assert.match(scene.objective,make===echo?/open prison passage/:/Speak with Scrit/);
 }
});
test('prison: leaving the courier behind warns that Vark cannot be negotiated with',()=>{
 for(const make of [echo,tactical]){
  const s=at(make(),'prison');s.flags.sealKnowledge=true;warns(s,'bell',/Closes: .*negotiat/);
  const left=applyAction(s,'bell',win);assert.ok(!has(left,'negotiate'));
  const rescued=applyAction(s,'force',win);quiet(rescued,'bell');assert.ok(has(applyAction(rescued,'bell',win),'negotiate'));
 }
});
test('#171: leaving the courier behind also closes a live promise to Scrit',()=>{
 const prison=['enter','ledge','scrit-talk','offer','prison'].reduce((s,id)=>applyAction(s,id,win),tactical());
 warns(prison,'bell',/Closes: the courier’s testimony and any negotiated seal transfer with Vark; the chance to finish More than enemies\.$/);
 assert.equal(publicSave(applyAction(prison,'bell',win)).quests?.find(q=>q.id==='relay-mercy')?.status,'missed');
 const declined=applyAction(prison,'quest:decline:relay-mercy',win);
 warns(declined,'bell',/Closes: the courier’s testimony and any negotiated seal transfer with Vark\.$/);
 quiet(applyAction(prison,'unlock',win),'bell');
});
test('#171: each optional meeting warns once on departure and only while the step is available',()=>{
 for(const adventure of SIDE_ADVENTURES){
  let s=at(tactical(),adventure.start);
  for(const scene of [adventure.start,adventure.investigate,adventure.finish]){
   assert.equal(s.sceneId,scene);
   s=applyAction(s,'exp_choice:1',win);
   const quest=publicSave(s).quests!.find(q=>q.id===adventure.questId)!;
   const meeting=legalActions(s).find(a=>a.targetId==='side:'+adventure.id)!;
   assert.equal(quest.status,'active');assert.ok(meeting);
   const travel=action(s,'exp_next')!;
   assert.equal(travel.dangerous,true,scene);
   assert.equal(travel.description.split('Closes: ')[1],'the chance to finish '+quest.title+'.',scene);
   const skipped=applyAction(s,'exp_next',win);
   assert.equal(publicSave(skipped).quests?.find(q=>q.id===quest.id)?.status,'missed',scene);
   quiet(applyAction(s,'quest:decline:'+quest.id,win),'exp_next');
   s=applyAction(s,meeting.id,win);
   quiet(s,'exp_next');
   s=applyAction(s,'exp_next',win);
  }
 }
 quiet(applyAction(at(echo(),'archive-1'),'exp_choice:1',win),'exp_next');
});
test('#171: the pigeon loft and Sera’s request close independently',()=>{
 let s=createSave({name:'Piper',classId:'scout',appearanceId:'moon',backgroundId:'envoy',campaign:'seventh-chime',rulesVersion:CURATED_RULES_VERSION});
 for(const id of ['chime:go:post','chime:people','chime:return','enter','ledge','offer','prison','unlock','ledger','bell','negotiate','entrust','continue_campaign','chime:pass'])s=applyAction(s,id,win);
 while(s.sceneId!=='archive-5')s=applyAction(applyAction(s,'exp_choice:1',win),'exp_next',win);
 s=applyAction(s,'exp_choice:1',win);
 warns(s,'exp_next',/Closes: Nell’s delivery at The pigeon loft; the chance to finish The cost of remembrance\.$/);
 warns(applyAction(s,'side:borrowed-memory:accept',win),'exp_next',/Closes: Nell’s delivery at The pigeon loft\.$/);
 for(const id of ['chime:mail:open','chime:mail:home','chime:mail:return'])s=applyAction(s,id,win);
 warns(s,'exp_next',/Closes: the chance to finish The cost of remembrance\.$/);
 quiet(applyAction(s,'side:borrowed-memory:accept',win),'exp_next');
});
test('bell: fighting or using the maintenance entrance warns only while negotiation is open',()=>{
 for(const make of [echo,tactical]){
  const s=at(make(),'bell');s.flags.rescued=true;s.flags.sealKnowledge=true;s.flags.maintenance=true;
  assert.ok(has(s,'negotiate'));warns(s,'fight',/Closes: .*negotiat/);warns(s,'maintenance',/Closes: .*negotiat/);
  const closed=at(make(),'bell');closed.flags.maintenance=true;quiet(closed,'fight');quiet(closed,'maintenance');
 }
});
test('aftermath: securing the seal warns when Scrit could guard it, without naming endings',()=>{
 for(const make of [echo,tactical]){
  const fed=at(make(),'aftermath');fed.flags.fed=true;warns(fed,'secure',/Closes: .*Scrit/);assert.doesNotMatch(action(fed,'secure')!.description,/Promise|Keepers/);
  warns(fed,'entrust',/Closes: keeping the seal with your party/);assert.doesNotMatch(action(fed,'entrust')!.description,/Promise|Keepers/);
  const done=applyAction(fed,'secure',win);assert.ok(!has(done,'entrust'));
  quiet(at(make(),'aftermath'),'secure');
 }
});
test('campaign rooms: each choice names the later help it gives up',()=>{
 let checked=0;
 for(const make of [echo,tactical])for(const link of CAMPAIGN_CONSEQUENCES){
  const s=at(make(),link.source),other=`exp_choice:${1-link.choice}`,target=EXPEDITION.find(r=>r.id===link.target)!;
  s.flags[`${link.source}:defendersDefeated`]=true;
  const a=action(s,other);if(!a)continue;
  assert.equal(a.dangerous,true,`${link.id}`);assert.match(a.description,new RegExp(`Closes: .*${link.name}.*${target.title}`,'i'),`${link.id}: ${a.description}`);checked++;
 }
 assert.ok(checked>=CAMPAIGN_CONSEQUENCES.length*2-2,`checked ${checked}`);
});
test('campaign rooms: deciding with unused help warns that the help leaves',()=>{
 const link=CAMPAIGN_CONSEQUENCES[0];const s=at(echo(),link.target);s.flags[`${link.source}:choice:${link.choice}`]=true;
 assert.ok(has(s,'exp_ally:'+link.id));warns(s,'exp_choice:1',new RegExp(`Closes: .*${link.name}`,'i'));
 const used=applyAction(s,'exp_ally:'+link.id,win);assert.doesNotMatch(action(used,'exp_choice:1')!.description,new RegExp(link.name,'i'));
});
test('campaign rooms: the one-attempt check says failure closes it, and how to reopen it',()=>{
 const e=at(echo(),'archive-1');warns(e,'exp_choice:0',/Closes: .*defeat the defenders/);
 const failed=applyAction(e,'exp_choice:0',lose);assert.ok(!has(failed,'exp_choice:0'));assert.ok(has(failed,'exp_fight'));
 const room=EXPEDITION.find(r=>!CURATED_ENCOUNTERS[r.id]&&!['archive-2','archive-3','archive-4'].includes(r.id))!;
 const t=at(tactical(),room.id);warns(t,'exp_choice:0',/Closes: this option/);assert.doesNotMatch(action(t,'exp_choice:0')!.description,/defeat the defenders/);
});

const gain=(s:Save,id:string,dice=win)=>{const before=s.xp??0;const next=applyAction(s,id,dice);return {next,xp:(next.xp??0)-before};};
test('fair rewards: a peaceful success earns the same encounter XP that a won fight grants',()=>{
 const room=EXPEDITION[0];
 const peaceful=gain(at(echo(),room.id),'exp_choice:0');
 const fallback=gain(at(echo(),room.id),'exp_choice:1');
 assert.equal(fallback.xp,room.xp+35,'choice 1 is unchanged');
 assert.equal(peaceful.xp,room.xp+35+100,'room XP, the decision fact and the 100 XP a fight win grants');
 assert.equal(peaceful.next.flags[`xp:resolution:${room.id}`],true);
});
test('fair rewards: a won fight keeps its existing total and never stacks the peaceful award',()=>{
 const room=EXPEDITION[0];let s=at(echo(),room.id);
 s=applyAction(s,'exp_choice:0',lose);s=applyAction(s,'exp_fight',win);
 s.enemies.forEach(e=>{e.hp=1;});s.party.forEach(a=>{a.hp=999;a.maxHp=999;});
 for(let i=0;i<200&&s.mode==='combat';i++){const attack=legalActions(s).find(a=>a.kind==='attack')??legalActions(s).find(a=>a.id==='end_turn')!;s=applyAction(s,attack.id,win);}
 assert.equal(s.mode,'explore');assert.equal(s.flags[`xp:encounter:${room.id}`],true);
 const after=gain(s,'exp_choice:0');assert.equal(after.xp,room.xp+35);assert.ok(!after.next.flags[`xp:resolution:${room.id}`]);
});
test('fair rewards: tactical rooms award the peaceful bonus only where a fight is offered',()=>{
 const fightRoom=EXPEDITION.find(r=>CURATED_ENCOUNTERS[r.id]&&!['archive-2','archive-3','archive-4'].includes(r.id))!;
 const quietRoom=EXPEDITION.find(r=>!CURATED_ENCOUNTERS[r.id]&&!['archive-2','archive-3','archive-4'].includes(r.id))!;
 assert.equal(gain(at(tactical(),fightRoom.id),'exp_choice:0').xp,fightRoom.xp+35+100);
 assert.equal(gain(at(tactical(),quietRoom.id),'exp_choice:0').xp,quietRoom.xp+35);
});
test('save compatibility: a pre-change save that already won the fight loads and gets no extra award',()=>{
 for(const make of [echo,tactical]){
  const room=EXPEDITION.find(r=>CURATED_ENCOUNTERS[r.id]&&!['archive-2','archive-3','archive-4'].includes(r.id))!;
  const old=at(make(),room.id);old.flags[`${room.id}:defendersDefeated`]=true;old.flags[`xp:encounter:${room.id}`]=true;
  const loaded=JSON.parse(JSON.stringify(old)) as Save;
  const after=gain(loaded,'exp_choice:0');assert.equal(after.xp,room.xp+35);assert.equal(after.next.flags[`${room.id}:resolved`],true);
 }
});
