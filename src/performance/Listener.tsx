import {incomingBar} from '../score/transfer';
import {toPhrase} from '../score/model';
import {useEffect,useState} from 'react';
import {phrases,segment,type Phrase} from './phrases';
import {useTake} from './take';
import {PaperTab,TakeButtons,Feedback} from './display';
import {readLocal,storeLocal} from '../school/local';
import './perform.css';
export const levels=['Первые ноты','Уверенная игра','Сложные переходы'];
export function fromLocation(){
 const params=new URLSearchParams(location.search);
 const custom=params.get('exercise')==='mine'&&location.pathname.includes('/listener/')?incomingBar():undefined;
 const data=custom?{...toPhrase(custom,0,0),key:'mine',guide:'Ваш такт · стандартная проверка сравнивает исходные высоты и атаки. Слайды, бенды и вибрато сверяйте на слух. Темп анализа ограничен диапазоном 42–150.'}:phrases.find(p=>p.key===params.get('exercise'))??phrases[0];
 const tempo=Number(params.get('tempo'));return {data,tempo:Number.isInteger(tempo)&&tempo>=42&&tempo<=150?tempo:data.tempo}
}
export function clockDelay(){const v=readLocal<number>('dm.monitor.v1',0);return Number.isInteger(v)&&v>=-200&&v<=500?v:0}
export function Calibration({busy,value,change}:{busy:boolean;value:number;change:(n:number)=>void}){
return <details className="pf-delay"><summary>Задержка микрофона · {value} мс</summary>
<label>Поправка входа<input type="range" disabled={busy} min={-200} max={500} step={5} value={value} onChange={e=>{const n=+e.target.value;change(n);storeLocal('dm.monitor.v1',n)}}/><output>{value} мс</output></label>
<p>Если в наушниках все ноты приходят с одной и той же задержкой, укажите измеренный сдвиг. Например, при систематическом опоздании на 70 мс поставьте +70. Это влияет только на следующие записи с микрофона.</p></details>
}
export function Listener(){
const [source,sourceChange]=useState(phrases[0]),[phrase,select]=useState(phrases[0]),[bpm,speed]=useState(60),[delay,time]=useState(0),[generation,refresh]=useState(0);
const audio=useTake(phrase,bpm,delay,95,false,()=>refresh(v=>v+1));
useEffect(()=>{const {data,tempo}=fromLocation();sourceChange(data);select(data);speed(tempo);time(clockDelay())},[]);
function choose(data:Phrase,b=data.tempo){
audio.reset();sourceChange(data);select(data);speed(b);
history.replaceState(null,'','?exercise='+data.key+'&tempo='+b);
}
function adjust(next:number,range?:[number,number]){
next=Math.max(42,next);audio.reset();speed(next);if(range)select(segment(phrase,...range));history.replaceState(null,'','?exercise='+source.key+'&tempo='+next);
document.querySelector('.pf-desk')?.scrollIntoView({block:'start'});
}
return <div className="performance">
<header className="pf-head dark grain"><div className="wrap">
<p className="eyebrow">Слух и ритм · Свой дубль</p>
<h1 className="display">Разбор <em>игры</em></h1><p className="lead">Сыграйте короткую фразу. Узнайте, где изменилась высота или сбился ритм. Разучите трудное место по частям.</p></div></header>
<div className="wrap pf-layout">
<div className="pf-desk">
<div className="pf-options"><label>Упражнение<select disabled={audio.busy} value={source.key} onChange={e=>choose(phrases.find(x=>x.key===e.target.value)??source)}>{source.key==='mine'&&<option value="mine">{source.title}</option>}{levels.map((name,i)=><optgroup key={name} label={name}>{phrases.filter(x=>x.tier===i).map(x=><option value={x.key} key={x.key}>{x.title}</option>)}</optgroup>)}</select></label>
<label>Темп · {bpm} уд/мин<input type="range" aria-label="Темп" disabled={audio.busy} min={42} max={150} value={bpm} onChange={e=>{audio.reset();speed(+e.target.value);history.replaceState(null,'','?exercise='+source.key+'&tempo='+e.target.value)}}/></label></div>
<p>{source.guide}</p>
{source!==phrase&&<button type="button" className="btn mini line" onClick={()=>choose(source,bpm)} disabled={audio.busy}>← Вернуть всю фразу</button>}
<PaperTab p={phrase} position={audio.position}/>
<output className="pf-monitor">{audio.feedback||'Тонкая струна сверху · цифры на линиях обозначают лады'}</output>
<TakeButtons ctrl={audio}/>
<div className="pf-demo"><b>Проверить без гитары</b><div className="actions"><button type="button" className="btn mini line" disabled={audio.busy} onClick={()=>audio.demo(false)}>Точное исполнение</button><button type="button" className="btn mini line" disabled={audio.busy} onClick={()=>audio.demo(true)}>Пример с ошибками</button></div></div>
</div>
<aside>
<h2 className="subhead">Как сыграть</h2>
<ol><li>Настройте гитару, выберите чистый звук. Для клика используйте проводные наушники.</li><li>Послушайте пример. При записи вступайте через четыре щелчка. В конце микрофон выключится сам.</li><li>Или откройте запись без метронома и фоновой музыки до 30 секунд и 8 МБ. Укажите тот же темп.</li></ol>
<Calibration busy={audio.busy} value={delay} change={time}/>
<details><summary>О точности и приватности</summary><p>Узнаются отдельные ноты и состав указанных созвучий. Струну и палец по звуку определить нельзя. Громкое сопровождение, перегруз и шум могут повлиять на оценку.</p><p>Ритм и высота дают по половине баллов. Лишние атаки снижают результат. Допуск по высоте одиночной ноты — 36 центов, по ритму — до 95 мс. Длительность выдержанной ноты сравните с образцом на слух.</p><p>По кнопке «В журнал» сохраняется числовой результат. Чтобы оставить сам звук после закрытия вкладки, нажмите «Сохранить звук на устройстве». Запись останется в этом браузере.</p></details>
{source.key==='mine'?<a href="/school/score/">К редактору ↗</a>:<a href={'/school/race/?exercise='+source.key+'&tempo='+bpm}>Сыграть с группой ↗</a>}<a href="/school/tuner/">Открыть тюнер ↗</a><a href="/school/practice/">Репетировать по книге ↗</a>
</aside></div>
<div className="wrap pf-results">{audio.out&&<Feedback key={generation} out={audio.out} ctrl={audio} adjust={adjust}/>}</div>
</div>
}
