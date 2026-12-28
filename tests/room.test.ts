import { describe, expect, it } from 'vitest';
import { chain, factory, initialRig, add, effects, effectList, preamp } from '../src/music/rig';
import { cabling, dials, turn, relocate, patch, orderOf, togglePedal } from '../src/music/room';
import { writePreset, readPreset } from '../src/music/rig-presets';
import { audioTiming, curveForMonitor } from '../src/music/live-rig';
describe('Комната с эффектами', () => {
  it('кабели дают один путь от гитары до оконечника', () => {
    const r = factory[1].rig;
    expect(cabling(initialRig())).toEqual([{ left: 'guitar', right: 0, loop: false }]);
    expect(cabling(r)).toEqual([
      { left: 'guitar', right: 0, loop: false },
      { left: 0, right: 1, loop: false },
      { left: 1, right: 2, loop: true },
      { left: 2, right: 'return', loop: true },
    ]);
    expect(cabling(r, [2, 1])).toEqual([
      { left: 'guitar', right: 2, loop: false },
      { left: 2, right: 1, loop: false },
    ]);
    const reverse = patch(r, [2, 1, 0]);
    expect(chain(reverse)).toEqual([...chain(r)].reverse());
    expect(chain(r)[1]).toBe(preamp);
    expect(chain(relocate(r, 0, 2))).toEqual([preamp, r.pedals[1], r.pedals[0]]);
    for (const bad of [[1, 1, 0], [0, 1], [3, 2, 1], [0.5, 1, 2], []]) expect(patch(r, bad)).toBe(r);
  });
  it('сохраняет диапазон каждого регулятора и различает две одинаковые модели', () => {
    for (const effect of effectList) {
      const r = add(add(initialRig(), effect, 'input'), effect, 'loop');
      const t = togglePedal(r, 0);
      expect(t.pedals[0].on).toBe(false);
      expect(t.pedals[1].on).toBe(true);
      expect(patch(t, [2, 1, 0]).pedals[1].on).toBe(false);
      for (const slot of orderOf(r)) {
        const params = dials(r, slot);
        expect(params.length).toBe(slot === 1 ? 6 : effects[effect].knobs.length);
        params.forEach((k, j) => {
          for (const [v, output] of [
            [-1e8, k.min],
            [1e8, k.max],
            [NaN, k.value],
          ]) {
            const edited = turn(r, slot, j, v);
            expect(dials(edited, slot)[j].value).toBe(output);
            expect(readPreset(writePreset({ name: 'Опыт', rig: edited }))?.rig).toEqual(edited);
          }
        });
      }
    }
  });
  it('оставляет слабый сигнал без изменений и не придумывает задержку', () => {
    const limit = curveForMonitor();
    expect(limit[2048]).toBe(0);
    expect(limit[1024]).toBe(-0.5);
    expect(limit[3072]).toBe(0.5);
    expect(Math.max(...limit)).toBeLessThan(1);
    expect(Math.min(...limit)).toBeGreaterThan(-1);
    expect(audioTiming(0.002666)).toBe(2.7);
    for (const bad of [NaN, undefined, -1]) expect(audioTiming(bad)).toBeUndefined();
  });
});
