import {useState} from 'react'
import type {Chart} from '../score/model'
import {sendScore} from '../score/transfer'
import type {StudyProject} from './notebook-model'
export function ChapterChart({project,stop}:{project:StudyProject;stop:()=>void}){
 const {score,cycle}=project;
 const [error,alert]=useState(false);
 if(!score)return null;
 function edit(c:Chart){
 stop();alert(!sendScore(c))
 }
 const duet=score.tracks.length>1;
 return <div className="ac-score-link" aria-label="Партитура">
 <strong>{duet?'Мотив, ответ и опора':'Табулатура главы'}</strong>
 <p>Меняйте темп, повторяйте такты и сохраняйте свой вариант.{duet?' Каждую партию можно включить отдельно.':''} В редактор перейдут ноты и ритм без студийной обработки.</p>
 <button type="button" className="btn mini ink" onClick={()=>edit(score)}>Открыть в редакторе ↗</button>
 {cycle&&<button type="button" className="ac-text" onClick={()=>edit(cycle)}>Вся пьеса «{cycle.title}» · {cycle.tracks[0].bars.length} {cycle.tracks[0].bars.length===4?'такта':'тактов'} ↗</button>}
 {error&&<p role="alert">Не удалось перенести ноты. Проверьте, доступно ли хранилище в этой вкладке.</p>}
 </div>
}
