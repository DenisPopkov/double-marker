import {useEffect,useRef,useState} from 'react';
import {Calibration,clockDelay,fromLocation,levels} from './Listener';
import {classes,padJudge,recordGame,records,scoreSeries,windows} from './game';
import {useTake,type Outcome} from './take';
import {beatTrack,phrases,phraseEvents,segment,type Phrase} from './phrases';
import {TakeButtons,PaperTab,Feedback} from './display';
import {sequencePlayer} from '../music/sequence';
import './groove.css';

const colors=['#91bafb','#dda9ff','#ff8454','#ace36b','#40d3c2','#fadc75'];
type Pad={hits:number[];errors:number;at:number;mode:'touch'|'watch'};
type PadScore=ReturnType<typeof scoreSeries>&{first:number;errors:number};
function Highway({p,at,lights,punch,inPlay,done}:{p:Phrase;at:number;lights:(boolean|undefined)[];punch:(n:number)=>void;inPlay:boolean;done:boolean}){
 const board=useRef<HTMLDivElement>(null);
 const [width,size]=useState(780);
 useEffect(()=>{const x=board.current!;const observer=new ResizeObserver(()=>size(x.clientWidth||780));observer.observe(x);return()=>observer.disconnect()},[]);
 const cursor=Math.max(72,Math.min(184,width*.19)),step=Math.min(156,Math.max(85,width/6.2));
 const xAt=(beat:number)=>cursor+(beat-at)*step;
 return <div className="run-highway" ref={board}>
 <div aria-hidden="true" className="run-past" style={{width:cursor}}/>
 <div aria-hidden="true" className="run-line" style={{left:cursor}}/>
 <div className="run-window" aria-hidden="true" style={{transform:'translate3d('+xAt(0)+'px,0,0)'}}>
 {Array.from({length:Math.ceil(p.beats+4)},(_,i)=>i-4).map(i=><span key={i} className={i%4===0?'one':''} style={{left:i*step}}><small>{i<0?i+5:i%4+1}</small></span>)}</div>
 <div className="run-strings">{colors.map((color,k)=>{
 const tone=k+1;return <div key={k} className="run-stripe">
 <span className="run-wire" style={{height:k*.4+1}}/>
 <button type="button" aria-label={'Струна '+tone} onPointerDown={e=>{if(e.pointerType)e.preventDefault();punch(tone)}} onClick={e=>{if(!e.detail)punch(tone)}} disabled={!inPlay} style={{borderColor:color,color}}>{tone}</button>
 <div aria-hidden="true" className="run-line-notes" style={{transform:'translate3d('+xAt(0)+'px,0,0)'}}>
 {p.aims.map((a,i)=>{
 const here=a.frets.find(([s])=>s===tone);if(!here)return null;
 const ok=lights[i],active=Math.abs(a.at-at)<.16;
 return <span key={i} className={'run-chip '+(ok===true?'ok':ok===false?'bad':active?'now':'')} style={{left:a.at*step,backgroundColor:color}}>
 <i style={{backgroundColor:color,width:Math.max(10,a.beats*step-30)}}/><b>{ok===true?'✓':ok===false?'×':here[1]}</b></span>
 })}
 </div></div>
 })}</div>
 {at<-.3&&!done&&<strong aria-hidden="true" className="run-count">{Math.ceil(-at)}</strong>}
 <div className="run-guide" aria-hidden="true" style={{left:cursor}}>▲</div>
 </div>
}
export function Groove(){
 const [p,set]=useState(phrases[0]),[base,choose]=useState(phrases[0]),[level,chooseLevel]=useState(0),[bpm,speed]=useState(60),[delay,calibrate]=useState(0),[best,msg]=useState(''),[version,newVersion]=useState(0);
 const [pad,display]=useState<Pad>(),[result,end]=useState<PadScore>(),[issue,error]=useState('');
 const [player]=useState(sequencePlayer);
 const pulse=useRef<Pad|undefined>(undefined);
 const trackRef=useRef<HTMLDivElement>(null);
 const recordId=(type:'live'|'touch')=>[base.key,level,bpm,type].join(':');
 const [top,topScore]=useState<{live:number;touch:number}>({live:0,touch:0});
 function load(){
 const value=(mode:'live'|'touch')=>records().find(x=>x.key===recordId(mode))?.points??0;
 topScore({live:value('live'),touch:value('touch')})
 }
 function finish(out:Outcome){
 newVersion(n=>n+1);
 if(out.origin==='live'&&p===base&&!out.result.warning&&out.result.points>0){
 msg(recordGame(recordId('live'),out.result.points,out.result.best,out.result.score));load()
 }else msg(out.origin==='file'?'Файл · вне рекордов':p!==base?'Отрывок · вне рекордов':'');
 }
 const take=useTake(p,bpm,delay,windows[level],true,finish);
 function change(data:Phrase,tempo=data.tempo,nextLevel=data.tier){
 clear();set(data);choose(data);speed(tempo);chooseLevel(nextLevel);
 history.replaceState(null,'','?exercise='+data.key+'&tempo='+tempo+'&level='+nextLevel);
 }
 useEffect(()=>{
 const {data,tempo}=fromLocation(),level=new URLSearchParams(location.search).get('level');
 choose(data);set(data);speed(tempo);chooseLevel(level&&/^[0-2]$/.test(level)?Number(level):data.tier);calibrate(clockDelay());
 function stopHidden(){if(document.hidden)cancelPad()}
 document.addEventListener('visibilitychange',stopHidden);
 return()=>{document.removeEventListener('visibilitychange',stopHidden);player.release()}
 },[player]);
 useEffect(load,[base,level,bpm,version]);
 function update(data?:Pad){pulse.current=data;display(data)}
 function cancelPad(){player.stop();update()}
 function clear(){cancelPad();take.reset();msg('');end(undefined);error('')}
 const playing=!!pad||take.busy;
 function punch(wire:number){
 const game=pulse.current;if(!game||game.mode!=='touch')return;
 if(game.at<-.25)return;
 const hit=padJudge(p,bpm,game.at,wire,level,game.hits);
 update(hit===-1?{...game,errors:game.errors+1}:{...game,hits:[...game.hits,hit]});
 }
 useEffect(()=>{
 const onKey=(event:KeyboardEvent)=>{
 if(!pulse.current||event.repeat||event.altKey||event.metaKey||event.ctrlKey||!/[1-6]/.test(event.key)||event.key.length!==1)return;
 if(['INPUT','SELECT','TEXTAREA'].includes((event.target as Element)?.tagName))return;
 event.preventDefault();punch(+event.key)
 };
 window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey);
 });
 function focus(){trackRef.current?.scrollIntoView({block:'center',behavior:'instant'})}
 useEffect(()=>{if(take.mode==='live')focus();if(['asking','decoding','reference'].includes(take.mode)){end(undefined);msg('');error('')}},[take.mode]);
 async function run(mode:'watch'|'touch'){
 clear();focus();
 update({mode,at:-4,hits:[],errors:0});
 const events=beatTrack(p,bpm,4,true);if(mode==='watch')events.push(...phraseEvents(p,bpm,4));
 try{await player.play(events,(4+p.beats)*60/bpm+.22,t=>{
  if(!pulse.current)return;update({...pulse.current,at:t*bpm/60-4});
 },()=>{
 const game=pulse.current;update();
 if(game?.mode==='touch'){
 const grades=p.aims.map((_,i)=>game.hits.includes(i));
 const outcome={...scoreSeries(grades,game.errors),errors:game.errors,first:grades.indexOf(false)};end(outcome);
 if(p===base&&outcome.points>0){msg(recordGame(recordId('touch'),outcome.points,outcome.best,outcome.score));load()}
 }
 })}catch{cancelPad();error('Звук недоступен. Проверьте разрешение на воспроизведение в браузере.')}
 }
 function adjust(tempo:number,range?:[number,number]){clear();speed(tempo);if(range)set(segment(p,...range));focus()}
 const at=pad?.at??(take.mode==='idle'||take.mode==='asking'||take.mode==='decoding'?-.22:take.position);
 const lights=p.aims.map((a,i)=>pad?.mode==='touch'?pad.hits.includes(i)?true:at>a.at+windows[level]*bpm/60000?false:undefined:take.mode==='live'?take.lights[i]:take.mode==='idle'?take.out?.result.rows[i]?.ok:undefined);
 const live=!playing&&result?{...result,streak:result.best}:scoreSeries(lights.filter((b):b is boolean=>typeof b==='boolean'),pad?.errors);
 const label=pad?.mode==='touch'?'Ритм на экране':pad?.mode==='watch'?'Показ с группой':take.mode==='live'?take.feedback||'Слушаю':take.mode==='reference'?'Образец':take.mode==='replay'?'Ваш дубль':'Сыграйте на линии';
 return <div className="performance run-game">
 <header className="pf-head dark grain"><div className="wrap">
 <p className="eyebrow">Игра с гитарой · ритм и высота</p><h1 className="display">Линия <em>атаки</em></h1><p className="lead">Играйте, когда цифра проходит через жёлтую линию. Цифра означает лад. Сверху первая, самая тонкая струна.</p>
 </div></header>
 <div className="wrap run-stage">
 <div className="pf-options"><label>Партия<select disabled={playing} value={base.key} onChange={e=>change(phrases.find(x=>x.key===e.target.value)!)}>{levels.map((l,i)=><optgroup key={l} label={l}>{phrases.filter(x=>x.tier===i).map(x=><option value={x.key} key={x.key}>{x.title}</option>)}</optgroup>)}</select></label>
 <label>Допуск<select disabled={playing} value={level} onChange={e=>change(base,bpm,+e.target.value)}>{classes.map((l,i)=><option value={i} key={l}>{l} · ±{windows[i]} мс</option>)}</select></label>
 <label>Темп · {bpm} уд/мин<input type="range" aria-label="Темп" min={42} max={150} value={bpm} disabled={playing} onChange={e=>change(base,+e.target.value,level)}/></label></div>
 <p>{p.guide}</p>
 {p!==base&&<button className="btn mini ink" type="button" disabled={playing} onClick={()=>change(base,bpm,level)}>Вернуться к полной партии</button>}
 <div className={'run-board'+(playing?' is-playing':'')} ref={trackRef}>
 <div className="run-bar"><span>{label}</span><span>{live.points} очк. · серия {live.streak}</span></div>
 <Highway p={p} at={at} lights={lights} punch={punch} inPlay={pad?.mode==='touch'} done={!playing}/>
 {pad?<button className="btn mini" type="button" onClick={cancelPad}>■ Остановить</button>:<TakeButtons ctrl={take} game/>}
 {!playing&&<div className="actions run-alt"><button type="button" className="btn mini paper" onClick={()=>void run('watch')}>Показ с группой</button><button type="button" className="btn mini paper" onClick={()=>void run('touch')}>Ритм на экране · 1–6</button></div>}
 {issue&&<p role="alert">{issue}</p>}
 </div>
 <p className="run-best" role="status">{best||'Рекорды на этом темпе'} · микрофон {top.live} · экран {top.touch}</p>
 {result&&<div className="run-final"><h2 className="subhead">{result.points} очков</h2><p>Попадания {result.hits} из {p.aims.length} · серия {result.best} · лишние касания {result.errors}</p>
 <div className="actions"><button type="button" className="btn mini ink" disabled={playing} onClick={()=>void run('touch')}>Ещё раз</button>
 {result.first>=0&&<button type="button" className="btn mini line" disabled={playing} onClick={()=>adjust(Math.max(42,bpm-8),[Math.max(0,result.first-1),Math.min(p.aims.length-1,result.first+2)])}>Повторить переход</button>}</div></div>}
 {take.out&&<Feedback key={version} out={take.out} ctrl={take} isGame adjust={adjust}/>}
 <details><summary>Табулатура целиком</summary><PaperTab p={p} position={at}/></details>
 <Calibration busy={playing} value={delay} change={calibrate}/>
 <div className="run-how">
 <div><h2>На гитаре</h2><p>Сначала посмотрите пример с группой. Наденьте наушники, выберите чистый звук и включите микрофон. После четырёх щелчков играйте партию. Проверка по микрофону учитывает высоту и время. Серию во время игры оцениваем предварительно, после последней ноты пересчитываем весь дубль.</p></div>
 <div><h2>Без инструмента</h2><p>Выберите «Ритм на экране». Нажимайте кнопку с номером струны слева или клавиши 1–6 на клавиатуре. Для аккорда достаточно одной из показанных струн. Здесь проверяются только струна и ритм.</p></div>
 <div><h2>Как считать очки</h2><p>Попадание даёт 100, каждое следующее в серии добавляет 10 к стоимости удара до 200. Частичное совпадение на микрофоне даёт 20, лишняя атака снимает 25. Рекорды полной партии остаются в браузере. Файл до 30 секунд и 8 МБ можно разобрать вне зачёта.</p></div></div>
 <a className="text-cta" href={'/school/listener/?exercise='+p.key+'&tempo='+bpm}>К подробному разбору ↗</a> · <a className="text-cta" href={'/school/score/?exercise='+base.key}>Открыть в редакторе ↗</a>
 </div></div>
}
