import {recordChanges} from '../school/recall/clock';
import { readLocal,storeLocal,today } from '../school/local';
import {skills} from './course';
export const mapKey='dm.pathway.v1';
export type MapState={done:Record<number,string>; exams:Record<number,string>; active:number};
export const initialMap:MapState={active:0,done:{},exams:{}};
function dates(values:unknown,max:number){
const out:Record<number,string>={};
if(values&&typeof values==='object')for(const [key,d] of Object.entries(values)){
 const i=Number(key);if(String(i)===key&&i>=0&&Number.isInteger(i)&&i<max&&typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&!Number.isNaN(Date.parse(d)))out[i]=d;
}return out;}
export function mapState(raw=readLocal<Partial<MapState>>(mapKey,{})):MapState{
 const done=dates(raw?.done,49);const exams=dates(raw?.exams,7);
 const active=Number.isInteger(raw?.active)&&skills[raw?.active??-1] ? raw.active!:0;
 return {active,done,exams};
}
export function saveMap(data: MapState) {
 const before = mapState();
 const ok = storeLocal(mapKey, data);
 if (ok) {
  const changes: [string, boolean][] = [];
  for (const [k, prefix] of [['done', 'skill-'], ['exams', 'exam-']] as const)
   for (const n of Object.keys(before[k])) if (!data[k][+n]) changes.push([prefix + n, false]);
  recordChanges(changes);
 }
 return ok;
}
export function mark(state:MapState,id:number,exam=false,day=today()){
 const key=exam?'exams':'done';const values={...state[key]};
 if(values[id])delete values[id];else values[id]=day;
 return {...state,[key]:values};
}
export function missing(state:MapState,id:number){
const found=new Set<number>();
function visit(i:number){for(const k of skills[i].needs)if(!state.done[k]&&!found.has(k)){visit(k);found.add(k)}}
visit(id);return [...found];
}
export function suggest(state:MapState,branch?:number){
for(let stage=0;stage<7;stage++){
const open=skills.filter(s=>s.level===stage&&!state.done[s.id]);
if(branch==null){if(open.length)return open[0].id;}
else{const goal=open.find(s=>s.branch===branch);if(goal)return missing(state,goal.id)[0]??goal.id}
}return -1;
}
export const toMap=(id:number)=>'/academy/?level='+Math.floor(id/7)+'&branch='+(id%7);
export function locationSkill(q:URLSearchParams,fallback:number){
const val=(name:string,def:number)=>/^[0-6]$/.test(q.get(name)??'')?Number(q.get(name)):def;
return val('level',Math.floor(fallback/7))*7+val('branch',fallback%7);
}
