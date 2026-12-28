import {siteUrl} from '../lib/host';
import {useEffect,useMemo,useState} from 'react';
import {techniques,defaults,generateStudy,lengths,modes,scaleSet,studyLink,studyParams,type Study} from './studies';
import {Paper} from './Paper';
import {toPhrase} from './model';
import {download} from './io';
import {PaperTab} from '../performance/display';
import {scorePlayer} from './player';
import {sendScore,sendToListener} from './transfer';
import {formatPitchClass} from '../music/guitar';
import {reportTool} from '../school/tool-report';
import '../performance/perform.css';
import './score.css';
import './generator.css';
const names=['Начинаю','Осваиваю','Уверенно'];
export function Generator(){
 const [p,set]=useState(defaults),[click,metronome]=useState(true),[loop,repeat]=useState(false),[bar,find]=useState(0),[player]=useState(scorePlayer),[step,mark]=useState(-1),[running,run]=useState(false),[text,tell]=useState(''),[full,expand]=useState(false);
 const chart=useMemo(()=>generateStudy(p),[p]);
 const [title,tip,test]=techniques[p.tech];
 const flat=[3,5,8,10].includes(p.root);
 const display=(pc:number)=>formatPitchClass(pc,'latin',flat?'flat':'sharp');
 const keys=scaleSet(p).map(display);
 const phrase=useMemo(()=>toPhrase(chart,0,bar),[chart,bar]);
 const time=Math.round(240*p.bars/p.tempo);
 function stop(){player.stop();mark(-1);run(false)}
 useEffect(()=>{
 set(studyParams(new URLSearchParams(location.search)));
 function hidden(){if(document.hidden)stop()}
 document.addEventListener('visibilitychange',hidden);
 return()=>{player.release();document.removeEventListener('visibilitychange',hidden)}
 },[player]);
 function update(q:Partial<Study>){
 stop();const d={...p,...q};set(d);find(0);tell('');history.replaceState(null,'',siteUrl(studyLink(d)))
 }
 async function play(one=false){
 stop();tell('');run(true);
 try{await player.play(chart,one?bar:0,one?bar:p.bars-1,loop,0,click,(n,i)=>{find(n);mark(i/4)},()=>{mark(-1);run(false)})}catch{stop();tell('Проверьте разрешение на воспроизведение звука.')}
 }
 async function copy(){
 const value=location.origin+studyLink(p);
 try{await navigator.clipboard.writeText(value);tell('Ссылка на это упражнение скопирована.')}catch{tell(value)}
 }
 function another(){
 const previous=JSON.stringify(chart.tracks[0].bars);
 let seed=Math.floor(Math.random()*9_000_000)+1;
 for(let i=0;i<20;i++){
 const next=generateStudy({...p,seed});
 if(JSON.stringify(next.tracks[0].bars)!==previous)break;
 seed+=10391;
 }
 update({seed})
 }
 function save(){
 tell(reportTool({tool:'practice',bpm:p.tempo,exercise:title+' · '+display(p.root)+' · '+modes[p.mode][0],detail:names[p.level]+' · '+p.bars+' такт. · №'+p.seed})?'Отмечено в журнале практики.':'Не получилось сохранить результат.')
 }
 return <div className="performance study-gen">
 <header className="pf-head dark grain"><div className="wrap"><p className="eyebrow">Мастерская · 12 приёмов</p>
 <h1 className="display">Генератор <em>упражнений</em></h1>
 <p className="lead">Выберите одну задачу для рук. Сыграйте каждый такт отдельно, затем соедините их в своём темпе.</p></div></header>
 <div className="wrap gen-layout">
 <aside><h2 className="display subhead">Условия</h2>
 <div className="pf-options"><label>Приём<select value={p.tech} onChange={e=>update({tech:e.target.value as Study['tech']})}>{Object.entries(techniques).map(([k,t])=><option key={k} value={k}>{t[0]}</option>)}</select></label>
 <label>Основной тон<select value={p.root} onChange={e=>update({root:+e.target.value})}>{Array.from({length:12},(_,i)=><option key={i} value={i}>{formatPitchClass(i,'latin',[3,5,8,10].includes(i)?'flat':'sharp')}</option>)}</select></label>
 <label>Лад<select value={p.mode} onChange={e=>update({mode:e.target.value as Study['mode']})}>{Object.entries(modes).map(([k,m])=><option value={k} key={k}>{m[0]}</option>)}</select></label>
 <label>Сложность<select value={p.level} onChange={e=>update({level:+e.target.value as Study['level']})}>{names.map((n,i)=><option key={i} value={i}>{n}</option>)}</select></label>
 <label>Темп · {p.tempo} уд/мин<input type="range" min={42} max={180} value={p.tempo} onChange={e=>update({tempo:+e.target.value})}/></label>
 <label>Продолжительность<select value={p.bars} onChange={e=>update({bars:+e.target.value})}>{lengths.map(n=><option key={n} value={n}>{n} такт. · {Math.round(240*n/p.tempo)} с</option>)}</select></label></div>
 <button type="button" className="btn ink" onClick={another}>Другое упражнение ↗</button>
 <p className="label">Строй E A D G B E · 4/4</p>
 </aside>
 <section className="gen-panel">
 <p className="eyebrow">№ {p.seed} · {display(p.root)} · {modes[p.mode][0]}</p>
 <h2 className="display subhead">{title}</h2><p className="lead">{tip}</p>
 <p>Звуки · <b>{keys.join(' · ')}</b></p>
 <div className="actions">
 <button className="btn mini" type="button" onClick={()=>running?stop():void play()}>{running?'■ Стоп':'▶ Всё · '+time+' с'}</button>
 <button className="btn mini ink" type="button" disabled={running} onClick={()=>void play(true)}>▶ Такт {bar+1}</button>
 <label><input type="checkbox" checked={loop} disabled={running} onChange={e=>repeat(e.target.checked)}/>Цикл</label>
 <label><input type="checkbox" checked={click} disabled={running} onChange={e=>metronome(e.target.checked)}/>Метроном</label>
 </div>
 <PaperTab p={phrase} position={step}/>
 <div className="gen-browse"><button type="button" aria-label="Предыдущий такт" className="btn mini line" disabled={running||!bar} onClick={()=>find(bar-1)}>←</button>
 <label>Такт <select disabled={running} value={bar} onChange={e=>find(+e.target.value)}>{chart.tracks[0].bars.map((_,j)=><option key={j} value={j}>{j+1} из {p.bars}</option>)}</select></label>
 <button type="button" aria-label="Следующий такт" className="btn mini line" disabled={running||bar===p.bars-1} onClick={()=>find(bar+1)}>→</button></div>
 <div className="gen-test"><b>Самопроверка</b><p>{test}</p></div>
 <div className="actions"><button type="button" className="btn mini ink" onClick={()=>{if(!sendToListener(chart,0,bar))tell('Включите хранилище вкладки.')}}>Проверить такт</button><button type="button" className="btn mini line" onClick={save}>Отметить в журнале</button></div>
 <p role="status">{text}</p>
 <div className="gen-paper"><div className="actions"><button className="btn mini line" type="button" onClick={()=>expand(!full)}>{full?'Только текущий такт':'Вся партитура'}</button>
 {full&&<button className="btn mini ink" type="button" onClick={()=>window.print()}>Печать / PDF</button>}</div>
 <Paper chart={chart} track={0} measure={full?undefined:bar}/></div>
 <div className="actions"><button type="button" className="btn mini ink" onClick={()=>{if(!sendScore(chart))tell('Включите хранилище вкладки.')}}>В редактор ↗</button>
 <button type="button" className="btn mini line" onClick={()=>void download(chart,'mid')}>Скачать MIDI</button>
 <button type="button" className="btn mini line" onClick={()=>void copy()}>Скопировать ссылку</button></div>
 </section></div></div>
}
