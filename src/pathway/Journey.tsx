import {siteUrl} from '../lib/host';
import { useEffect,useState } from 'react';
import { readProgress } from '../lib/progress';
import { profile } from '../school/profile';
import { branches,levels,aims,skills } from './course';
import { checks } from './checks';
import { initialMap,mark,mapState,saveMap,toMap,suggest,missing,locationSkill,type MapState } from './state';
import './journey.css';
const tools=[['Репетиция по табам','/school/practice/'],['Метроном','/tools/metronome/'],['Слуховой тренажёр','/school/drills/'],['Собрать аккорд','/tools/chord-builder/'],['Играть с группой','/school/band/'],['Мастерская гармонии','/school/harmony/'],['Студия записи','/school/studio/']];
const routes=[['Занятие с нуля','/read/odna-nota/?chapter=1&intro=1'],['Первые 30 дней','/school/month/'],['Все программы','/programs/'],['Кабинет ученика','/school/']];
function Exam({stage,passed,toggle}:{stage:number;passed:string;toggle:()=>void}){
const [name,brief,criteria,quiz]=checks[stage];
const [answers,set]=useState<number[]>([]),[proof,check]=useState<boolean[]>([]);
const correct=quiz.filter((q,i)=>q[2]===answers[i]).length;
const ready=correct===quiz.length&&criteria.every((_,i)=>proof[i]);
return <section className="jm-exam" id="exam">
<div className="wrap">
<header><p className="eyebrow">Проверка · уровень {stage}</p><h2 className="subhead">{name}</h2><p className="lead">{brief}</p></header>
<div><h3>Сначала проверьте себя</h3>{quiz.map(([q,opts,answer,why],i)=><fieldset key={q}><legend>{i+1}. {q}</legend>{opts.map((v,j)=><label key={v} className={answers[i]===j?(answer===j?'jm-good':'jm-retry'):''}><input type="radio" name={'jm-'+stage+'-'+i} checked={answers[i]===j} onChange={()=>set(prev=>{const a=[...prev];a[i]=j;return a})}/>{v}</label>)}<p role="status">{typeof answers[i]==='number'&&((answers[i]===answer?'Верно. ':'Попробуйте ещё. ')+why)}</p></fieldset>)}</div>
<aside><h3>Затем сыграйте</h3><p>Прослушайте дубль и отметьте, что получилось. Оценка исполнения самостоятельная.</p>{criteria.map((v,i)=><label key={v}><input type="checkbox" checked={!!proof[i]} onChange={()=>check(prev=>{const a=[...prev];a[i]=!a[i];return a})}/>{v}</label>)}
<p role="status">{passed?'Проверка пройдена · '+passed:('Верно '+correct+' из 3 · Сыграно '+proof.filter(Boolean).length+' из 3')}</p>
<button className={'btn '+(passed?'line':'ink')} disabled={!passed&&!ready} onClick={toggle}>{passed?'Снять отметку':'Завершить уровень'}</button>
{!passed&&!ready&&<small>Нужны три верных ответа и три отметки за исполнение. Можно повторять без ограничений.</small>}
{passed&&stage<6&&<a className="text-cta" href={toMap((stage+1)*7)}>К следующему уровню →</a>}</aside></div></section>
}
export function Journey({links}:{links:{title:string;href:string}[]}){
const [state,set]=useState(initialMap),[doneLessons,learned]=useState(new Set<string>()),[warn,fault]=useState(false);
const [goal,aim]=useState<number|undefined>();
useEffect(()=>{
 const data=mapState();const preferred={start:0,rhythm:1,ear:2,chords:3,solo:4,writing:5,sound:6,stage:1}[profile().goal];
 const qs=new URLSearchParams(location.search);
 const restore=()=>{const m=mapState();set({...m,active:locationSkill(new URLSearchParams(location.search),m.active)});learned(readProgress())};
 aim(preferred);set({...data,active:locationSkill(qs,data.active)});
 learned(readProgress());window.addEventListener('popstate',restore);window.addEventListener('storage',restore);window.addEventListener('pageshow',restore);
 if(location.hash==='#exam')requestAnimationFrame(()=>document.querySelector('#exam')?.scrollIntoView());
 return()=>{window.removeEventListener('popstate',restore);window.removeEventListener('storage',restore);window.removeEventListener('pageshow',restore)};
},[]);
const current=skills[state.active],{level,branch,id}=current;const next=suggest(state),desired=suggest(state,goal),needs=missing(state,id);
const immediate=current.needs.filter(i=>!state.done[i]),indirect=needs.filter(i=>!current.needs.includes(i));const book=links[id],activity=tools[branch];
function commit(next:MapState){set(next);fault(!saveMap(next))}
function select(i:number,focus=true){
 if(!skills[i])return;
 commit({...state,active:i});
 if(i!==id||location.hash)history.pushState({},'',siteUrl(toMap(i)));
 if(focus)requestAnimationFrame(()=>{const dest=document.getElementById('focus');dest?.focus({preventScroll:true});if(dest&&(!matchMedia('(min-width: 1020px)').matches||dest.getBoundingClientRect().top<80||dest.getBoundingClientRect().top>innerHeight-80))dest.scrollIntoView({block:'start'})});
}
const count=Object.keys(state.done).length;
function jump(i:number,txt?:string){return <button key={i} type="button" onClick={()=>select(i)}>{txt&&<b>{txt} </b>}{skills[i].name} ↗</button>}
return <div className="journey">
<div className="jm-head dark grain"><div className="wrap"><div><p className="eyebrow">Школа гитары · 7 уровней</p><h1 className="display">Карта <em>обучения</em></h1><p className="lead">Начните с первого щипка или выберите то, что хотите сыграть. Любой урок доступен сразу.</p></div>
<div className="jm-meter"><div><strong>{count}</strong> / 49 навыков</div><progress value={count} max={49} aria-label="Навыки"/><span>Итоговые работы · {Object.keys(state.exams).length} из 7</span></div></div></div>
<div className="jm-body wrap">
<div className="jm-nav"><div className="jm-levels" role="group" aria-label="Выбор уровня">{levels.map((l,j)=><button key={l} type="button" onClick={()=>select(j*7+branch,false)} aria-label={'Уровень '+j+'. '+l} aria-pressed={j===level}>{j}{state.exams[j]?' ✓':''}</button>)}</div>
<div className="jm-stage"><b className="label">Уровень {level}</b><h2>{levels[level]}</h2><p>{aims[level]}</p></div>
<div className="jm-chart" aria-label="Навыки по уровням" role="group"><div><span>Навык</span>{levels.map((l,j)=><span key={l}>{j}</span>)}</div>
{branches.map((b,k)=><div key={b} className={k===branch?'jm-here':''}><button type="button" onClick={()=>select(level*7+k)}>{b}</button>{levels.map((_,j)=>{
const i=j*7+k;const done=state.done[i];const prev=current.needs.includes(i);
return <button type="button" key={i} className={done?'jm-done':prev?'jm-prev':''} aria-pressed={i===id} aria-label={b+', уровень '+j+'. '+skills[i].name+(done?', освоено':prev?', пригодится для задания':'')} onClick={()=>select(i)} title={skills[i].name}><i>{done?'✓':i===id?'●':prev?'!':''}</i></button>
})}</div>)}</div>
<div className="jm-key"><span>● Выбрано</span><span>✓ Освоено</span><span>! Пригодится</span></div>
<div className="jm-reco">{next>=0?jump(next,'По порядку ·'):<span>Все навыки отмечены</span>}{desired>=0&&next!==desired&&jump(desired,'К вашей цели ·')}</div>
</div>
<div><article className="jm-task dark grain" id="focus" tabIndex={-1}>
<div className="jm-nr label"><span>Уровень {level} / {branches[branch]}</span><span>{current.minutes} мин</span></div>
<h2 className="subhead" style={current.name.includes('ii–')?{textTransform:'none'}:undefined} aria-live="polite">{current.name}</h2>
<p className="lead">{current.task}</p>
<div className="jm-read"><a href={book.href}>{doneLessons.has(current.source)?'Повторить урок':'Разобрать'} · {book.title} ↗</a>
<a href={id===9?'/school/tuner/':id===0?routes[0][1]:activity[1]}>{id===9?'Тюнер':id===0?routes[0][0]:activity[0]} ↗</a></div>
<div className="jm-proof"><h3 className="label">Как понять, что получилось</h3><p>{current.check}</p></div>
<div className="actions"><button type="button" className={'btn '+(state.done[id]?'line':'')} onClick={()=>commit(mark(state,id))} aria-pressed={!!state.done[id]}>{state.done[id]?'✓ Освоено · снять отметку':'У меня получилось'}</button>
{(id%7===6||skills.filter(s=>s.level===level).every(s=>state.done[s.id]))?<a className="text-cta" href="#exam">Проверка ↓</a>:<button type="button" className="text-cta" onClick={()=>select(id+1)}>Дальше →</button>}</div>
<small role="status">{warn?'Сохранение недоступно. Отметки останутся до перезагрузки.':'Прогресс сохраняется в этом браузере.'}</small>{state.done[id]&&!warn&&<a className="text-cta" href={'/school/achievements/?skill='+id}>Мой значок ↗</a>}</article>
<div className="jm-edges">{!!current.needs.length&&<div><strong>{needs.length?'Стоит повторить':'Уже в основе'}</strong>{(immediate.length?immediate:current.needs).map(i=>jump(i))}{indirect.length>0&&<details><summary>Ещё по теме · {indirect.length}</summary>{indirect.map(i=>jump(i))}</details>}</div>}
<div><strong>Что дальше</strong>{skills.filter(s=>s.needs.includes(id)).slice(0,4).map(s=>jump(s.id))}<a href="#exam">Проверка уровня {level} ↓</a></div></div>
</div></div>
<Exam key={level} stage={level} passed={state.exams[level]} toggle={()=>commit(mark(state,level,true))}/>
<nav className="wrap jm-links" aria-label="Разделы школы">{routes.map(([name,href])=><a key={href} className="text-cta" href={href}>{name} ↗</a>)}</nav>
</div>
}
