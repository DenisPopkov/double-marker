import {degreeTrial,degreeAudio,type DegreeSet} from './degrees';
import {note,pitch,type Point,type PitchMove} from '../academy/model';
import {phraseBuffer} from '../music/sequence';
import {renderPluck,type Colour} from '../music/strings';
import {renderGesture} from '../music/gesture';
import {array,emptyScore,positionFor} from '../score/model';
import {randomFrom} from '../score/studies';
export const topics={
 pitch:['Нота','Какой звук прозвучал? Сверьтесь с опорным до.','Сначала пропойте путь от опоры до неизвестной ноты.'],
 degree:['Ступени','Узнайте ступени после трёх аккордов.','Напойте верхний звук последнего аккорда. Это первая ступень. Сверьте с ней начало ответа.'],
 bank:['Тембр','Узнайте, какой щипок записан. Высота, длительность и громкость примеров выровнены.','Отдельно сравните шум в самом начале звука и окраску длинного хвоста.'],
 tune:['Мелодический диктант','Восстановите последовательность нот. Нажимайте ответы в том порядке, в котором услышали звуки.','Сначала поймайте направление и повторы. Затем уточните первый и последний звук.'],
 pulse:['Ритмический диктант','Сначала такт отсчёта. Отметьте удары струны во втором такте. Щелчки долей в ответ не входят.','Сперва отметьте совпадения с долями, затем промежутки между ними.'],
 progression:['Аккордовый оборот','Укажите последовательность аккордов в до мажоре. По одному аккорду на две доли.','Напойте нижний голос. Затем проверьте качество трезвучия над каждым басом.'],
 find:['Подбор на гитаре','Найдите каждый звук на гитаре. Укажите струну и лад, затем добавьте звук к своей версии.','Можно сыграть ту же высоту на другой струне. Совпасть должна и октава.'],
 fx:['Эффекты','Определите обработку одного и того же щипка.','Сначала решите, меняется ли атака, высота, громкость или число повторов.'],
 move:['Техника игры','Как меняется высота после одного щипка?','Резкий скачок отличайте от плавного движения. Поймайте возврат звука в начальную точку.']
} as const;
export type Topic=keyof typeof topics;
export type Trial={topic:Topic;centre?:DegreeSet;level:number;id:number;answer:number[];names:string[];tones:number[];steps:number;prompt:string;clue:string};
const effects:[Colour,string,string][]=[
 ['plain','Чистый звук','Одна чёткая атака и свободный спад без повторов.'],
 ['overdrive','Перегруз','Верхние обертоны густые и шершавые уже в момент атаки.'],
 ['echo','Эхо','За первой атакой слышны более тихие повторения.'],
 ['tremolo','Тремоло','Громкость пульсирует без изменения высоты.'],
 ['vibrato','Вибрато','Высота регулярно колеблется. Громкость меняется гораздо меньше.'],
 ['reverb','Реверберация','Хвост состоит из множества слабых отражений.'],
 ['chorus','Хорус','Слышно наложение слегка расстроенной копии.']
];
const moves:[PitchMove['kind'],number,string,string][]=[
 ['hammer',3,'Хаммер','В середине звука высота резко перескакивает вверх.'],
 ['pull',-2,'Пулл','После первой атаки высота скачком падает на тон.'],
 ['vibrato',.55,'Вибрато','Небольшие периодические повышения возвращаются к опоре.'],
 ['release',2,'Бенд с отпусканием','После подъёма на тон звук плавно возвращается к началу.'],
 ['slide',-5,'Нисходящий слайд','Высота скользит вниз на кварту и останавливается.'],
 ['bend',2,'Бенд на тон','Высота плавно повышается на два полутона и остаётся наверху.']
];
const banks=[['Нейлон','Мягкое начало и округлая середина у микрофона.'],['Чистый усилитель','Звук через усиление, более заметная окраска середины.'],['Прямой вход','Сухая атака звукоснимателя без кабинета.']];
const progressions:[string,number[]][]=[
 ['C · I',[48,52,55]],['F · IV',[53,57,60]],['G · V',[55,59,62]],['Am · vi',[45,48,52]],['Dm · ii',[50,53,57]],['Em · iii',[52,55,59]],['B° · vii°',[47,50,53]]
];
const single={pitch:1,bank:1,move:1,fx:1};
export function makeTrial(topic:Topic,level:number,id:number):Trial{
 const q:Trial={topic,id,level,answer:[],names:[],tones:[],steps:0,prompt:topics[topic][1],clue:topics[topic][2]};
 const pick=randomFrom(id),count=(base:number[])=>base[level];
 if(topic==='degree')return {...q,...degreeTrial(level,id)};
 if(topic==='pulse'){
 q.steps=level===2?16:8;
 q.answer=array(q.steps).filter(i=>i===0||pick([false,false,true,true])&&(level>0||i%2===0||i===3));
 if(q.answer.length<3)q.answer=[0,2,q.steps-2];
 q.names=array(q.steps).map(i=>q.steps===8?(i%2?'и':String(1+i/2)):(i%4?['','е','и','а'][i%4]:String(1+i/4)));
 }else if(topic==='bank'||topic==='move'||topic==='fx'){
 const stock=topic==='bank'?banks.map(b=>b[0]).slice(0,count([2,3,3])):topic==='fx'?effects.map(f=>f[1]).slice(0,count([3,5,7])):moves.map(g=>g[2]).slice(0,count([3,4,6]));
 q.names=stock;q.answer=[pick(array(stock.length))];q.tones=[pick([52,55,57,59,60])];const a=q.answer[0];
 q.clue=topic==='bank'?banks[a][1]:topic==='fx'?effects[a][2]:moves[a][3];
 }else if(topic==='progression'){
 const pool=array(count([3,5,7]));q.names=progressions.slice(0,pool.length).map(t=>t[0]);
 for(let i=0;i<count([3,4,6]);i++)q.answer.push(pick(pool.filter(n=>n!==q.answer.at(-1))));
 }else{
 const simple=topic==='find'?[59,60,62,64,65]:[60,62,64,65,67];
 q.tones=level===0?simple:level===1?[59,60,62,64,65,67,69,71,72]:topic==='pitch'?array(12).map(i=>60+i):array(17).map(i=>55+i);
 q.names=q.tones.map(n=>note(n));
 const n=topic==='pitch'?1:count([3,5,7]);
 for(let j=0;j<n;j++){
 const prev=q.answer.at(-1);q.answer.push(pick(array(q.tones.length).filter(i=>prev===undefined||i!==prev&&Math.abs(q.tones[i]-q.tones[prev])<=4+level*2)))
 }
 }
 return q
}
export const singleton=(q:Trial)=>Object.hasOwn(single,q.topic)||q.topic==='degree'&&q.level!==2;
export function verdict(q:Trial,entry:number[]){
 const rhythm=q.topic==='pulse',want=rhythm?array(q.steps):q.answer;
 const hits=want.map((i,x)=>rhythm?q.answer.includes(i)===entry.includes(i):entry[x]===i);
 const score=rhythm?Math.round(100*entry.filter(i=>q.answer.includes(i)).length/Math.max(1,new Set([...q.answer,...entry]).size)):Math.round(100*hits.filter(Boolean).length/q.answer.length);
 const string=(xs:number[])=>rhythm?xs.map(i=>i+1).join(', '):xs.map(n=>q.names[n]).join(' → ');
 return {hits,score,correct:string(q.answer),actual:string(entry),misses:hits.flatMap((ok,k)=>ok?[]:[k+1])}
}
export function sheet(q:Trial,tempo:number){
 const c=emptyScore(topics[q.topic][0]+' №'+q.id,'4/4',tempo);
 const row=c.tracks[0].bars[0];
 if(q.topic==='pulse'){
 for(const x of q.answer)row.push({at:x*16/q.steps,len:16/q.steps,fx:'normal',fingers:[[3,0]]});
 }else if(q.topic==='tune'||q.topic==='find'||q.topic==='pitch'||q.topic==='degree'){
 let prev=2;
 q.answer.forEach((index,i)=>{const n=q.tones[index],pt=positionFor(n,c.tracks[0].tuning,[],prev) as Point;
 prev=pt[1];row.push({at:i*2,len:q.topic==='degree'&&q.answer.length===1?4:2,fx:'normal',fingers:[pt]})});
 }
 return c
}
export function choiceAt(q:Trial,string:number,fret:number){return q.tones.indexOf(pitch(string,fret))}
export function voice(q:Trial,entry:number[],rate:number,bpm:number,sources:Float32Array[]=[]){
 const b=60/bpm;if(!entry.length)return new Float32Array(Math.round(b*rate));
 if(q.centre)return degreeAudio(q.centre,entry,bpm,rate);
 if(q.topic==='progression')return phraseBuffer(entry.map((n,i)=>({notes:progressions[n][1],start:i*2*b,length:b*1.8})),b*2*entry.length,rate);
 if(q.topic==='pulse'){
 const hits=array(8).map(i=>({start:b*i,length:.062,notes:[i%4===0?86:81],level:i<4?.65:.29,colour:'muted' as const}));
 return phraseBuffer([...hits,...entry.map(i=>({notes:[55],start:b*(4+i*4/q.steps),length:b*.8*4/q.steps,level:.87}))],8*b,rate);
 }
 if(q.topic==='bank'||q.topic==='fx'||q.topic==='move'){
 const i=entry[0],n=q.tones[0];let x:Float32Array;
 if(q.topic==='fx')x=renderPluck({midi:n,label:'',colour:effects[i][0]},rate).slice(0,Math.floor(2.22*rate));
 else if(q.topic==='move')x=renderGesture(n,{kind:moves[i][0],to:n+moves[i][1]},Math.round(1.39*rate),rate);
 else{
 const pcm=sources[i];if(!pcm)throw Error('Нет образца.');
 x=new Float32Array(Math.round(1.6*rate));
 const step=24000/rate*2**((n-55-[-.1581,-.0862,-.0733][i])/12);
 for(let j=0;j<x.length;j++){
 const pos=j*step,k=Math.floor(pos);if(k+1>=pcm.length)break;
 x[j]=pcm[k]+(pcm[k+1]-pcm[k])*(pos-k);
 }
 }
 let energy=0,peak=0;
 for(let j=0;j<x.length;j++){x[j]*=Math.min(1,(x.length-j)/(.06*rate));energy+=x[j]*x[j];peak=Math.max(peak,Math.abs(x[j]))}
 const amp=Math.min(.85/Math.max(.01,peak),.112/Math.sqrt(energy/x.length||1));
 for(let j=0;j<x.length;j++)x[j]*=amp;
 return x
 }
 const step=q.topic==='pitch'?1.3:b*.5;
 return phraseBuffer(entry.map((k,i)=>({start:i*step,length:.93*step,notes:[q.tones[k]]})),entry.length*step,rate)
}
