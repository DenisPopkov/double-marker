import {renderPluck,type Colour} from './strings';
export type Attack={start:number;length:number;notes:number[];colour?:Colour;level?:number};
export function phraseBuffer(events:Attack[], seconds:number,rate=24000){
 const out=new Float32Array(Math.max(1,Math.ceil(seconds*rate)));
 const bank=new Map<string,Float32Array>();
 const sustain=Math.max(0,...events.map(e=>e.length));
 for(const e of events){
  const start=Math.round(e.start*rate),length=Math.round(e.length*rate);
  if(start<0||start>=out.length||length<=0)continue;
  for(const midi of e.notes){
   if(!Number.isFinite(midi)||midi<16||midi>108)continue;
   const colour=e.colour||'plain', key=colour+':'+midi;
   if(!bank.has(key))bank.set(key,renderPluck({label:'',midi,colour},rate,Math.min(14,sustain)));
   const sample=bank.get(key)!;
   const count=Math.min(out.length-start,sample.length,length);
   const amp=(e.level??.77)/Math.sqrt(Math.max(1,e.notes.length));
   for(let i=0;i<count;i++)out[start+i]+=amp*sample[i]*Math.min(1,(count-i)/(rate*.023));
  }
 }
 for(let j=0;j<out.length;j++)out[j]=Math.tanh(out[j]);
 return out;
}
export function sequencePlayer(){
 let context:AudioContext|undefined,current:AudioBufferSourceNode|undefined,seq=0,frame=0;
 const stop=()=>{
  seq++;cancelAnimationFrame(frame);
  if(current){current.onended=null;current.stop();current.disconnect();current=undefined}
 };
 return {stop,release(){stop();void context?.close().catch(()=>{});context=undefined},
 async play(events:Attack[],seconds:number,onTime:(s:number)=>void,end:()=>void,repeat=false){
  stop();const token=seq,ctx=context??=new AudioContext();
  if(ctx.state!=='running')await ctx.resume();
  if(token!==seq)return;
  const samples=phraseBuffer(events,seconds),buffer=ctx.createBuffer(1,samples.length,24000);
  buffer.copyToChannel(samples,0);
  const source=current=ctx.createBufferSource(), start=ctx.currentTime+.04;
  source.buffer=buffer;source.loop=repeat;source.connect(ctx.destination);
  source.onended=()=>{if(token===seq){current=undefined;source.disconnect();cancelAnimationFrame(frame);end()}};
  source.start(start);
  const tick=()=>{if(token!==seq||!current)return;onTime(Math.max(0,ctx.currentTime-start)%seconds);frame=requestAnimationFrame(tick)};
  tick();
 }};
}
