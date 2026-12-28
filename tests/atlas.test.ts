import {it,expect} from 'vitest';
import {atlas,matches,bridge,roots,comfortable,countAtlas} from '../src/score/grips';
import {chordTypes} from '../src/music/chords';
import {formula} from '../src/music/theory';
it('в атласе только полные формы с доступной аппликатурой и без пересечения голосов',()=>{
 const details=countAtlas();expect(details.total).toBeGreaterThan(20000);expect(details.min).toBeGreaterThan(0);expect(details.classes).toBe(chordTypes.length*12);
 for(const root of roots)for(const t of chordTypes){
 const set=atlas(root,t.id),pcs=formula(root,t.degrees).map(n=>n.pc).sort().join();
 const wrong=set.filter(f=>[...new Set(f.midi.map(m=>m%12))].sort().join()!==pcs||
 f.midi[0]%12!==f.bass.pc||f.midi.some((x,i)=>i>0&&x<=f.midi[i-1])||
 f.grip.fingers.some((x,i)=>!!x!==!!f.shape[i]||!!x&&x>4));
 expect(wrong,root+t.suffix).toEqual([]);
 expect(new Set(set.map(f=>f.key)).size).toBe(set.length)
 }
});
it('по нотам предлагает неоднозначные варианты и находит общие пальцы',()=>{
 const names=matches([0,4,7,9,9]).map(t=>t.name);
 expect(names).toEqual(expect.arrayContaining(['C6','Am7']));
 const a=atlas('C','major')[0],b=comfortable(a,atlas('A','minor'))[0];
 expect(bridge(a,b).anchors).toEqual([4,2]);expect(b.name).toBe('Am');
 expect(atlas('F','major').some(v=>v.tier===0&&!v.grip.barre)).toBe(true);
});
