import {Steps} from '../school/access/Steps';
import {where, durationName,spokenNote} from '../school/access/notation';
import {executionFor,saveForComparison} from '../school/progress/capture';
import {useEffect,useRef,useState,useMemo} from 'react';
import {note} from '../academy/model';
import {reportTool} from '../school/tool-report';
import {stringTone} from '../music/colour-key';
import type {Phrase} from './phrases';
import type {TakeControl,Outcome} from './take';
const sign=(n:number)=>n>0?'+'+n:String(n);
export function PaperTab({p,position,onPick}:{p:Phrase;position:number;onPick?:(i:number)=>void}){
const chart=useRef<HTMLDivElement>(null);
const interval=Math.max(.125,Math.min(.5,...p.aims.map(a=>a.beats)));
const selected=p.aims.findIndex(a=>a.at<=position&&a.at+a.beats>position);
useEffect(()=>{
const host=chart.current,el=host?.querySelector<HTMLElement>('[aria-current="step"]');if(!host||!el)return;
 const a=host.getBoundingClientRect(),b=el.getBoundingClientRect();
 if(b.left<a.left+12||b.right>a.right-12)host.scrollLeft+=b.x-a.x-a.width*.32;
},[selected]);
const words=useMemo(()=>({title:'Партия по струнам словами',intro:p.title+'. Считайте по четыре доли. Отметки времени указаны в четвертях от начала фразы.',lines:p.aims.map(a=>{
  const positions=a.frets.map(([s,f],i)=>where(s,f)+(a.notes[i]!=null?' — '+spokenNote(a.notes[i]):''));
  return 'Начало — '+String(a.at).replace('.',',')+'. '+(positions.length>1?'Вместе. ':'')+(positions.join('. ')||a.name)+'. Длительность — '+durationName(a.beats*4)+'.';
})}),[p]);
return <><div className="pf-tab" ref={chart} tabIndex={0} role="region" aria-label="Партия по струнам">
<div style={{width:Math.max(470,p.beats*54/interval+66)}}>
{[1,2,3,4,5,6].map(n=><div key={n} className="pf-wire" style={{top:38+25*(n-1),height:1+n*.15,background:stringTone(n)}}><b>{n}</b></div>)}
{Array.from({length:Math.ceil(p.beats)},(_,i)=><span key={i} className={'pf-time '+(i%4===0?'pf-first':'')} style={{left:'calc(39px + (100% - 57px) * '+i/p.beats+')'}}>{i%4+1}</span>)}
{p.aims.map((a,i)=><button key={i} type="button" className="pf-hit" disabled={!onPick} onClick={()=>onPick?.(i)} style={{left:'calc(39px + (100% - 57px) * '+a.at/p.beats+')'}} aria-current={selected===i?'step':undefined}>
{a.frets.map(([s,f])=><i key={s} style={{top:38+(s-1)*25,background:stringTone(s)}}>{f}{' '}</i>)}<em>{a.name}</em>
<span className="sr-only">{'. Атака '+(i+1)+' · '+a.frets.map(([s,f])=>'струна '+s+', лад '+f).join(', ')}</span>
</button>)}</div></div><Steps description={words} active={selected}/></>
}
export function TakeButtons({ctrl,game=false}:{ctrl:TakeControl;game?:boolean}){
 const input=useRef<HTMLInputElement>(null),{busy,mode}=ctrl;const live=mode==='live'||mode==='asking',listen=mode==='reference';
 return <div className="pf-controls">
 <div className="actions">
 <button type="button" className="btn mini" onClick={ctrl.record} disabled={!!ctrl.unavailable||busy&&!live}>{mode==='asking'?'Отменить запрос':live?'■ Завершить дубль':game?'▶ Играть с микрофоном':'● Начать запись'}</button>
 <button type="button" className="btn mini line" onClick={()=>ctrl.listen()} disabled={busy&&!listen}>{listen?'■ Стоп':'▶ Образец'}</button>
 <button type="button" className="btn mini line" disabled={busy&&mode!=='decoding'} onClick={()=>mode==='decoding'?ctrl.stop():input.current?.click()}>{mode==='decoding'?'Отменить загрузку':'Открыть файл'}</button>
 <input ref={input} aria-label="Запись исполнения" type="file" hidden accept="audio/*,.wav,.ogg,.m4a,.mp3" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)ctrl.load(f)}}/>
 </div>
 {ctrl.unavailable&&<p>{ctrl.unavailable} <a href="/school/device/">Подключение ↗</a></p>}
 <p role="status">{mode==='asking'?'Ожидаю разрешения на микрофон…':mode==='decoding'?'Читаю файл…':ctrl.message}</p>{ctrl.error&&<p role="alert">{ctrl.error}</p>}
 </div>
}
export function Feedback({out,ctrl,adjust,isGame=false}:{out:Outcome;ctrl:TakeControl;adjust:(bpm:number,range?:[number,number])=>void;isGame?:boolean}){
 const {result:r,origin,tempo,phrase:p}=out;
 const [stored,status]=useState('');
 const [saved,set]=useState(''),replay=ctrl.mode==='replay';
 const first=r.rows[r.focus];
 const advice=r.warning||(r.score===100?'Полный проход. Сыграйте ещё раз на четыре удара быстрее или уберите подсказки.':first.actual===undefined?'Подготовьте движение за одну долю до пропуска. Проговорите счёт и сыграйте только соседние атаки.':first.chord&&!first.inTune?'Зажмите форму заново и переберите струны по одной. Сверьте с подсказанными звуками и вернитесь к короткому удару.':!first.inTune?'Сравните с образцом одну высоту и проверьте её тюнером. Затем добавьте предыдущую ноту.':r.extra.length?'Отметьте в записи незапланированный удар. Проверьте глушение соседних струн и громкость фонового клика.':'Проговорите ритм на одной ноте. При постоянном сдвиге проверьте задержку устройства.');
 return <section className="pf-feedback" aria-label="Разбор исполнения">
 <div className="pf-score"><div><p className="label">{origin==='demo'?'Демонстрация':origin==='live'?'Ваш дубль':'Ваша запись'} · {tempo} уд/мин</p>
 <h2 className="subhead">{isGame?r.points+' очков':r.score+' из 100'}</h2></div>
 <div className="actions"><button type="button" className="btn mini ink" disabled={ctrl.busy&&!replay} onClick={()=>ctrl.listen(true)}>{replay?'Остановить':'▶ Мой дубль'}</button>
 <button className="btn mini line" type="button" onClick={ctrl.reset}>Удалить дубль</button></div></div>
 <dl>{[['В ритме',r.inTime+'/'+r.rows.length],['По высоте',r.inTune+'/'+r.rows.length],['Пропуски',r.missed],['Лишние',r.extra.length],[isGame?'Лучшая серия':'Ошибка по времени',isGame?r.best:r.average===null?'—':r.average+' мс']].map(([a,b])=><div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
 <p className="lead">{advice}</p>
 {r.extra.length>0&&<p>Дополнительные атаки от начала записи — {r.extra.slice(0,10).map(x=>x.toFixed(2)).join(', ')} с{r.extra.length>10?' и другие':''}.</p>}
 {origin==='file'&&<p>Начало выровнено по группе атак. Сдвиг записи {r.position.toFixed(2)} с. Постоянную задержку входа по такой записи определить нельзя.</p>}
 <div className="actions">
 {r.score<100&&<button className="btn mini ink" type="button" disabled={ctrl.busy} onClick={()=>adjust(r.next,[r.from,r.to])}>Разобрать атаки {r.from+1}–{r.to+1} · {r.next} уд/мин</button>}
 <button className="btn mini line" type="button" disabled={ctrl.busy} onClick={()=>adjust(r.next)}>Повторить · {r.next} уд/мин</button>
 {origin!=='demo'&&<button className="btn mini line" type="button" disabled={!!saved} onClick={()=>set(reportTool({tool:isGame?'race':'listener',exercise:p.title+(p.startIndex!==undefined?' · атаки '+(p.startIndex+1)+'–'+(p.startIndex+p.aims.length):''),execution:executionFor(out),score:r.score,bpm:tempo,detail:'В ритме '+r.inTime+' из '+r.rows.length+', высота '+r.inTune+', лишних '+r.extra.length+', серия '+r.best})?'В журнале':'Запись недоступна')}>{saved||'В журнал'}</button>}
 {origin!=='demo'&&<button type="button" className="btn mini line" disabled={stored==='Сохранено'||stored==='Сохраняю…'} onClick={async()=>{
 status('Сохраняю…');
 try{await saveForComparison(out);status('Сохранено')}
 catch{status('Не удалось сохранить звук. Проверьте свободное место и доступ к хранилищу браузера.')}
 }}>Сохранить звук на устройстве</button>}
 </div>
 {origin!=='demo'&&<p className="pf-save" role="status">{stored&&stored+' · '}<a href="/school/progress/" className="text-cta">Мой прогресс и сравнение записей ↗</a></p>}
 <div className="pf-table" tabIndex={0} role="region" aria-label="Результаты по атакам"><table><thead><tr><th>№</th><th>Цель</th><th>Сдвиг</th><th>Высота</th><th>Результат</th></tr></thead><tbody>
 {r.rows.map((row,i)=><tr key={i} className={row.ok?'good':'fix'}><td>{i+1}</td><td>{row.aim.name}</td>
 <td>{row.offset===undefined?'—':sign(row.offset)+' мс'}</td>
 <td>{row.chord?Array.from(new Set(row.aim.notes.map(n=>n%12))).map(n=><span key={n}>{(row.chord!.present.includes(n)?'✓ ':'? ')+note(n+60).slice(0,-1)} </span>):row.pitch===undefined?'—':sign(row.pitch)+' ц.'}</td>
 <td>{row.ok?'✓ ':''}{row.why}</td></tr>)}
 </tbody></table></div>
 <small>Знак «+» означает опоздание по времени и завышение по высоте. 100 центов составляют полутон. Для аккорда проверяется состав звуков без учёта повторов и октав. «?» означает, что звук не удалось уверенно выделить.</small>
 </section>
}
