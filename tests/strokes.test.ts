import {it,expect} from 'vitest'
import {importAlpha,guitarPro} from '../src/score/alpha'
import {sampleScore,safeScore} from '../src/score/model'
import {annotated} from '../src/academy/strokes'
import {score,notation} from '../server/press/series/studio/score'
import {xml} from '../src/score/interchange'
it('Штрих или палец на каждую атаку. На паузах нет случайных знаков',()=>{
 const f=notation('А',score('50 - 40 - 30 20 10 20/duduma','81'));
 expect(f).toHaveProperty('strokes',['d',null,'u',null,'d','u','m','a']);
 expect(()=>annotated('uu',[true])).toThrow();
 expect(()=>annotated('d_',[true,true])).toThrow();
})
it('Возврат GP7 сохраняет пальцы, направления, акцент и тихую ноту',()=>{
 const s=sampleScore(),t=s.tracks[0].bars[0],actions=annotated('dupimac',t.map(()=>true));
 t.forEach((x,i)=>{x.stroke=actions[i]!;if(i===1)x.fx='soft'});
 expect(safeScore(s)).toBe(true);
 const b=importAlpha(guitarPro(s)).score;
 expect(b.tracks[0].bars[0]).toEqual(t);
 const doc=new TextDecoder().decode(xml(s));
 for(const x of ['<up-bow/>','<down-bow/>','<pluck>m</pluck>','<dynamics><p/></dynamics>'])expect(doc).toContain(x);
 expect(safeScore(JSON.parse(JSON.stringify(s).replace('"stroke":"d"','"stroke":"abc"')))).toBe(false)
})
