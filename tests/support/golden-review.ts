import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,relative} from 'node:path';
import {goldenCases,hashJson,type GoldenCase,type Snapshot} from './golden-routes.js';
export const GOLDEN_FILE='tests/backend-golden-routes.test.ts';
export type Expected=Record<string,string[]>;
export type Rule={new:string;old:string};
export type Replayed=Map<string,{snapshots:Snapshot[]}|{error:string}>;
export type Baseline=Map<string,Snapshot[]>;
export type StepReview={index:number;step:string;state:'same'|'explained'|'unexplained';rules:number[];diff?:string[]};
export type RouteReview={name:string;status:'same'|'explained'|'unexplained'|'missing'|'extra'|'failed';candidate?:string[];steps:StepReview[];note?:string};
export type Review={routes:RouteReview[];skipped:number;ruleUses:number[];changed:RouteReview[];unexplained:RouteReview[];blocked:RouteReview[]};
export class InputError extends Error{}
const HEX=/^[0-9a-f]{64}$/,START='const expected:Record<string,string[]>={\n',END='\n};\n';
function block(source:string){const start=source.indexOf(START);const end=start<0?-1:source.indexOf(END,start);if(start<0||end<0||source.indexOf(START,start+1)>=0)throw new InputError('golden file has no single "const expected" table');return{start:start+START.length,end};}
export function parseExpected(source:string):Expected{
 const {start,end}=block(source);let table:unknown;
 try{table=JSON.parse('{'+source.slice(start,end)+'}');}catch(error){throw new InputError('golden expected table is not valid JSON: '+(error as Error).message);}
 if(!table||typeof table!=='object'||Array.isArray(table))throw new InputError('golden expected table is not an object');
 for(const [name,hashes] of Object.entries(table))if(!Array.isArray(hashes)||!hashes.length||!hashes.every(h=>typeof h==='string'&&HEX.test(h)))throw new InputError('golden route '+name+' is not a list of sha256 hashes');
 return table as Expected;
}
export function parseRules(text:string):Rule[]{
 let raw:unknown;try{raw=JSON.parse(text);}catch(error){throw new InputError('revert rules are not valid JSON: '+(error as Error).message);}
 if(!Array.isArray(raw)||!raw.length)throw new InputError('revert rules must be a non-empty array of ["new text","old text"] pairs');
 const rules=raw.map((pair,i)=>{if(!Array.isArray(pair)||pair.length!==2||!pair.every(p=>typeof p==='string')||!pair[0]||pair[0]===pair[1])throw new InputError('revert rule '+(i+1)+' must be ["new text","old text"] with different, non-empty new text');return{new:pair[0] as string,old:pair[1] as string};});
 if(new Set(rules.map(r=>r.new)).size!==rules.length)throw new InputError('revert rules repeat the same new text');
 return rules;
}
export function parseDump(text:string,expected:Expected):Baseline{
 const baseline:Baseline=new Map();
 text.split('\n').filter(Boolean).forEach((line,i)=>{let row:any;try{row=JSON.parse(line);}catch{throw new InputError('baseline line '+(i+1)+' is not JSON');}
  if(typeof row?.name!=='string'||!Number.isInteger(row.index)||typeof row.step!=='string'||typeof row.json!=='string')throw new InputError('baseline line '+(i+1)+' needs name, index, step and json');
  const hash=hashJson(row.json);if(expected[row.name]?.[row.index]!==hash)throw new InputError('baseline is stale: '+row.name+' step '+row.index+' does not match the checked-in golden hash');
  const list=baseline.get(row.name)??[];list[row.index]={step:row.step,json:row.json,hash};baseline.set(row.name,list);});
 if(!baseline.size)throw new InputError('baseline is empty');
 return baseline;
}
export function replayAll(cases:GoldenCase[]=goldenCases,only:string[]=[]):{replayed:Replayed;skipped:Set<string>}{
 const replayed:Replayed=new Map(),skipped=new Set<string>();
 for(const c of cases){if(only.length&&!only.some(o=>c.name.includes(o))){skipped.add(c.name);continue;}try{replayed.set(c.name,{snapshots:c.replay()});}catch(error){replayed.set(c.name,{error:(error as Error).message.split('\n')[0]});}}
 return{replayed,skipped};
}
const escape=(text:string)=>JSON.stringify(text).slice(1,-1);
function flat(value:unknown,path:string,out:Map<string,string>){if(value&&typeof value==='object'){const entries=Array.isArray(value)?value.map((v,i)=>[String(i),v] as const):Object.entries(value);if(!entries.length)out.set(path,JSON.stringify(value));for(const [k,v] of entries)flat(v,path?path+'.'+k:k,out);}else out.set(path,JSON.stringify(value));return out;}
const clip=(text:string|undefined)=>text===undefined?'(absent)':text.length>160?text.slice(0,157)+'...':text;
export function structuralDiff(before:string,after:string,limit=20){const a=flat(JSON.parse(before),'',new Map()),b=flat(JSON.parse(after),'',new Map());const paths=[...new Set([...a.keys(),...b.keys()])].filter(p=>a.get(p)!==b.get(p));return[...paths.slice(0,limit).map(p=>p+': '+clip(a.get(p))+' -> '+clip(b.get(p))),...(paths.length>limit?['... '+(paths.length-limit)+' more paths']:[])];}
export function compare(expected:Expected,replayed:Replayed,skipped:Set<string>,rules:Rule[]=[],baseline?:Baseline):Review{
 const ruleUses=rules.map(()=>0),routes:RouteReview[]=[];
 for(const name of [...new Set([...Object.keys(expected),...replayed.keys()])]){
  if(skipped.has(name))continue;
  const old=expected[name],run=replayed.get(name);
  if(!run){routes.push({name,status:'missing',steps:[],note:'checked-in route was not replayed'});continue;}
  if('error' in run){routes.push({name,status:'failed',steps:[],note:run.error});continue;}
  if(!old){routes.push({name,status:'extra',steps:[],candidate:run.snapshots.map(s=>s.hash),note:'replayed route has no checked-in hashes'});continue;}
  const steps=run.snapshots.map((snap,index):StepReview=>{
   if(snap.hash===old[index])return{index,step:snap.step,state:'same',rules:[]};
   let json=snap.json;const used:number[]=[];
   rules.forEach((rule,i)=>{const from=escape(rule.new);if(json.includes(from)){json=json.split(from).join(escape(rule.old));used.push(i);}});
   const explained=old[index]!==undefined&&hashJson(json)===old[index];if(explained)for(const i of used)ruleUses[i]++;
   const base=baseline?.get(name)?.[index];
   return{index,step:snap.step,state:explained?'explained':'unexplained',rules:used,diff:base?structuralDiff(base.json,snap.json):undefined};
  });
  const lengthChanged=steps.length!==old.length,anyUnexplained=lengthChanged||steps.some(s=>s.state==='unexplained'),anyChange=steps.some(s=>s.state!=='same');
  routes.push({name,status:anyUnexplained?'unexplained':anyChange?'explained':'same',steps,candidate:run.snapshots.map(s=>s.hash),note:lengthChanged?'step count changed from '+old.length+' to '+steps.length:undefined});
 }
 const changed=routes.filter(r=>r.status!=='same');
 return{routes,skipped:skipped.size,ruleUses,changed,unexplained:changed.filter(r=>r.status==='unexplained'),blocked:changed.filter(r=>r.status==='missing'||r.status==='extra'||r.status==='failed')};
}
export function candidateSource(source:string,updates:Record<string,string[]>){
 const {start,end}=block(source);const lines=source.slice(start,end).split('\n');const left=new Set(Object.keys(updates));
 const next=lines.map(line=>{const name=/^"([^"]+)":\[/.exec(line)?.[1];if(!name||!updates[name])return line;left.delete(name);return JSON.stringify(name)+':'+JSON.stringify(updates[name])+(line.endsWith(',')?',':'');});
 if(left.size)throw new InputError('golden file has no line for '+[...left].join(', '));
 const result=source.slice(0,start)+next.join('\n')+source.slice(end);const parsed=parseExpected(result);
 for(const [name,hashes] of Object.entries(updates))if(JSON.stringify(parsed[name])!==JSON.stringify(hashes))throw new InputError('candidate for '+name+' did not round-trip');
 return result;
}
export function unifiedDiff(before:string,after:string,path:string){
 const a=before.split('\n'),b=after.split('\n');if(a.length!==b.length)throw new InputError('candidate changed the golden file line count');
 const changed=a.map((line,i)=>line!==b[i]?i:-1).filter(i=>i>=0);if(!changed.length)return '';
 const hunks:[number,number][]=[];for(const i of changed){const lo=Math.max(0,i-3),hi=Math.min(a.length-1,i+3),last=hunks.at(-1);if(last&&lo<=last[1]+1)last[1]=hi;else hunks.push([lo,hi]);}
 let out='--- a/'+path+'\n+++ b/'+path+'\n';
 for(const [lo,hi] of hunks){const size=hi-lo+1;out+='@@ -'+(lo+1)+','+size+' +'+(lo+1)+','+size+' @@\n';for(let i=lo;i<=hi;i++)out+=a[i]===b[i]?' '+a[i]+'\n':'-'+a[i]+'\n+'+b[i]+'\n';}
 return out;
}
export function formatReport(review:Review,rules:Rule[],meta:{golden:string;sha256:string;accepted:boolean;patch:boolean}){
 const count=(s:string)=>review.routes.filter(r=>r.status===s).length;
 const lines=['# Golden route review','','Golden file: '+meta.golden+' (sha256 '+meta.sha256+')','Routes replayed: '+review.routes.filter(r=>r.status!=='missing').length+', skipped by --only: '+review.skipped,'Unchanged: '+count('same')+', explained: '+count('explained')+', unexplained: '+count('unexplained')+', missing: '+count('missing')+', extra: '+count('extra')+', failed: '+count('failed'),
  'Candidate patch: '+(meta.patch?'candidate.patch'+(meta.accepted&&review.unexplained.length?' (unexplained drift accepted by --accept-unexplained)':''):'not written'),''];
 if(rules.length){lines.push('## Revert rules','');rules.forEach((r,i)=>lines.push((i+1)+'. used in '+review.ruleUses[i]+' snapshots','   new: '+JSON.stringify(r.new),'   old: '+JSON.stringify(r.old)));lines.push('');}
 lines.push('## Changed routes','');
 for(const r of review.changed){lines.push('### '+r.name+' ('+r.status+')');if(r.note)lines.push(r.note);for(const s of r.steps.filter(s=>s.state!=='same')){lines.push('- step '+s.index+' '+s.step+': '+s.state+(s.rules.length?' by rule '+s.rules.map(i=>i+1).join(', '):''));for(const d of s.diff??[])lines.push('  - '+d);}lines.push('');}
 if(!review.changed.length)lines.push('None.','');
 return lines.join('\n');
}
const usage='usage: tsx scripts/golden-review.ts [--revert rules.json] [--baseline dump.jsonl] [--dump out.jsonl] [--only text]... [--golden file] [--out dir] [--accept-unexplained]';
export function runCli(argv:string[],log:(line:string)=>void=console.log,cases:GoldenCase[]=goldenCases):number{
 try{
  const opts:{revert?:string;baseline?:string;dump?:string;golden:string;out:string;only:string[];accept:boolean}={golden:GOLDEN_FILE,out:'artifacts/golden-review',only:[],accept:false};
  for(let i=0;i<argv.length;i++){const flag=argv[i],value=()=>{const v=argv[++i];if(v===undefined||v.startsWith('--'))throw new InputError(flag+' needs a value');return v;};
   if(flag==='--revert')opts.revert=value();else if(flag==='--baseline')opts.baseline=value();else if(flag==='--dump')opts.dump=value();else if(flag==='--golden')opts.golden=value();else if(flag==='--out')opts.out=value();else if(flag==='--only')opts.only.push(value());else if(flag==='--accept-unexplained')opts.accept=true;else throw new InputError('unknown option '+flag+'\n'+usage);}
  const source=readFileSync(opts.golden,'utf8'),expected=parseExpected(source),sha256=hashJson(source);
  const rules=opts.revert?parseRules(readFileSync(opts.revert,'utf8')):[];
  const baseline=opts.baseline?parseDump(readFileSync(opts.baseline,'utf8'),expected):undefined;
  const {replayed,skipped}=replayAll(cases,opts.only);
  if(!replayed.size)throw new InputError('--only matched no golden route');
  if(opts.dump)writeFileSync(opts.dump,[...replayed].flatMap(([name,run])=>'snapshots' in run?run.snapshots.map((s,index)=>JSON.stringify({name,index,step:s.step,json:s.json})):[]).join('\n')+'\n');
  const review=compare(expected,replayed,skipped,rules,baseline);
  const stale=rules.map((r,i)=>review.ruleUses[i]?'':'revert rule '+(i+1)+' explained no changed snapshot: '+JSON.stringify(r.new)).filter(Boolean);
  const patchable=!review.blocked.length&&!stale.length&&(opts.accept||!review.unexplained.length)&&review.changed.length>0;
  mkdirSync(opts.out,{recursive:true});
  let patch='';
  if(patchable){const updates=Object.fromEntries(review.changed.map(r=>[r.name,r.candidate!]));patch=unifiedDiff(source,candidateSource(source,updates),relative(process.cwd(),opts.golden).replace(/\\/g,'/'));writeFileSync(join(opts.out,'candidate.patch'),patch);}
  writeFileSync(join(opts.out,'report.md'),formatReport(review,rules,{golden:opts.golden,sha256,accepted:opts.accept,patch:Boolean(patch)})+(stale.length?'\n## Stale inputs\n\n'+stale.map(s=>'- '+s).join('\n')+'\n':''));
  log('golden review: '+review.changed.length+' changed, '+review.unexplained.length+' unexplained, '+review.blocked.length+' blocked, '+review.skipped+' skipped; report '+join(opts.out,'report.md')+(patch?', patch '+join(opts.out,'candidate.patch'):''));
  for(const s of stale)log(s);for(const r of review.blocked)log(r.name+': '+r.status+' ('+r.note+')');
  return review.blocked.length||stale.length||(review.unexplained.length&&!opts.accept)?1:0;
 }catch(error){if(error instanceof InputError||(error as NodeJS.ErrnoException).code==='ENOENT'){log('golden review input error: '+(error as Error).message);return 2;}throw error;}
}
