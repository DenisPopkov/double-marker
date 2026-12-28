import {describe,it,expect} from 'vitest';
import {assessPhrase,chordSpectrum} from '../src/performance/assess';
import {phrases,practiceExample,segment} from '../src/performance/phrases';
import {pitch} from '../src/academy/model';
import {phraseBuffer} from '../src/music/sequence';
describe('Проверка моего дубля',()=>{
it('во всех фразах аппликатура совпадает с музыкой и нет лишних атак на хвосте аккорда',()=>{
 for(const p of phrases){
 expect(p.beats%4,p.key).toBe(0);
 for(const a of p.aims){expect(a.frets.map(([s,f])=>pitch(s,f))).toEqual(a.notes);expect(a.at+a.beats).toBeLessThanOrEqual(p.beats)}
 const audio=practiceExample(p,p.tempo),result=assessPhrase(audio,p,p.tempo);
 expect(result.extra,p.key).toEqual([]);expect(result.score,p.key).toBe(100);
 }
},20000);
it('пропуск, лишний щипок, сдвиг и полутон не сливаются в одно замечание',()=>{
 const p=phrases[0],d=practiceExample(p,60,true),r=assessPhrase(d,p,60,0);
 expect(r.missed).toBe(1);expect(r.extra).toHaveLength(1);expect(r.rows[1].offset).toBeGreaterThan(142);
 expect(r.rows[1].pitch).toBeGreaterThan(92);
 expect(r.focus).toBe(1);expect(r.next).toBeLessThan(60);
 expect(segment(p,r.from,r.to).aims.length).toBeLessThan(p.aims.length);
});
it('сдвиг в файле не портит все атаки, но при записи учитывается',()=>{
 const p=phrases[0],s=practiceExample(p,60),pcm=new Float32Array(s.pcm.length+3600);
 pcm.set(s.pcm,3600);const data={rate:s.rate,pcm};
 expect(assessPhrase(data,p,60).score).toBe(100);expect(assessPhrase(data,p,60,0).drift).toBeGreaterThan(130);
 expect(assessPhrase(data,p,60,.15).score).toBe(100);
});
it('не приписывает полному Em молчащую терцию',()=>{
 const f=phraseBuffer([{notes:[40,47,52,59,64],start:0,length:1}],1);
 const em=chordSpectrum(f.subarray(1100,6600),24000,[40,47,52,55,59,64]);
 expect(em.weak).toContain(7);expect(em.quality).toBe('check');
 const silence=assessPhrase({rate:24000,pcm:new Float32Array(38000)},phrases[0],60);
 expect(silence.score).toBe(0);expect(silence.warning).toContain('Очень тихо');
});
})
import {padJudge,scoreSeries} from '../src/performance/game';
it('проверяет физическую струну, точность по выбранному уровню и повторные нажатия',()=>{
 const p=phrases[0];
 expect(padJudge(p,120,.15,1,0,[])).toBe(0);
 expect(padJudge(p,120,.15,1,2,[])).toBe(-1);
 expect(padJudge(p,120,.15,2,0,[])).toBe(-1);
 expect(padJudge(p,120,.15,1,0,[0])).toBe(-1);
 expect(scoreSeries([true,true,false,true],1)).toEqual({hits:3,best:2,streak:1,score:60,points:285});
 expect(scoreSeries(Array(7).fill(true)).points).toBe(910);
});
