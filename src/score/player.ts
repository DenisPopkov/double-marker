import {pitch} from '../academy/model';
import {renderPluck,type Colour} from '../music/strings';
import {size,type Chart,type Line,type Cell} from './model';
/** Schedule a few steps at a time, so long scores need no minute-long buffers. */
export function scorePlayer(){
 let ctx:AudioContext|undefined,token=0,handle:number|undefined;
 const sounding=new Set<AudioBufferSourceNode>(),bank=new Map<string,AudioBuffer>();
 function stop(){
 token++;if(handle!==undefined)window.clearInterval(handle);
 for(const n of sounding){n.onended=null;try{n.stop()}catch{}n.disconnect()}
 sounding.clear()
 }
 function sound(t:Line,x:Cell,next:Cell|undefined,when:number,step:number){
 const audio=ctx!;
 x.fingers.forEach(([s,f])=>{
 const midi=pitch(s,f,t.tuning);
 const colour:Colour=x.fx==='pm'||x.fx==='dead'?'muted':x.fx==='vibrato'?'vibrato':t.voice;
 const key=midi+'-'+colour;
 let b=bank.get(key);
 if(!b){
 const a=renderPluck({label:'',colour,midi},24000,colour==='plain'?6:0);
 b=audio.createBuffer(1,a.length,24000);b.copyToChannel(a,0);if(bank.size>96)bank.delete(bank.keys().next().value!);bank.set(key,b)
 }
 const src=audio.createBufferSource(),amp=audio.createGain();src.buffer=b;
 src.connect(amp);amp.connect(audio.destination);
 const d=Math.max(.04,x.fx==='dead'?.07:x.len*step*(x.fx==='short'?.42:x.fx==='pm'?.55:x.fx==='ring'?1.14:.99));
 const href=next?.fingers.find(p=>p[0]===s);
 const spread=x.fx==='bend'?2:href&&(x.fx==='slide'||x.fx==='legato')?href[1]-f:0;
 if(spread){src.detune.setValueAtTime(0,when+d*(x.fx==='bend'?.12:x.fx==='legato'?.94:.5));src.detune.linearRampToValueAtTime(spread*100,when+d*.97)}
 const end=when+d;
 const volume=t.level/100*.54*(x.fx==='accent'?1.28:x.fx==='soft'?.49:1)/Math.sqrt(x.fingers.length);
 amp.gain.setValueAtTime(volume,when);amp.gain.setValueAtTime(volume,end-Math.min(.03,d*.4));amp.gain.linearRampToValueAtTime(0,end);
 src.onended=()=>{sounding.delete(src);src.disconnect();amp.disconnect()};
 sounding.add(src);src.start(when);src.stop(end+.01)
 })
 }
 async function ready(){
 const id=token;const audio=ctx??=new AudioContext();if(audio.state!=='running')await audio.resume();return token===id?audio:null
 }
 return {stop,release(){stop();bank.clear();void ctx?.close().catch(()=>{});ctx=undefined},
 async preview(t:Line,x:Cell){stop();const a=await ready();if(a)sound(t,{...x,len:3},undefined,a.currentTime+.015,.14)},
 async play(c:Chart,from:number,to:number,loop:boolean,solo:number,click:boolean,move:(bar:number,pos:number)=>void,done:()=>void){
 stop();const a=await ready();if(!a)return;
 const step=15/c.tempo,width=size(c),duration=(to+1-from)*width,start=a.currentTime+.12;
 let head=0,last=-1;
 const tick=()=>{
 const elapsed=(a.currentTime-start)/step,index=Math.floor(elapsed);
 if(!loop&&index>=duration){stop();done();return}
 if(index>=0&&index!==last){last=index;move(from+Math.floor(index%duration/width),index%width)}
 while(head<elapsed+.22/step&&(loop||head<duration)){
 const k=from+Math.floor(head%duration/width),pos=head%width,when=start+head*step;
 if(click&&pos%(c.meter.endsWith('/8')?2:4)===0){
 const osc=a.createOscillator(),level=a.createGain();osc.frequency.value=pos===0?1450:910;level.gain.setValueAtTime(.115,when);level.gain.exponentialRampToValueAtTime(.00001,when+.042);osc.connect(level).connect(a.destination);osc.start(when);osc.stop(when+.046);
 }
 c.tracks.forEach((t,j)=>{
 if(solo>=0?j!==solo:t.mute)return;
 const bar=t.bars[k],n=bar.findIndex(z=>z.at===pos);
 if(n>=0)sound(t,bar[n],bar[n+1]??t.bars[k+1]?.[0],when,step);
 });
 head++
 }
 };
 handle=window.setInterval(tick,25);tick()
 }}
}
