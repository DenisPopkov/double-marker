import {note,standard} from '../academy/model';
import {phraseBuffer,type Attack} from '../music/sequence';
export type Aim={name:string;frets:[number,number][];notes:number[];at:number;beats:number};
export type Phrase={key:string;title:string;guide:string;tempo:number;beats:number;aims:Aim[];tier:number;startIndex?:number};
const shapes:Record<string,string>={Em:'022000',Am:'x02210',C:'x32010',D:'xx0232',G:'320003',E:'022100',A:'x02220',Dm:'xx0231','A5':'x022xx','E5':'022xxx','D5':'xx023x','F/A':'xxx211','Am³':'xxx210','G³':'xxx003'};
const stock:[string,string,string,number,string,number][]=[
 ['single','Одна струна','Считайте вслух по четыре. 0 — открытая первая, 1 и 3 — номера ладов на ней.',60,'10 11 13 11 10:2 13 10',0],
 ['pair','Два адреса ля','Одна высота на пятой открытой и шестой на пятом ладу. Слушайте паузы.',64,'50:2 65 - 65 50 65:2',0],
 ['bass','Перекличка басов','Большим пальцем поменяйте шестую на пятую. При смене останавливайте предыдущий бас.',64,'60 60 - 50 50 40 50:2',0],
 ['melody','Окно во двор','Сыграйте начало пьесы первого месяца. Освободите четвёртую долю каждого такта.',60,'60 10 13 - 50 21 10 - 50 10 21 - 60 10:2 -',0],
 ['shape','Проверка Em','Переберите каждую струну аккорда, затем сыграйте созвучие целиком. На последнем ударе проведите рукой быстро и мягко.',64,'60 52 42 30 20 10 Em:2',0],
 ['change','Em и Am','На каждую смену два удара метронома. В Am приглушите шестую струну.',66,'Em:2 Am:2 Am:2 Em:2',0],
 ['triples','Три верхние струны','Играйте только струны 3, 2 и 1. При смене лады 2–1–0 превращаются в 2–1–1.',72,'Am³:2 F/A:2 Am³ G³ Am³:2',1],
 ['cross','Переменный штрих','Связывайте пары «вниз, вверх». Каждый знак делит долю пополам, кроме длинной концовки.',80,'35/.5 37/.5 25/.5 28/.5 15/.5 18/.5 15/.5 28/.5 25/.5 37/.5 35 37 35',1],
 ['open','Верхний голос','Слушайте первую струну каждого аккорда. В D начинайте с четвёртой струны.',78,'C:2 G:2 D:2 Em:2 C:2 Am:2 G:4',1],
 ['rock','Плотные квинты','Лады E5 0–2–2 от шестой, A5 0–2–2 от пятой, D5 0–2–3 от четвёртой. Лишние струны молчат.',88,'E5 E5/.5 -/.5 A5 E5 D5:2 A5 E5',1],
 ['off','Затакт и пауза','Держите движение руки во время тишины. Не спешите после длинного звука.',96,'-/.5 42/.5 45/.5 42/.5 -/.5 30/.5 32 42:1.5 45/.5 32 30',2],
 ['pivot','Поворот на второй','Вверх по одной струне, обратно по двум. У каждого звука отдельная атака.',112,'25/.5 27/.5 28/.5 210/.5 212/.5 210/.5 28/.5 27/.5 25/.5 37/.5 35/.5 37/.5 25 32',2],
 ['dusk','Ночная смена','Проверяйте бас, затем верхние ноты. Работайте короткими аккордами с полной тишиной на паузах.',94,'Am -/.5 C/.5 Dm E Am:1.5 -/.5 Dm E Am:2 E:2 Am:4',2],
 ['pulse','Неравные группы','Держите ровные восьмые, объединяя их по 3, 3 и 2. Первая нота каждой группы ниже.',104,'50/.5 57/.5 59/.5 40/.5 47/.5 49/.5 30/.5 37/.5 50/.5 59/.5 57/.5 40/.5 49/.5 47/.5 30/.5 32/.5',2]
];
export function decodePhrase([key,title,guide,tempo,row,tier]:typeof stock[number]):Phrase{
let cursor=0;const aims:Aim[]=[];
for(const part of row.split(/\s+/)){
 const [,word,length]=/^(.+?)(?:[:/](\d*\.?\d+))?$/.exec(part)!;
 const beats=Number(length??1),at=cursor;cursor+=beats;if(word==='-')continue;
 const shape=shapes[word];const frets:[number,number][]=shape?Array.from(shape,(c,j)=>[6-j,Number(c)] as [number,number]).filter(([,f])=>Number.isFinite(f)):[[Number(word[0]),Number(word.slice(1))]];
 const notes=frets.map(([s,f])=>standard[6-s]+f);
 aims.push({name:shape?word:note(notes[0]),frets,notes,beats,at});
}
return {key,title,guide,tempo,beats:cursor,aims,tier};
}
export const phrases=stock.map(decodePhrase);
export function segment(p:Phrase,from:number,to:number){
 const a=p.aims[from]?.at??0,b=p.aims[to];if(!b||b.at<a)return p;
 return {...p,startIndex:(p.startIndex??0)+from,beats:b.at+b.beats-a,aims:p.aims.slice(from,to+1).map(t=>({...t,at:t.at-a}))};
}
export function phraseEvents(p:Phrase,bpm:number,lead=0):Attack[]{
 return p.aims.map(t=>({notes:t.notes,length:Math.max(.045,t.beats*.91*60/bpm),start:(lead+t.at)*60/bpm,level:.66}))
}
export function practiceExample(p:Phrase,bpm:number,challenge=false){
 const base=phraseEvents(p,bpm),beat=60/bpm;
 if(challenge&&base.length>=3){
  base[1]={...base[1],start:base[1].start+Math.min(.16,.24*beat),length:Math.max(.084,base[1].length-.16),notes:base[1].notes.map(n=>n+1)};
  if(base.length>4)base.splice(Math.max(2,base.length-2),1);
  base.push({start:(p.beats+.12)*beat,notes:[55],length:.25});
 }
 return {rate:24000,pcm:phraseBuffer(base,(p.beats+1)*beat)};
}
export function beatTrack(p:Phrase,bpm:number,lead=4,music=false):Attack[]{
 const beat=60/bpm,events:Attack[]=[];
 for(let i=-lead;i<p.beats;i++){
   const start=(lead+i)*beat,one=i%4===0;
   if(i<0||!music)events.push({start,notes:[one?86:79],length:.065,colour:'muted',level:i<0?.52:.19});
   else{
   const aim=p.aims.find(a=>a.at>=Math.floor(i/2)*2&&a.at<Math.floor(i/2)*2+2)??p.aims[0];
   const bass=28+(aim.notes[0]-28)%12;
   if(i%2===0)events.push({start,length:.7*beat,notes:[bass],level:.4,colour:'round'});
   events.push({start,length:.09,notes:[i%2?58:32],level:.48,colour:'attack'});
   for(const shift of [0,.5])events.push({start:start+shift*beat,length:.07,notes:[90],level:.12,colour:'muted'});
   }
 }
 return events;
}
