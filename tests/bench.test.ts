import { expect, it } from 'vitest';
import {
  contact,
  evaluate,
  examples,
  fretPosition,
  height,
  measure,
  parse,
  share,
  start,
} from '../src/school/bench/model';
import { renderComparison } from '../src/music/string-physics';
it('профиль даёт заданный прогиб относительно линии опор и точную высоту над 12-м ладом', () => {
  for (const relief of [-0.12, 0, 0.1, 0.4, 0.65])
    for (const action of [0.5, 1, 2, 4]) {
      const cfg = { ...start, action, relief };
      const at = (n: number) => height(cfg, fretPosition(n));
      const line =
        at(1) + ((at(17) - at(1)) * (fretPosition(8) - fretPosition(1))) / (fretPosition(17) - fretPosition(1));
      expect(at(8) - line).toBeCloseTo(relief, 8);
      expect(at(12)).toBeCloseTo(action, 8);
    }
});
it('каждый опыт изменяет именно заявленную величину', () => {
  const [[std, drop], [short, long], [bow, back], [low, high], [intonation, misaligned]] = examples.map(
    ({ bench }) => [measure(bench, 'A'), measure(bench, 'B')],
  );
  expect(drop.hz / std.hz).toBeCloseTo(2 ** (-2 / 12), 8);
  expect(drop.tension / std.tension).toBeCloseTo(2 ** (-4 / 12), 8);
  expect(short.hz).toBe(long.hz);
  expect(short.tension).toBeLessThan(long.tension);
  expect(bow.buzz).toBe(0);
  expect(back.buzz).toBeGreaterThan(0.1);
  expect(low.cents).toBeLessThan(high.cents);
  expect(high.cents).toBeGreaterThan(12);
  expect(Math.abs(intonation.cents)).toBeLessThan(1);
  expect(misaligned.cents).toBeGreaterThan(8);
  expect(intonation.hz).toBe(misaligned.hz);
  const pair = renderComparison(bow.voice, back.voice, 24000);
  const a = pair.a.slice(),
    b = pair.b.slice();
  contact(pair.a, bow, 24000);
  contact(pair.b, back, 24000);
  expect(a.every((x, i) => x === pair.a[i])).toBe(true);
  expect(b.some((x, i) => x !== pair.b[i])).toBe(true);
  expect(pair.b.every((v) => Math.abs(v) < 1)).toBe(true);
});
it('наборы крайних положений сохраняют конечные частоты, зазоры и доступную опору после выбранного лада', () => {
  let visited = 0,
    touches = 0;
  for (const set of [0, 1, 2])
    for (const tuning of [0, 3, 4, 6])
      for (const scale of [570, 720])
        for (const action of [0.5, 4])
          for (const relief of [-0.12, 0.65])
            for (const saddle of [-4, 8])
              for (const attack of [0.2, 2])
                for (let string = 1; string <= 6; string++)
                  for (let fret = 0; fret <= 21; fret++) {
                    const x = evaluate({ set, tuning, scale, relief, action, saddle }, string, fret, attack);
                    if (
                      ![x.hz, x.tension, x.sound, x.length, x.closest.spare, x.buzz, x.cents].every(
                        Number.isFinite,
                      ) ||
                      x.sound <= 0 ||
                      x.length <= 0 ||
                      x.closest.f <= fret ||
                      x.buzz < 0 ||
                      x.buzz > 1 ||
                      x.pulled < x.tension
                    )
                      throw Error(JSON.stringify(x));
                    if (x.blocking) touches++;
                    visited++;
                  }
  expect(visited).toBe(50688);
  expect(touches).toBeGreaterThan(0);
});
it('ссылка сохраняет обе настройки и отбрасывает некорректные поля', () => {
  for (const { bench } of examples) expect(parse(share(bench))).toEqual(bench);
  const text = share(examples[4].bench);
  for (const s of [
    '',
    '1,2',
    text + ',0',
    text.replace(/[^,]+$/, '20'),
    text.replace(/^[^,]+/, 'Infinity'),
    text.replace(/^[^,]+/, '594.83'),
  ])
    expect(parse(s)).toBeUndefined();
});
