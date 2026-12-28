import {it,expect} from 'vitest';
import {makeTrial,topics,voice,verdict,sheet,choiceAt,type Topic} from '../src/performance/hearing';
import {safeScore} from '../src/score/model';
import {readFileSync} from 'node:fs';
const banks=['nylon','electric','direct'].map(bank=>{
 const bytes=readFileSync('server/press/instruments/'+bank+'/55.pcm');
 return Float32Array.from({length:bytes.length/2},(_,i)=>bytes.readInt16LE(i*2)/32768)
});
it('8 режимов слуха, 3 уровня · ответы и звуковые образцы работают на одной сетке',()=>{
 for(const topic of Object.keys(topics) as Topic[])for(let level=0;level<=2;level++){
 const q=makeTrial(topic,level,9922842);
 expect(q.answer.length).toBeGreaterThan(0);
 expect(q.answer.every(a=>!!q.names[a])).toBe(true);
 expect(verdict(q,q.answer).score).toBe(100);
 expect(verdict(q,[]).score).toBe(0);
 expect(safeScore(sheet(q,80))).toBe(true);
 const signal=voice(q,q.answer,24000,80,banks);
 let energy=0,peak=0;for(const x of signal){energy+=x*x;peak=Math.max(peak,Math.abs(x))}
 expect(peak).toBeLessThanOrEqual(1);expect(energy).toBeGreaterThan(1);
 }
});
it('для подбора важна нота и октава, гитарист может предложить другую струну',()=>{
 const q=makeTrial('find',1,5827);expect(choiceAt(q,1,0)).toBe(choiceAt(q,2,5));expect(choiceAt(q,4,2)).not.toBe(choiceAt(q,1,0));
 const rhythm=makeTrial('pulse',2,7782);expect(verdict(rhythm,rhythm.answer.slice(1)).misses).toEqual([1]);
});
