import {pitch,standard,type Point} from '../academy/model';
import {emptyScore,array,type Cell,type Mark,type Chart} from './model';
import {profile} from '../school/profile';
export const techniques={
 alternate:['Переменный штрих','Начните вниз. На следующей атаке меняйте направление даже при переходе на другую струну.','Сравните громкость чётных и нечётных атак.'],
 across:['Смена струн','Выберите точку над струной до щипка. Пальцы левой руки готовят очередной лад чуть раньше.','Оставьте между двумя соседними струнами короткую тишину без скребка.'],
 legato:['Хаммер и пулл','В каждой паре извлекайте медиатором только первый звук. Вниз идите с заранее прижатой нижней нотой.','Слышно ли второй звук без лишнего движения правой руки?'],
 slide:['Слайд','Сохраните контакт со струной и переведите палец к следующему ладу в конце первой ноты пары.','Попадите в целевой лад в ритме, без второй атаки.'],
 bend:['Подтяжка на тон','Послушайте вторую ноту пары. Первая подтягивается к ней на два полутона. Обычная нота следом служит проверкой.','Сравните вершину бенда и следующую ноту в тюнере. При дискомфорте остановитесь.'],
 vibrato:['Вибрато','Сначала попадите в ноту. Начните небольшое движение только после того, как услышите опору.','Вернитесь в исходную высоту перед следующим звуком.'],
 palm:['Глушение ладонью','Играйте низкие струны. В пометках PM слегка коснитесь ребром ладони струны возле подставки. Оставьте акцент открытым.','Сохраняются ли у коротких нот высота и пульс?'],
 hybrid:['Медиатор и пальцы','Первую ноту пары играйте медиатором на басовой струне, вторую — средним пальцем на верхней.','Сведите громкость медиатора и пальца, затем проверьте переход на другую пару.'],
 sync:['Синкопы и паузы','Ровно считайте шестнадцатые. На пустых шагах продолжайте движение кисти без касания струны.','Проверьте последнее вступление до сильной доли и паузу после него.'],
 pairs:['Двойные ноты','Поставьте оба пальца до атаки. Подцепите две струны одновременно и отпустите давление в одну точку.','Оба голоса должны остаться различимыми и закончиться вместе.'],
 arpeggio:['Перебор трезвучий','Проведите бас большим пальцем, затем по очереди извлеките два верхних звука. Повторите среднюю ноту.','Услышьте отдельные вершины и уберите резонанс при смене аккорда.'],
 skipping:['Пропуск струны','Проведите медиатор над соседней струной, сохраняя малую амплитуду. Между двумя звуками одна струна молчит.','Запишите партию на чистом звуке. Проверьте, не зацепили ли вы середину.'],
} as const;
export const modes={major:['Мажор',[0,2,4,5,7,9,11]],minor:['Минор',[0,2,3,5,7,8,10]],dorian:['Дорийский',[0,2,3,5,7,9,10]],pentatonic:['Минорная пентатоника',[0,3,5,7,10]]} as const;
export type Technique=keyof typeof techniques;
export type Study={tech:Technique;root:number;mode:keyof typeof modes;tempo:number;bars:number;level:0|1|2;seed:number};
export const defaults:Study={tech:'alternate',root:9,mode:'minor',tempo:68,bars:4,level:0,seed:1663};
export const lengths=[1,2,4,8,12,16,24,32,48,64];
export function randomFrom(seed:number){
 let u=seed>>>0;
 return function pick<T>(xs:readonly T[]):T{u=(Math.imul(1664525,u)+1013904223)>>>0;return xs[Math.floor(u/4294967296*xs.length)]}
}
export function studyParams(q:URLSearchParams){
 const p={...defaults};
 const has=(k:string,allowed:readonly number[])=>q.has(k)&&allowed.includes(Number(q.get(k)));
 const tech=q.get('tech') as Technique,mode=q.get('mode') as Study['mode'];
 if(tech&&Object.hasOwn(techniques,tech))p.tech=tech;
 if(mode&&Object.hasOwn(modes,mode))p.mode=mode;
 if(has('level',[0,1,2]))p.level=Number(q.get('level')) as Study['level'];else p.level=Math.min(2,profile().level) as Study['level'];
 if(has('bars',lengths))p.bars=Number(q.get('bars'));
 if(has('root',array(12)))p.root=Number(q.get('root'));
 const tempo=Number(q.get('tempo')),seed=Number(q.get('seed'));
 if(Number.isInteger(tempo)&&tempo>=42&&tempo<=180)p.tempo=tempo;
 if(Number.isInteger(seed)&&seed>0&&seed<1e8)p.seed=seed;
 return p
}
export function studyLink(p:Study){
 const q=new URLSearchParams();for(const [k,v] of Object.entries(p))q.set(k,String(v));return '/school/generator/?'+q
}
export function scaleSet(p:Study){return modes[p.mode][1].map(n=>(p.root+n)%12)}
const value=([s,f]:Point)=>pitch(s,f);
function choices(scale:number[],start:number,width:number){
 return standard.flatMap((n,i)=>array(width).map(f=>[6-i,start+f] as Point).filter(p=>scale.includes((n+p[1])%12))).sort((a,b)=>value(a)-value(b))
}
function arpeggios(scale:number[],first:number,root:number){
 const forms:Point[][]=[];
 for(let range=0;range<6&&!forms.length;range++){
 const pool=choices(scale,Math.max(0,first-range),5+2*range);
 for(const a of pool)for(const b of pool)for(const c of pool){
 if(a[0]!==b[0]+1||b[0]!==c[0]+1||value(a)>=value(b)||value(b)>=value(c))continue;
 if(Math.max(a[1],b[1],c[1])-Math.min(a[1]||99,b[1]||99,c[1]||99)>3)continue;
 const pcs=[a,b,c].map(p=>value(p)%12);const third=scale.includes((root+4)%12)?4:3;
 if([root,(root+third)%12,(root+7)%12].every(p=>pcs.includes(p)))forms.push([a,b,c]);
 }
 }
 return forms
}
export function generateStudy(p:Study){
 const pick=randomFrom(p.seed),scale=scaleSet(p),level=p.level;
 const c:Chart=emptyScore(techniques[p.tech][0]+' · №'+p.seed,'4/4',p.tempo),t=c.tracks[0];
 const base=p.tech==='bend'?pick([5,7,8,10]):level===0?pick([0,0,1,2,3]):level===1?pick([2,4,5,7]):pick([3,5,7,9,10]);
 const pool=choices(scale,base,level>0||['slide','legato'].includes(p.tech)?5:4),top=pool.filter(([s])=>s<=3),low=pool.filter(([s])=>s>=4);
 let cursor=pick(pool.filter(pt=>value(pt)%12===p.root));
 const pairs:Point[][]=[];
 if(p.tech==='arpeggio')pairs.push(...arpeggios(scale,base,p.root));
 else for(const a of pool)for(const b of pool){
 const d=a[0]-b[0],span=value(b)-value(a),reach=Math.abs(a[1]-b[1]);
 switch(p.tech){
 case 'legato':case 'slide':if(!d&&a[1]&&b[1]&&reach>=1&&reach<=level+2)pairs.push([a,b]);break;
 case 'bend':if(a[0]<=3&&!d&&span===2)pairs.push([a,b]);break;
 case 'hybrid':if(a[0]>=4&&b[0]<=3&&d>=2&&reach<=level+1)pairs.push([a,b]);break;
 case 'pairs':if(d===1&&[3,4,5,7,8,9].includes(span)&&reach<=level+2)pairs.push([a,b]);break;
 case 'across':if(Math.abs(d)===1&&reach<=level+1)pairs.push([a,b]);break;
 case 'skipping':if(Math.abs(d)===2&&reach<=level+1)pairs.push([a,b]);break;
 }
 }
 if(!pairs.length&&['slide','legato','bend'].includes(p.tech)){
 const extra=choices(scale,Math.max(1,base),7);for(const a of extra)for(const b of extra){
  if(a[0]===b[0]&&a[0]<=3&&b[1]===a[1]+2)pairs.push([a,b])
 }
 }
 const grid=level===0?4:level===1?2:1;
 t.bars=array(p.bars).map(k=>{
 const row:Cell[]=[];
 const write=(at:number,len:number,fingers:Point[],fx:Mark='normal')=>row.push({at,len,fingers,fx});
 if(p.tech==='sync'){
 const rhythms=[[[0,6,10,14],[0,4,10,12],[2,4,8,14]],[[0,3,6,10,14],[2,5,6,10,12,14],[0,2,5,8,11,14]],[[0,3,5,7,10,11,14],[1,3,4,7,10,13,15],[0,2,5,7,9,10,12,15]]];
 const steps=pick(rhythms[level]);steps.forEach((n,i)=>write(n,Math.min(level===0?2:1,(steps[i+1]??16)-n),[pick(top)],n%4?'accent':'normal'));
 }else if(pairs.length){
 const unit=p.tech==='bend'?grid*2:grid;
 for(let i=0;i<16;){
 const close=pairs.filter(a=>Math.abs(a[0][0]-cursor[0])<=1);
 const useful=pairs.filter((p)=>p[0][0]!==cursor[0]||p[0][1]!==cursor[1]);
 const shifted=close.filter(p=>p[0][0]!==cursor[0]||p[0][1]!==cursor[1]);
 const [a,b,h]=pick(shifted.length&&i?shifted:useful.length?useful:pairs);
 if(p.tech==='pairs'){write(i,unit,[a,b]);i+=unit;cursor=a;continue}
 if(p.tech==='arpeggio'){
 const way=pick([[a,b,h,b],[a,h,b,h],[a,b,h,a]]);
 way.forEach((pt,j)=>write(i+j*unit,unit,[pt],j?'normal':'accent'));cursor=a;i+=unit*4;continue
 }
 const fx=['bend','slide','legato'].includes(p.tech)?p.tech as Mark:'normal';
 write(i,unit,[a],fx);write(i+unit,unit,[b]);i+=unit*2;cursor=a;
 }
 }else{
 const notes=p.tech==='palm'?low:level===0?top:pool;
 const step=p.tech==='vibrato'?Math.max(4,grid*2):grid;
 for(let at=0;at<16;at+=step){
 const near=notes.filter(pt=>value(pt)!==value(cursor)&&Math.abs(value(pt)-value(cursor))<=4+level*2);
 const cadence=notes.filter(pt=>value(pt)%12===p.root);
 cursor=pick(k===p.bars-1&&at===16-step&&cadence.length?cadence:near.length?near:notes);
 const fx=p.tech==='vibrato'?'vibrato':p.tech==='palm'&&at%8!==0?'pm':at%8===0?'accent':'normal';
 write(at,step,[cursor],fx)
 }
 }
 return row
 });
 return c
}
