import { onsets } from '../school/practice/compare';
import { detectPitch,frequency,cents } from '../school/tuner/pitch';
import type { Clip } from '../school/tuner/source';
import type { Aim,Phrase } from './phrases';
import {note} from '../academy/model';
export type ChordTest={coverage:number;present:number[];weak:number[];unexpected:number[];quality:'clear'|'check'|'uncertain'};
function windowRms(data:Clip,at:number,duration:number){
 const start=Math.max(0,Math.round(at*data.rate)),end=Math.min(data.pcm.length,Math.round((at+duration)*data.rate));
 if(end<=start)return 0;let amp=0;
 for(let i=start;i<end;i++)amp+=data.pcm[i]**2;
 return Math.sqrt(amp/(end-start));
}
// A short energy fluctuation on a held chord should not count as a second pick.
export function attacks(data:Clip,poly:boolean,minDistance=.1){
 const candidates=onsets({samples:data.pcm,rate:data.rate});
 let last=-Infinity;
 return candidates.filter(t=>{
 const duration=poly?.051:.022;
 const pre=windowRms(data,t-duration-.008,duration),post=windowRms(data,t+.006,duration);
 const onset=post>.001&&(last<0||t-last>=minDistance&&post>pre*(poly?1.23:1.065));
 if(onset)last=t;return onset;
 });
}
const distinct=(xs:number[])=>[...new Set(xs)];
export function chordSpectrum(sample:Float32Array,rate:number,desired:number[]):ChordTest{
 // The finite Hann window bounds leakage between neighbouring semitones.
 const skip=Math.max(1,Math.floor(rate/9000));
 const n=Math.floor(sample.length/skip);
 const data=new Float32Array(n);
 for(let i=0;i<n;i++){
   let sampleSum=0;for(let j=0;j<skip;j++)sampleSum+=sample[i*skip+j];
   data[i]=sampleSum/skip*(.5-.5*Math.cos(2*Math.PI*i/(n-1)));
 }
 function amplitude(m:number){
  const coeff=2*Math.cos(2*Math.PI*frequency(m)*skip/rate);let q1=0,q2=0;
  for(const v of data){const q=v+coeff*q1-q2;q2=q1;q1=q}
  return 4*Math.sqrt(Math.max(0,q1*q1+q2*q2-coeff*q1*q2))/Math.max(1,n);
 }
 const requested=distinct(desired.map(n=>n%12));
 const energy=Array.from({length:51},(_,i)=>i+36).map(m=>({m,p:Math.max(amplitude(m),amplitude(m-.22),amplitude(m+.22))}));
 const peaks=energy.filter(({p},i)=>p>=(energy[i-1]?.p??0)&&p>(energy[i+1]?.p??0));
 const hi=Math.max(.0001,...peaks.map(x=>x.p));
 const root=peaks.filter(({p,m})=>p>hi*.18&&m<=79).filter(({m,p})=>{
   // A strong low note produces a third or fifth partial, which may resemble a different chord tone.
   return !peaks.some(a=>[19,28,31,34,38].includes(m-a.m)&&a.p>p*2.15)
 });
 const present=distinct(root.map(x=>x.m%12)).filter(x=>requested.includes(x));
 const weak=requested.filter(x=>!present.includes(x));
 const unexpected=distinct(root.filter(x=>x.p>hi*.43&&!requested.includes(x.m%12)).map(x=>x.m%12));
 const coverage=present.length/Math.max(1,requested.length);
 const uncertain=hi<.002||n*skip/rate<.095||root.length>10;
 return {coverage,present,weak,unexpected,quality:uncertain?'uncertain':coverage===1&&!unexpected.length?'clear':'check'};
}
export type Judgment={index:number;aim:Aim;actual?:number;offset?:number;pitch?:number;heard?:number;chord?:ChordTest;inTime:boolean;inTune:boolean;ok:boolean;why:string};
export function judge(data:Clip,aim:Aim,index:number,expected:number,beat:number,threshold:number,found?:number,next?:number):Judgment{
 const base={aim,index,inTime:false,inTune:false,ok:false};
 if(found===undefined)return {...base,why:'Нет атаки'};
 const offset=Math.round((found-expected)*1000),inTime=Math.abs(offset)<=threshold;
 const width=Math.min(aim.notes.length===1?.178:.28,beat*aim.beats*.85,(next??Infinity)-found-.01);
 const begin=found+Math.min(.038,width*.18);
 const samples=data.pcm.subarray(Math.round(begin*data.rate),Math.round((found+width)*data.rate));
 const row:Judgment={...base,actual:found,offset,inTime,why:''};
 const reasons:string[]=[];
 if(!inTime)reasons.push(offset<0?'Раньше':'Позже');
 if(aim.notes.length>1){
 const chord=row.chord=chordSpectrum(samples,data.rate,aim.notes);
 row.inTune=chord.quality==='clear';
 const naming=(n:number)=>note(n+60).slice(0,-1);
 if(chord.quality==='uncertain')reasons.push('Трудно различить состав');
 else{
 if(chord.weak.length)reasons.push('Проверьте '+chord.weak.map(naming).join(', '));
 if(chord.unexpected.length)reasons.push('Слышно ещё '+chord.unexpected.map(naming).join(', '));
 }
 }else{
 const detected=detectPitch(samples,data.rate);
 if(detected&&detected.clarity>.71){
 const c=row.pitch=Math.round(cents(detected.hz,frequency(aim.notes[0])));
 row.heard=Math.round(aim.notes[0]+c/100);row.inTune=Math.abs(c)<=36;
 if(!row.inTune)reasons.push(Math.abs(c)>=62?'Слышно '+note(row.heard):c>0?'Выше цели':'Ниже цели');
 }else reasons.push('Высота неясна');
 }
 row.ok=inTime&&row.inTune;
 row.why=reasons.join(' · ')||'Точно';
 return row;
}
const median=(arr:number[])=>{const a=[...arr].sort((a,b)=>a-b);return a.length?a[Math.floor(a.length/2)]:0};
export function alignFile(aims:Aim[],peaks:number[],beat:number){
 if(!peaks.length||!aims.length)return 0;
 const grids=aims.map(x=>x.at*beat);
 const offsets=peaks.slice(0,4).flatMap(t=>grids.slice(0,4).map(a=>t-a)).filter(x=>x>=-.045);
 if(!offsets.length)return 0;
 const ranked=offsets.map(delta=>{
   const ds=grids.map(t=>peaks.reduce((best,current)=>Math.abs(current-t-delta)<Math.abs(best)?current-t-delta:best,1));
   const close=ds.filter(x=>Math.abs(x)<Math.min(.2,beat*.27));
   const cost=ds.reduce((s,v)=>s+Math.min(1,Math.abs(v)/Math.min(.16,beat*.23)),0)+Math.abs(delta)*.03;
   return {cost,value:delta+median(close)}
 });
 return ranked.sort((a,b)=>a.cost-b.cost)[0].value
}
export function assessPhrase(data:Clip,p:Phrase,bpm:number,shift?:number,windowMs=95){
 const beat=60/bpm,poly=p.aims.some(x=>x.notes.length>1);
 const raw=attacks(data,poly,poly?.145:.081);
 const position=shift??alignFile(p.aims,raw,beat);
 const peaks=raw.filter(t=>t>=position-.27&&t<position+p.beats*beat+.34);
 const n=p.aims.length,m=peaks.length;
 const dp=Array.from({length:n+1},()=>new Float64Array(m+1));
 const directions=Array.from({length:n+1},()=>new Uint8Array(m+1));
 for(let j=1;j<=m;j++){dp[0][j]=j;directions[0][j]=2}
 for(let i=1;i<=n;i++){
 dp[i][0]=i;directions[i][0]=1;
 for(let j=1;j<=m;j++){
 const distance=Math.abs(p.aims[i-1].at*beat+position-peaks[j-1]);
 const slack=Math.max(.135,Math.min(.34,beat*.48));
 const options=[dp[i-1][j-1]+(distance>slack?3:1.4*distance/slack),dp[i-1][j]+1,dp[i][j-1]+1];
 const low=Math.min(...options);dp[i][j]=low;directions[i][j]=options.indexOf(low);
 }}
 const hit=new Map<number,number>(),extra:number[]=[];
 let i=n,j=m;
 while(i||j){const op=directions[i][j];if(op===1)i--;else if(op===2)extra.unshift(peaks[--j]);else{hit.set(i-1,j-1);i--;j--}}
 const rows=p.aims.map((aim,k)=>{
 const ix=hit.get(k);
 return judge(data,aim,k,position+aim.at*beat,beat,Math.round(Math.min(windowMs,beat*aim.beats*360)),ix===undefined?undefined:peaks[ix],ix===undefined?undefined:peaks[ix+1]);
 });
 const matched=rows.filter(r=>r.actual!==undefined),ok=rows.filter(r=>r.ok).length;
 const inTune=rows.filter(r=>r.inTune).length,inTime=rows.filter(r=>r.inTime).length;
 const score=Math.round(100*(inTune*.5+inTime*.5)/Math.max(1,n+extra.length));
 const drift=median(matched.map(r=>r.offset!));
 const error=median(matched.map(r=>Math.abs(r.offset!)));
 const next=Math.max(42,Math.min(150,score>=94?bpm+4:score<66?Math.round(bpm*.82):score<83?bpm-5:bpm));
 const first=rows.findIndex(r=>!r.ok);
 const focus=first!==-1?first:extra.length?Math.max(0,rows.findLastIndex(r=>r.aim.at*beat+position<extra[0])):0;
 const from=Math.max(0,focus-1),to=Math.min(rows.length-1,focus+2);
 let streak=0,best=0,points=0;
 for(const r of rows){streak=r.ok?streak+1:0;best=Math.max(streak,best);points+=r.ok?100+10*Math.min(10,streak-1):r.inTune||r.inTime?20:0}
 const traces=matched.filter(r=>r.offset!==undefined);
 const average=traces.length?Math.round(traces.reduce((sum,r)=>sum+Math.abs(r.offset!),0)/traces.length):null;
 const uncertain=matched.filter(r=>r.why.includes('неясна')||r.chord?.quality==='uncertain').length;
 let peak=0;for(const v of data.pcm)peak=Math.max(peak,Math.abs(v));
 const warning=peak<.004?'Очень тихо. Приблизьте микрофон и сыграйте ещё раз.':peak>.998?'Возможна перегрузка. Уменьшите входной уровень.':uncertain>matched.length*.4?'Высоты различаются с трудом. Сыграйте без эффектов и выключите фон.':'';
 return {rows,score,best,points:Math.max(0,points-25*extra.length),inTime,inTune,ok,extra,drift,error,missed:n-matched.length,next,focus,from,to,average,warning,position};
}
export type Assessment=ReturnType<typeof assessPhrase>;
