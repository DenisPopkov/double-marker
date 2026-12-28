import {assign,type Fingering} from '../school/harmony/fingering';
import {analyzeShape,chordTypes,shapeKey,voicings,type Voicing} from '../music/chords';
import {formatPitchClass} from '../music/guitar';
import {formula,preferredRoot} from '../music/theory';
export type Form=Voicing&{grip:Fingering;tier:number;cost:number;midi:number[];key:string};
export const roots=Array.from({length:12},(_,i)=>formatPitchClass(i,'latin',[3,8,10].includes(i)?'flat':'sharp'));
export const difficulty=['Легко','Средне','Сложно'];
export function atlas(root:string,id:string){
 const found:Form[]=[];
 voicings(root,id).forEach((v,i)=>{
 const frets=v.shape,fingers=assign(frets);if(!fingers)return;
 const held=fingers.filter(Boolean),count=new Set(held).size,barre=held.length>count;
 const nums=frets.filter((n):n is number=>!!n),first=nums.length?Math.min(...nums):1;
 const span=nums.length?Math.max(...nums)-first:0;
 // Reject close-position forms with a lower voice crossing an open string.
 const midi=analyzeShape(frets).sounds.map(x=>x.midi);
 if(midi.some((p,i)=>i>0&&p<=midi[i-1]))return;
 // A full barré cannot bridge over a silent string or a lower open note.
 for(let f=1;f<=4;f++){
 const a=fingers.indexOf(f),b=fingers.lastIndexOf(f);
 if(a!==b&&frets.slice(a,b+1).some(x=>x===null||x<frets[a]!))return;
 }
 const effort=count+.5*span+(barre?2:0)+(first>7?1:first>4?.6:0)+(v.open&&first>4?1:0);
 const tier=(!barre&&count<=3&&span<=2&&first<=4)?0:effort<=5.5?1:2;
 const cost=effort+tier*.82+Math.max(0,first-1)*.42+(v.bass.number===1?0:2.3)-midi.length*.57+Math.min(i,20)*.045;
 found.push({...v,grip:{frets,fingers,barre,effort,first:first<5&&span+first<=4?1:first},midi,key:shapeKey(frets),cost,tier});
 });
 return found.sort((a,b)=>a.cost-b.cost)
}
export function countAtlas(){
 const keys=new Set<string>();let rows=0,min=Infinity,classes=0;
 for(const root of roots)for(const type of chordTypes){
 const forms=atlas(root,type.id);
 if(forms.length)classes++;
 min=Math.min(min,forms.length);rows+=forms.length;
 for(const f of forms)keys.add(f.key)
 }
 return {total:keys.size,classes,rows,min}
}
export function matches(notes:number[]){
 const selected=new Set(notes);
 if(selected.size<2)return [];
 return roots.flatMap((_,i)=>chordTypes.flatMap(t=>{
 const root=preferredRoot(i,t.degrees),tones=formula(root,t.degrees);
 if(tones.length!==selected.size||!tones.every(n=>selected.has(n.pc)))return [];
 return [{name:root+t.suffix,root,id:t.id,tones}]
 }))
}
export function bridge(a:Form,b:Form){
 const anchors:number[]=[],open:number[]=[],lift:number[]=[],press:number[]=[];
 let move=0;
 a.shape.forEach((n,i)=>{
 const m=b.shape[i],s=6-i;
 if(n===null&&m===null)return;
 if(n===0&&m===0){open.push(s);move-=.5;return}
 if(n&&n===m&&a.grip.fingers[i]===b.grip.fingers[i]){anchors.push(s);move-=1.85;return}
 if(n)lift.push(s);if(m)press.push(s);
 move+=n!==null&&m!==null?Math.min(4,Math.abs(n-m))*.54:1.3;
 });
 for(let finger=1;finger<=4;finger++){
 const i=a.grip.fingers.indexOf(finger),j=b.grip.fingers.indexOf(finger);
 if(i>=0&&j>=0)move+=Math.abs(i-j)*.38+Math.abs(a.shape[i]!-b.shape[j]!)*.45;
 else if(i!==j)move+=.8;
 }
 return {anchors,open,lift,press,effort:move+b.cost*.56+b.tier*.8}
}
export function comfortable(a:Form,options:Form[]){
 return [...options].sort((x,y)=>bridge(a,x).effort-bridge(a,y).effort)
}
