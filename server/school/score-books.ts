import {type Unit,type Work} from '../press/kit'
import {type Point,type Figure,type Tone,fingering,pitch} from '../../src/academy/model'
import {emptyScore,part,safeScore,signatures,size,type Cell,type Chart,type Signature} from '../../src/score/model'
import {accompanimentPatterns,chordVoicings} from '../press/series/studio/ensemble'

type Bar=Extract<Figure,{kind:'bar'}>
function melody(fig:Bar,events:Tone[]=[]):Cell[]{
 let at=0;
 return fig.beats.flatMap(([s,f,n,kind],i):Cell[]=>{
 const pos=at,len=n*2;at+=len;
 if(!s&&kind!=='x')return [];
 const fx=kind==='x'?'dead':events[i]?.[3]==='muted'?'pm':fig.accents.includes(pos/2)?'accent':events[i]?.[2]!==undefined&&events[i][2]!>0&&events[i][2]!<.55?'soft':'normal';
 return [{at:pos,len,fx,fingers:[[s||6,f]],...(fig.strokes?.[i]?{stroke:fig.strokes[i]}:{})}]
 })
}
function support(unit:Unit,fig:Bar): Cell[]|undefined {
 const row=unit.sheets[3],pattern=accompanimentPatterns.get(row);
 const events=row?.audio[0]?.events;
 if(!pattern||!events)return;
 let at=0;
 const words=pattern.split(' ');
 if(words.length!==events.length)throw Error('Длина опоры '+unit.title);
 return events.flatMap(([notes,d],j):Cell[]=>{
 const pos=at,len=d*2;at+=len;
 if(!notes.length)return [];
 const id=words[j].split(':')[0];
 const shape=chordVoicings[id]??(id.includes('x')?id:'');
 const fingers:Point[]=shape?fingering(shape).flatMap((v,i):Point[]=>v==='x'?[]:[[6-i,Number(v)]]):[[Number(id[0]),Number(id.slice(1))]];
 if(fingers.length!==notes.length||!fingers.every(([s,f],k)=>pitch(s,f,fig.tuning)===notes[k]))throw Error('Аппликатура опоры '+unit.title);
 return [{at:pos,len,fx:'normal',fingers}]
 })
}
const rows=new WeakMap<Unit,Chart>();
export function lessonChart(work:Work,n:number){
 const u=work.units[n-1],fig=u.figure;
 const saved=rows.get(u);
 if(saved)return saved;
 if(fig.kind!=='bar'||!Object.hasOwn(signatures,fig.meter))return;
 const extension=Number(work.id.slice(1))>=49;
 const c=emptyScore((work.id+' · '+n+' · '+u.title).slice(0,70),fig.meter as Signature,u.audio[0]?.bpm??80);
 const bar=melody(fig,u.audio[0]?.events);
 if(!bar.length||fig.beats.reduce((acc,b)=>acc+b[2]*2,0)!==size(c))return;
 const t=part(extension?'Мотив и ответ':'Табулатура',1,fig.tuning);
 t.bars=[bar];c.tracks=[t];
 if(extension){
 const second=u.sheets[1],base=support(u,fig);
 if(second?.figure.kind!=='bar'||!base)return;
 const r=part('Опора',2,fig.tuning);r.level=62;r.voice='round';
 t.bars.push(melody(second.figure,second.audio[0]?.events));
 r.bars=[base,structuredClone(base)];c.tracks.push(r);
 }
 if(!safeScore(c))return;
 rows.set(u,c);return c
}
const full=new WeakMap<Work,Chart>();
const scores:Record<string,[string,number[]]>={
 P55:['Середина и возврат',[18, -18,-18,18]],
 P56:['Домашний концерт',[18,-18,18,-18]],
 P59:['Сигналы',[19,-19,20,-20,21,-21,19,-21]],
 P57:['Вечерний трамвай',Array.from({length:16},(_,j)=>(1+Math.floor(j/2))*(j%2?-1:1))],
};
export function cycleFor(work:Work,n:number){
 const spec=scores[work.id];if(!spec)return;
 const [title,order]=spec;
 if(work.id!=='P57'&&!order.some(k=>Math.abs(k)===n))return;
 const cached=full.get(work);if(cached)return cached;
 const start=lessonChart(work,Math.abs(order[0]));if(!start)return;
 const c=structuredClone(start);c.title=title;
 for(const [index,t] of c.tracks.entries()){
 t.name=index?'Гитара 2 · опора':'Гитара 1 · тема';
 t.bars=order.map(k=>{
 const source=lessonChart(work,Math.abs(k));
 if(!source||source.meter!==start.meter||source.tempo!==start.tempo||source.tracks[index].tuning.join()!==t.tuning.join())throw Error('Проверьте сборную пьесу '+work.id+' №'+k);
 return structuredClone(source.tracks[index].bars[Number(k<0)]);
 })
 }
 if(!safeScore(c))throw Error('Проверьте пьесу '+work.id);
 full.set(work,c);return c;
}
