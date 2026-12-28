import {it,expect} from 'vitest'
import {works} from '../server/press'
import {comparison} from '../server/press/lab'

it('Для задания на 6/8 и 3/4 нужны две полные записи с разными акцентами',()=>{
 for(const [id,chapter,expected] of [['P07',3,true],['P26',16,false],['P52',6,true]] as const){
 const u=works.find(w=>w.id===id)!.units[chapter-1];
 const parts=comparison(u.audio,u.figure);
 if(!expected){expect(parts[0]).not.toHaveProperty('grouping');continue}
 expect(parts).toMatchObject([{grouping:{accents:[0,3],meter:'6/8'}},{grouping:{accents:[0,2,4],meter:'3/4'}}]);
 for(const row of [u.audio.slice(0,1),[u.audio[1],u.audio[1]],[u.audio[0],{...u.audio[1],events:u.audio[1].events.slice(1)}]])expect(comparison(row,u.figure)[0]).not.toHaveProperty('grouping');
 }
})
