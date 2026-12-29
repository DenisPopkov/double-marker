import {useEffect,useMemo,useState} from 'react';
import {chordTypes,chordType,inversion,shapeText} from '../music/chords';
import {note,type Point} from '../academy/model';
import {formula,readRoot,roots as spellings} from '../music/theory';
import {profile,setHand} from '../school/profile';
import {ChordDiagram} from '../school/harmony/figures';
import {sequencePlayer,type Attack} from '../music/sequence';
import {atlas,roots,matches,difficulty,bridge,comfortable,type Form} from './grips';
import {emptyScore} from './model';
import {sendScore} from './transfer';
import '../performance/perform.css';
import './atlas.css';
function Choice({value,set,label}:{value:[string,string];set:(pair:[string,string])=>void;label:string}){
 return <div className="pf-options">
 <label>{label}<select value={value[0]} onChange={e=>set([e.target.value,value[1]])}>{spellings.map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Вид · {value[0]+chordType(value[1]).suffix}<select aria-label={'Вид · '+label} value={value[1]} onChange={e=>set([value[0],e.target.value])}>{chordTypes.map(t=><option key={t.id} value={t.id}>{value[0]+t.suffix} · {t.title}</option>)}</select></label>
 </div>
}
function Card({v,left}:{v:Form;left:boolean}){
 return <><strong>{v.name}</strong><ChordDiagram bar={{form:v.name}} left={left} grip={v.grip}/><span>{shapeText(v.shape)}</span><small>{difficulty[v.tier]} · {v.grip.barre?'с баррэ':'без баррэ'}</small></>
}
function points(form:Form){return form.shape.flatMap((f,i)=>f===null?[]:[[6-i,f] as Point])}
export function Atlas({total}:{total:number}){
 const [[root,id],set]=useState<[string,string]>(['C','major']),[[next,kind],change]=useState<[string,string]>(['A','minor']);
 const [bass,low]=useState(''),[filter,filterBy]=useState('all'),[region,limit]=useState(0),[selected,choose]=useState(''),[count,more]=useState(8),[notes,listen]=useState([0,4,7]);
 const [left,flip]=useState(false),[bpm,speed]=useState(66),[index,target]=useState(0),[player]=useState(sequencePlayer),[playing,play]=useState(''),[error,warn]=useState('');
 useEffect(()=>{
 const q=new URLSearchParams(location.search);set([readRoot(q.get('root'),'C'),chordTypes.find(x=>x.id===q.get('type'))?.id??'major']);choose(q.get('shape')||'');
 const align=()=>flip(profile().hand==='left');align();window.addEventListener('dm:hand',align);
 return()=>{player.release();window.removeEventListener('dm:hand',align)}
 },[player]);
 const options=useMemo(()=>atlas(root,id),[root,id]),other=useMemo(()=>atlas(next,kind),[next,kind]);
 const visible=options.filter(f=>(!bass||f.bass.note===bass)&&
 (filter==='open'?f.open:filter==='easy'?f.tier===0:filter==='barre'?f.grip.barre:filter==='straight'?!f.grip.barre:filter==='closed'?!f.open:true)&&(!region||Math.max(...f.shape.map(n=>n??0))<=region));
 const current=visible.find(f=>f.key===selected)??visible[0],choices=useMemo(()=>current?comfortable(current,other):[],[current,other]);
 const goal=choices[index]??choices[0],link=current&&goal?bridge(current,goal):null;
 const type=chordType(id),tones=formula(root,type.degrees);
 const guesses=useMemo(()=>matches(notes),[notes]);
 function stop(){player.stop();play('');warn('')}
 function reset(){stop();target(0);choose('');more(8)}
 function unfilter(){filterBy('all');limit(0);low('');reset()}
 function select(v:[string,string]){unfilter();set(v)}
 function hear(events:Attack[],duration:number,label='Разбор',repeat=false){
 stop();play(label);void player.play(events,duration,()=>{},()=>play(''),repeat).catch(()=>{play('');warn('Звук недоступен. Проверьте разрешения браузера.')})
 }
 function strike(v:Form,slow=false){
 const d=slow?.42:.024;
 hear(v.midi.map((n,i)=>({start:i*d,length:slow?.65:1.48,notes:[n],level:slow?.58:.38})),v.midi.length*d+(slow?.35:1.5),slow?'По струнам':'Аккорд')
 }
 function cycle(){
 if(!current||!goal)return;
 const beat=60/bpm;
 const list=[current,goal].flatMap((v,i)=>[0,2].map(t=>({start:(i*4+t)*beat,length:beat*1.68,notes:v.midi})));
 hear(list,8*beat,'Переход',true);
 }
 function transfer(){
 if(!current||!goal)return;
 const c=emptyScore(current.name+' → '+goal.name,'4/4',bpm);
 c.tracks[0].bars=[current,goal].map(g=>[0,8].map(at=>({at,len:8,fingers:points(g),fx:'normal'})));
 if(!sendScore(c))warn('Включите хранилище вкладки для переноса.')
 }
 const hint=options.slice().sort((a,b)=>a.tier-b.tier||a.cost-b.cost).find(f=>f.key!==current?.key&&!f.grip.barre);
 return <div className="performance atlas">
 <header className="pf-head dark grain"><div className="wrap">
 <p className="eyebrow">{total.toLocaleString('ru-RU')} форм · {chordTypes.length} видов · 12 тонов</p>
 <h1 className="display">Атлас <em>аккордов</em></h1>
 <p className="lead">Найдите удобную форму для своей руки. Послушайте каждую струну и разучите переход к следующему аккорду.</p>
 </div></header>
 <div className="wrap ax-body">
 <details className="ax-guess"><summary>Узнать аккорд по нотам</summary>
 <p>Отметьте все разные звуки. Октавы и порядок здесь не учитываются. Если важна басовая нота, выберите её ниже.</p>
 <div className="ax-tones">{roots.map((n,i)=><button key={i} type="button" aria-pressed={notes.includes(i)} onClick={()=>{listen(old=>old.includes(i)?old.filter(k=>k!==i):[...old,i]);hear([{notes:[60+i],length:.46,start:0}],.48,n)}}>{n}</button>)}</div>
 <div className="actions"><button className="btn mini line" type="button" onClick={()=>listen([])}>Сбросить ноты</button>
 {!!notes.length&&<button className="btn mini ink" type="button" onClick={()=>hear([{start:0,length:1.4,notes:notes.map(n=>60+n)}],1.45)}>Вместе</button>}</div>
 <p role="status">{notes.length<2?'Нужны хотя бы две ноты.':guesses.length?'Совпадения по полному составу':'Среди '+chordTypes.length+' видов точного совпадения нет. Проверьте терцию, квинту и лишние звуки.'}</p>
 <div className="actions">{guesses.map(g=><button className="btn mini ink" type="button" key={g.name} onClick={()=>select([g.root,g.id])}>{g.name} · {g.tones.map(t=>t.note).join(' ')}</button>)}
 <a className="text-cta" href="/tools/chord-finder/">Найти по струнам и ладам ↗</a></div>
 </details>
 <div className="ax-form"><Choice value={[root,id]} set={select} label="Основной тон"/>
 <div className="pf-options"><label>Бас<select value={bass} onChange={e=>{reset();low(e.target.value)}}><option value="">Любой</option>{tones.map(x=><option value={x.note} key={x.pc}>{x.note} · {inversion(x)}</option>)}</select></label>
 <label>Аппликатура<select value={filter} onChange={e=>{reset();filterBy(e.target.value)}}><option value="all">Любая</option><option value="easy">Для начинающих</option><option value="straight">Без баррэ</option><option value="barre">С баррэ</option><option value="open">С открытыми струнами</option><option value="closed">Закрытая</option></select></label>
 <label>Лад не выше<select value={region} onChange={e=>{reset();limit(+e.target.value)}}>{[0,3,5,7,9,12,15,18].map(x=><option key={x} value={x}>{x||'Без ограничений'}</option>)}</select></label></div>
 </div>
 <div className="ax-focus">
 <div>
 <h2 className="display">{root+type.suffix}</h2>
 <p>{type.title}. {type.explanation}</p>
 <div className="ax-labels">{tones.map(t=><span key={t.pc}>{t.note} <small>{t.degree}</small></span>)}</div>
 {current?<><h3>{current.name} · {inversion(current.bass)}</h3>
 <p>Струны от шестой к первой. × — пропуск, 0 — открытая. Цифры на цветных метках обозначают пальцы от указательного до мизинца.</p>
 <div className="actions"><button type="button" className="btn mini ink" onClick={()=>strike(current)}>▶ Аккорд</button><button type="button" className="btn mini line" onClick={()=>strike(current,true)}>По струнам</button><button type="button" className="btn mini line" onClick={()=>setHand(!left)} aria-pressed={left}>Для левшей</button></div>
 <div className="ax-notes">{current.shape.map((f,i)=>f===null?null:<button type="button" key={i} onClick={()=>{const midi=[40,45,50,55,59,64][i]+f;hear([{start:0,length:1,notes:[midi]}],1,note(midi))}}> {6-i} · {note([40,45,50,55,59,64][i]+f)}</button>)}</div>
 {hint&&<button type="button" className="text-cta" onClick={()=>{unfilter();choose(hint.key)}}>Вариант без баррэ · {hint.name} · {shapeText(hint.shape)} ↗</button>}
 </>:<><p role="status">С этим басом или ограничением нет формы. Можно сыграть те же звуки в другой позиции.</p><button className="btn mini ink" type="button" onClick={unfilter}>Показать все формы</button></>}
 </div>
 {current&&<div className="ax-card ax-active"><Card v={current} left={left}/></div>}
 </div>
 <section><h2 className="display subhead">Позиции · {visible.length}</h2>
 <p>Уровень зависит от растяжки, позиции и числа занятых пальцев. Если неудобно, попробуйте вариант с меньшим числом струн. Во всех схемах присутствуют все звуки формулы.</p>
 <div className="ax-list">{visible.slice(0,count).map(v=><button className="ax-card" type="button" key={v.key} aria-pressed={v===current} onClick={()=>{choose(v.key);target(0);strike(v)}}><Card left={left} v={v}/></button>)}</div>
 <div className="actions">{visible.length>count&&<button type="button" className="btn mini line" onClick={()=>more(count+12)}>Ещё формы ↓</button>}{current&&<a className="text-cta" href={'/tools/chord-finder/?shape='+current.key}>Проверить состав ↗</a>}</div>
 </section>
 {current&&goal&&link&&<section>
 <h2 className="display subhead">Удобный переход</h2>
 <p>Поставьте первый аккорд. Следующие варианты упорядочены по перемещению пальцев и сложности формы.</p>
 <Choice value={[next,kind]} set={pair=>{stop();target(0);change(pair)}} label="Следующий аккорд"/>
 <div className="ax-turn"><div className="ax-card"><Card v={current} left={left}/></div><b>→</b><div className="ax-card"><Card v={goal} left={left}/></div>
 <div><h3>{current.name} → {goal.name}</h3>
 <p>{link.anchors.length?'Оставьте на месте '+link.anchors.map(s=>'палец '+current.grip.fingers[6-s]+' на струне '+s).join(', ')+'.':'Поставьте новый бас первым и проверьте оставшиеся звуки по одному.'} {link.open.length?(link.open.length===1?'Открытая струна':'Открытые струны')+' в обеих формах · '+link.open.join(', ')+'.':''}</p>
 <p>{link.lift.length?(link.lift.length===1?'Освободите струну ':'Освободите струны ')+link.lift.join(', ')+'. ':''}{link.press.length?(link.press.length===1?'Прижмите струну ':'Прижмите струны ')+link.press.join(', ')+'.':''}</p>
 <div className="pf-options"><label>Куда перейти<select value={index} onChange={e=>{stop();target(+e.target.value)}}>{choices.slice(0,24).map((g,i)=><option key={g.key} value={i}>{i+1}. {g.name} · {shapeText(g.shape)} · {difficulty[g.tier]}</option>)}</select></label></div></div></div>
 <div className="pf-options"><label>Темп · {bpm} уд/мин<input type="range" value={bpm} min={40} max={145} onChange={e=>{stop();speed(+e.target.value)}}/></label>
 <button type="button" className="btn mini ink" onClick={()=>playing==='Переход'?stop():cycle()}>{playing==='Переход'?'■ Остановить':'▶ Повторять пару'}</button>
 <button type="button" className="btn mini line" onClick={transfer}>Записать в редактор ↗</button>
 </div>
 <p>Два удара на каждый аккорд, на первом и третьем счёте. На четвёртом подготовьте пальцы. Через четыре чистых круга прибавьте 4 удара в минуту.</p>
 </section>}
 <p role="status">{error||playing}</p>
 </div></div>
}
