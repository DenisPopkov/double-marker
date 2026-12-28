import type {Clip, Figure} from '../../src/academy/model';
import type {Unit} from './kit';

// Time is expressed in eighth notes. The onset grid can change inside an A/B clip.
export function clickPattern(entry:Unit,clip:Clip,lab?:Figure):number|number[]{
 const sheet=entry.sheets.find(s=>s.audio.includes(clip));
 const primary=entry.audio.includes(clip);
 const fig=lab??sheet?.figure??(primary?entry.figure:undefined);
 const steps=clip.events.reduce((n,e)=>n+e[1],0);
 const offsets:number[]=[];
 let t=0;
 for(const [,length,gain] of clip.events){if((gain??0)>1)offsets.push(t);t+=length}
 if(clip.beat&&clip.beat>0)return clip.beat;
 if(fig?.kind==='bar'&&fig.meter.endsWith('/8')&&fig.meter!=='6/8'){
   const size=Number(fig.meter.split('/')[0]);
   if(fig.accents.length&&size>0&&steps%size===0){
     const groups=[...new Set([0,...fig.accents])].sort((a,b)=>a-b);
     return Array.from({length:steps/size},(_,i)=>groups.map(x=>i*size+x)).flat();
   }
   return 1;
 }
 const printed=[entry.figure,...entry.sheets.map(s=>s.figure)].filter(f=>f.kind==='bar');
 const compound=printed.some(f=>f.kind==='bar'&&f.meter==='6/8');
 if(compound&&steps%6===0){
   if(steps===12&&clip.events.slice(0,3).every(e=>e[1]===2)&&clip.events.slice(3).length===6&&clip.events.slice(3).every(e=>e[1]===1))return [0,2,4,6,9];
   if(offsets[0]===0&&offsets.length>=2&&offsets.every((n,i)=>[2,3].includes((offsets[i+1]??steps)-n)))return offsets;
   if(fig?.kind==='bar')return fig.meter==='6/8'?3:2;
   if(printed.every(f=>f.kind==='bar'&&f.meter==='6/8')&&
       (entry.title.includes('двенадцать восьмых')||entry.title.includes('6/8')||entry.sheets.filter(s=>s.audio.length).every(s=>s.figure.kind==='bar'&&s.figure.meter==='6/8')))return 3;
 }
 if(printed.some(f=>f.kind==='bar'&&f.meter==='7/8')&&offsets.length&&offsets[0]===0&&offsets.every((n,i)=>[2,3].includes((offsets[i+1]??steps)-n)))return offsets;
 return 2;
}
