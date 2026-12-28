import {readLocal,storeLocal} from '../school/local';
import type {Phrase} from './phrases';
export const gameKey='dm.runway.v1';
export const windows=[145,95,62];
export const classes=['Разминка','Сцена','Точно в долю'];
export type Mark={key:string;points:number;streak:number;score:number;time:number};
export function records(){
const data=readLocal<Mark[]>(gameKey,[]);
if(!Array.isArray(data))return [];
return data.filter(x=>x&&typeof x.key==='string'&&/^[a-z0-9-]{1,28}:[0-2]:\d{2,3}:(touch|live)$/.test(x.key)&&[x.points,x.score,x.streak,x.time].every(v=>Number.isSafeInteger(v)&&v>=0)&&x.score<=100).slice(-160);
}
export function recordGame(key:string,points:number,streak:number,score:number){
 const rows=records(),old=rows.find(r=>r.key===key);
 if(old&&old.points>=points)return 'Рекорд · '+old.points;
 const ok=storeLocal(gameKey,[...rows.filter(r=>r.key!==key),{key,points,streak,score,time:Date.now()}].slice(-160));
 return ok?'Новый рекорд · '+points:'Рекорд не сохранён. Браузер ограничил хранилище.';
}
export function padJudge(p:Phrase,bpm:number,at:number,wire:number,level:number,hits:number[]){
 const possible=p.aims.map((a,i)=>({a,i,delta:Math.abs(a.at-at)*60000/bpm})).filter(({a,i,delta})=>!hits.includes(i)&&delta<=windows[level]&&a.frets.some(([n])=>n===wire)).sort((a,b)=>a.delta-b.delta);
 return possible[0]?.i??-1;
}
export function scoreSeries(sequence:boolean[],penalties=0){
let streak=0,best=0,points=0,hits=0;
for(const good of sequence){
 if(!good){streak=0;continue}
 streak++;hits++;best=Math.max(streak,best);points+=100+10*Math.min(10,streak-1);
}
return {streak,best,hits,points:Math.max(0,points-penalties*25),score:Math.round(100*hits/Math.max(1,sequence.length+penalties))};
}
