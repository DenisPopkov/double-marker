import {useEffect,useRef,useState} from 'react';
import {type Clip} from '../school/tuner/source';
import {describeError,micUnavailable,Session} from '../school/tuner/audio';
import {nearestMidi} from '../school/tuner/pitch';
import {note} from '../academy/model';
import {phraseBuffer} from '../music/sequence';
import {beatTrack,practiceExample,type Phrase} from './phrases';
import {attacks,judge,assessPhrase,type Assessment} from './assess';
export type InputMode='idle'|'asking'|'live'|'reference'|'replay'|'decoding';
type Source='file'|'live'|'demo';
export type Outcome={result:Assessment;origin:Source;data:Clip;tempo:number;tolerance:number;phrase:Phrase};
export function useTake(p:Phrase,bpm:number,delay:number,tolerance:number,backing:boolean,onFinished?:(value:Outcome)=>void){
 const [mode,tell]=useState<InputMode>('idle'),[message,notice]=useState(''),[error,fail]=useState(''),[unavailable,warn]=useState(''),[position,seek]=useState(-6),[feedback,show]=useState(''),[out,set]=useState<Outcome>();
 const [lights,flash]=useState<boolean[]>([]);
 const active=useRef<Session|null>(null),count=4,beat=60/bpm;
 const latest=useRef(onFinished);latest.current=onFinished;
 function stop(){
 active.current?.cancel();active.current=null;tell('idle');show('');seek(-6)
 }
 function reset(){stop();set(undefined);flash([]);notice('');fail('')}
 function begin(activity:InputMode){
 stop();notice('');fail('');tell(activity);
 const job=new Session();active.current=job;return job;
 }
 function result(data:Clip,origin:Source,position?:number){
 const done={result:assessPhrase(data,p,bpm,position,tolerance),origin,data,tempo:bpm,tolerance,phrase:p};
 set(done);latest.current?.(done);
 }
 function reject(job:Session,e:unknown){if(active.current===job){stop();fail(describeError(e))}}
 function record(){
 if(mode==='live'){active.current?.finish();return}
 if(mode==='asking'){stop();return}
 const job=begin('asking');set(undefined);flash([]);let graded=0;
 const total=(p.beats+count)*beat;
 let lead=.12;
 void job.record((ctx,start)=>{
 if(job!==active.current)return;
 const guide=phraseBuffer(beatTrack(p,bpm,count,backing),total);
 const buf=ctx.createBuffer(1,guide.length,24000);buf.getChannelData(0).set(guide);
 const track=ctx.createBufferSource();track.buffer=buf;track.connect(ctx.destination);
 lead=ctx.currentTime-start+.12;
 track.start(start+lead);
 tell('live');seek(-count);
 },(frames,t,data)=>{
 if(job!==active.current)return;
 const at=(t-lead)/beat-count;
 seek(at);
 const pitch=frames.at(-1)?.pitch;
 const aim=p.aims.find(a=>a.at<=at&&a.at+a.beats>at);
 show(at<0?'Вступление · '+(count+Math.floor(Math.max(-count,at))+1):aim?.notes.length===1&&pitch?note(nearestMidi(pitch.hz)):aim?.name||'Пауза');
 if(backing&&graded<p.aims.length){
 const target=p.aims[graded],expected=lead+count*beat+target.at*beat+delay/1000;
 if(t>=expected+Math.min(.32,beat*target.beats*.87)){
 const from=Math.max(0,Math.floor((expected-.24)*data.rate));
 const short={pcm:data.pcm.subarray(from),rate:data.rate};
 const hit=attacks(short,target.notes.length>1,.082).map(x=>x+from/data.rate).filter(x=>Math.abs(x-expected)<=tolerance/1000).sort((a,b)=>Math.abs(a-expected)-Math.abs(b-expected))[0];
 const live=judge(data,target,graded,expected,beat,tolerance,hit);
 flash(old=>[...old,live.ok]);graded++;
 }
 }
 if(t>=lead+total+.26+Math.max(0,delay/1000))job.finish();
 },(recording,why)=>{
 if(job!==active.current)return;
 stop();notice(why);
 if(recording&&recording.pcm.length/recording.rate>lead+count*beat+.04)result(recording,'live',lead+count*beat+delay/1000);
 else fail('После отсчёта не хватило времени на запись. Попробуйте ещё раз.')
 }).catch(e=>reject(job,e));
 }
 function load(file:File){
 const job=begin('decoding');set(undefined);
 void job.decode(file).then(data=>{if(job===active.current&&data){stop();result(data,'file')}}).catch(e=>reject(job,e));
 }
 function demo(mistake:boolean){reset();result(practiceExample(p,bpm,mistake),'demo',0)}
 function listen(replay=false){
 if(mode==='reference'||mode==='replay'){stop();return}
 const job=begin(replay?'replay':'reference');
 const data=replay&&out?out.data:practiceExample(p,bpm);
 const shift=replay&&out?out.result.position:0;
 void job.play(data,0,time=>{if(job===active.current)seek((time-shift)/beat)},()=>{if(job===active.current)stop()}).catch(e=>reject(job,e));
 }
 useEffect(()=>{
 warn(micUnavailable());
 function gone(){if(active.current){stop();notice('Сеанс остановлен при уходе со страницы.')}}
 function hide(){if(document.hidden)gone()}
 window.addEventListener('pagehide',gone);document.addEventListener('visibilitychange',hide);
 return()=>{active.current?.cancel();active.current=null;window.removeEventListener('pagehide',gone);document.removeEventListener('visibilitychange',hide)}
 },[]);
 return {out,mode,lights,feedback,position,unavailable,error,message,record,load,demo,listen,stop,reset,busy:mode!=='idle'};
}
export type TakeControl=ReturnType<typeof useTake>;
