import {useEffect,useState} from 'react';
import {handPhotos,handVideos} from '../school/hand-photos';
import {HandView} from '../school/HandView';
import {type Instrument,readLocal,storeLocal} from '../school/local';
import {sequencePlayer} from '../music/sequence';
import {monthStudy} from './monthMusic';
import {preparation as start} from './preparation';
import './first.css';

const specific={
classical:'Уточните, подходит ли ширина грифа. Сверьте с паспортом нейлоновые струны и крепление на подставке. Спросите, какая опора для ноги или гитары удобна для пробы.',
acoustic:'Проверьте глубину корпуса и расстояние до первых ладов. Попросите показать крепление струн и поиграйте на двух корпусах разного размера.',
electric:'Возьмите для проверки инструментальный кабель и чистый канал комбоусилителя. С малого уровня проверьте каждое положение переключателя, громкость и тембр. Для дома продумайте тихий способ слушать себя.'
};
const key='dm.unbox.v1';
export function BeforePlaying({instrument}:{instrument:Instrument}){
const [index,pick]=useState(0),[done,mark]=useState<number[]>([]);
useEffect(()=>{const saved=readLocal<number[]>(key,[]);if(Array.isArray(saved))mark(start.flatMap((_,i)=>saved.includes(i)?[i]:[]))},[]);
const [title,desc,lesson,link,img,alt]=start[index];
return <details className="first-unpack"><summary>До первого занятия · от выбора до настройки <span>{done.length}/6</span></summary>
<div role="group" aria-label="Подготовка к первому занятию">{start.map(([t],i)=><button key={t} type="button" aria-pressed={index===i} onClick={()=>pick(i)}>{done.includes(i)?'✓ ':i+1+'. '}{t}</button>)}</div>
<figure><img src={'/assets/'+img} loading="lazy" width="720" height="480" alt={alt}/><figcaption><h3>{title}</h3><p>{desc}</p>
{!index&&<p>{specific[instrument]}</p>}
{index===1&&<a href="https://www.martinguitar.com/on/demandware.static/-/Library-Sites-MartinSharedLibrary/default/pdf/2022-care-and-feeding-guide.pdf#page=3" target="_blank" rel="noreferrer">Памятка Martin · PDF, англ. ↗</a>}
<a href={'/lessons/'+lesson+'/'}>{link} ↗</a>
{index===5&&<a href="/school/tuner/">Открыть тюнер ↗</a>}</figcaption></figure>
<div className="actions"><button type="button" className="btn ink mini" onClick={()=>{const next=done.includes(index)?done.filter(i=>i!==index):[...done,index];storeLocal(key,next);mark(next);if(next.includes(index)&&index<5)pick(index+1)}}>{done.includes(index)?'Снять отметку':index===5?'Готово':'Готово · дальше →'}</button>
{done.length===6&&<span>Можно начинать занятие.</span>}</div></details>
}
export function DaySounds({day,instrument}:{day:number;instrument:Instrument}){
const [tempo,speed]=useState(60),[position,show]=useState(-1),[loop,cycle]=useState(false),[error,warn]=useState(false);
const [player]=useState(sequencePlayer);
const data=monthStudy(day,tempo);
function stop(){player.stop();show(-1)}
useEffect(()=>{window.addEventListener('pagehide',stop);return()=>{window.removeEventListener('pagehide',stop);player.release()}},[player]);
async function play(){
 if(position>=0)return stop();
 warn(false);show(0);
 try{await player.play(data.events,data.seconds,s=>show(Math.floor(s/data.beat)),()=>show(-1),loop)}
 catch{stop();warn(true)}
}
const photos=day===8?[1,2]:day>=18&&day<22?[6,7,4]:day>=10&&day<=14?[4,5]:day===1||day===4||day===7?[instrument==='electric'?2:0,1,3]:day>21?[3,4]:[4,3];
const video=day===8?0:(day>=10&&day<=14||day>=18&&day<=21)?1:2;
const photoDays=[1,2,3,4,7,8,9,10,11,12,13,14,18,19,20,21,24,25,26,27,28,29,30];
return <>
{photoDays.includes(day)&&<HandView key={instrument} set={{photos:photos.map(n=>handPhotos[n]),videos:[handVideos[video]]}}/>}
<section className="first-listen" aria-label="Звуковой пример">
<p className="label">Сыграйте со мной · 4/4</p>
<h3>{data.name}</h3><p>{data.listen}</p>
<div className="first-sound-grid" data-score>
{Array.from({length:data.cells.length/4},(_,j)=><div key={j} role="group" aria-label={'Такт '+(j+1)}>{data.cells.slice(j*4,j*4+4).map((c,i)=><span key={i} aria-current={j*4+i===position?'step':undefined} aria-label={'Доля '+(i+1)+', '+c.alt}><small>{i+1}</small>{c.text}</span>)}</div>)}
</div>
{data.cells.some(c=>c.text.includes('/'))&&<small>Запись 5/0 означает пятую открытую струну. Первая цифра — струна, после черты — лад. Одна клетка занимает одну долю.</small>}
<div className="actions"><button type="button" className="btn mini" onClick={play}>{position>=0?'■ Остановить':'▶ Слушать пример'}</button>
<label>Темп <select aria-label="Темп примера" value={tempo} onChange={e=>{stop();speed(+e.target.value)}}>{[40,50,60,72,84,96].map(v=><option key={v} value={v}>{v} уд/мин</option>)}</select></label>
<label><input type="checkbox" checked={loop} onChange={e=>{stop();cycle(e.target.checked)}}/> По кругу</label></div>
{error&&<p role="alert">Браузер не смог включить звук. Проверьте разрешения на воспроизведение и попробуйте снова.</p>}</section>
</>
}
