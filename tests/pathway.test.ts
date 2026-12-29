import {describe,it,expect} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Plate} from '../src/academy/Figure';
import {accidentals} from '../src/academy/notation';
import {type Beat,standard} from '../src/academy/model';
import {levels,branches,skills} from '../src/pathway/course';
import {checks} from '../src/pathway/checks';
import {suggest,locationSkill,mark,initialMap,missing,mapState,mapKey} from '../src/pathway/state';
import {monthStudy} from '../src/pathway/monthMusic';
import {returnLink} from '../src/pathway/resume';
import {validItem} from '../src/school/sync-schema';
import {phraseBuffer} from '../src/music/sequence';
describe('Путь через школу',()=>{
 it('49 навыков ведут только назад и имеют проверку',()=>{
 expect(levels).toHaveLength(7);expect(branches).toHaveLength(7);expect(skills).toHaveLength(49);
 expect(new Set(skills.map(x=>x.name)).size).toBe(49);
 const progress=skills.reduce((s,u)=>{
 expect(u.needs.every(i=>i>=0&&i<u.id&&!!skills[i])).toBe(true);
 expect(suggest(s)).toBe(u.id);
 expect(missing(s,u.id)).toEqual([]);
 return mark(s,u.id);
 },initialMap);
 expect(suggest(progress)).toBe(-1);
 expect(validItem(mapKey,progress)).toBe(true);expect(validItem(mapKey,{...progress,active:49})).toBe(false);
 expect(mapState(progress)).toEqual(progress);
 expect(checks).toHaveLength(levels.length);
 for(const [,,criteria,quiz] of checks){expect(criteria).toHaveLength(3);expect(quiz).toHaveLength(3);for(const [,options,index]of quiz){expect(new Set(options).size).toBe(3);expect(options[index]).toBeTruthy()}}
 });
 it('Проверяет адрес перехода и сохраняет конкретную цель',()=>{
 expect(locationSkill(new URLSearchParams('branch=3&level=6'),0)).toBe(45);
 expect(locationSkill(new URLSearchParams('branch=40&level=-8'),12)).toBe(12);
 expect(returnLink('/academy/?level=3&branch=1&token=secret')).toBe('/academy/?level=3&branch=1');
 expect(returnLink('/read/polifoniya/?chapter=18#video-practice')).toBe('/read/polifoniya/?chapter=18&film=1#video-practice');
 expect(returnLink('/read/intervaly/?chapter=1&listen=1#audiobook')).toBe('/read/intervaly/?chapter=1&listen=1#audiobook');
 expect(returnLink('/read/intervaly/?view=print&paper=42&token=secret')).toBe('/read/intervaly/?view=print&paper=42');
 expect(returnLink('/read/intervaly/?paper=42&film=secret')).toBe('/read/intervaly/');
 expect(returnLink('/read/intervaly/?view=print&paper=-1')).toBe('/read/intervaly/?view=print');
 expect(returnLink('/lessons/sound-01/?view=print&listen=1&film=1')).toBe('/lessons/sound-01/');
 for(const x of ['//x.y/','/read//x/','https://x.y/lesson','/school/offline/','javascript:alert(1)','/lessons/../../example/'])expect(returnLink(x)).toBeNull();
 });
 it('30 занятий состоят из полных тактов, слышны в пределах буфера',()=>{
 for(let day=1;day<=30;day++){const m=monthStudy(day,72);expect(m.cells.length%4).toBe(0);expect(m.events.length).toBeGreaterThan(1);
 for(const e of m.events){expect(e.start+e.length).toBeLessThanOrEqual(m.seconds+1e-6);expect(e.notes.every(n=>n>=40&&n<=78)).toBe(true)}
 }
 const demo=monthStudy(30,60);expect(demo.cells).toHaveLength(36);
 expect(demo.cells.filter((_,i)=>i>=4&&i%4===0).map(c=>c.event.notes[0])).toEqual([40,45,45,40,40,45,45,45]);
 expect(phraseBuffer([{notes:[57],start:0,length:4}],4,8000).slice(-2000).some(x=>Math.abs(x)>.001)).toBe(true);
 });
 it('возвращает бекар только для нужной октавы и отличает паузы',()=>{
 const beats:Beat[]=[[2,3,1],[2,4,1],[1,0,1],[2,4,1],[2,3,.5,'x'],[0,0,.5],[4,0,1],[2,3,.5],[0,0,1.5]];
 expect(accidentals(beats,standard)).toEqual(['','♯','','','','','','♮','']);
 const html=renderToStaticMarkup(createElement(Plate,{fig:{kind:'bar',name:'Диез и бекар',beats,tuning:standard,accents:[0],meter:'4/4'}}));
 expect(html.match(/data-accidental=/g)).toHaveLength(2);
 expect(html).toContain('data-accidental="♮"');expect(html).toContain('data-rest="0.5"');expect(html).toContain('data-flag="2"');
 });
})
import {workById} from '../server/press';
import {clickPattern} from '../server/press/metre';
it('Клик следует за размером листа и переключается при сравнении 3/4 и 6/8',()=>{
const u=workById('p42')!.units[7],v=workById('p24')!.units[11],w=workById('p39')!.units[7];
expect(clickPattern(u,u.audio[0])).toBe(3);
expect(clickPattern(u,u.sheets[2].audio[0])).toBe(3);
expect(clickPattern(v,v.sheets[2].audio[0])).toEqual([0,3,6,8,10]);
expect(clickPattern(v,v.sheets[3].audio[0])).toEqual([0,2,4,6,9]);
expect(clickPattern(w,w.audio[0])).toBe(2);
});
