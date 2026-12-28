import { draw, path, dot, label, type PlateMaker } from './plots';
import { accompaniment } from './ensemble';
import { drumSlots, kitRows } from '../../../../src/music/drums';
import type { Tone } from '../../../../src/academy/model';

export const strikes: PlateMaker = (_, a, b, bass, examples) => {
  const fx = examples?.[1].process;
  const grid =
    fx && (fx[0] === 'blastkit' || fx[0] === 'pulsekit' || fx[0] === 'kickkit')
      ? drumSlots(fx[0], fx[1], a.ticks * 2)
      : undefined;
  const d = draw('Шестнадцатые от единицы. Точки показывают начала звуков. ');
  const dx = 544 / (a.ticks * 2),
    x = (i: number) => Math.round(92 + dx * (i + 0.5));
  const base = (k: number) => (grid ? 43 + 32 * k : 47 + 43 * k);
  for (let i = 0; i < a.ticks * 2; i++) {
    if (i % 4 === 0) path(d, 'M' + Math.round(x(i) - dx / 2) + ' 26V152', 8, 6, 1.5);
    label(d, x(i), 20, String(i + 1), i % 4 ? 8 : 0);
    for (let j = 0; j < (grid ? 4 : 3); j++) dot(d, x(i), base(j), 2, 5, 5);
  }
  const row = (name: string, events: Tone[], k: number, c: number) => {
    let t = 0;
    const items: string[] = [];
    label(d, 43, base(k) + 6, name, c);
    events.forEach(([ns, len, v, type]) => {
      if (ns.length) {
        const heavy = (v ?? 1) > 1;
        const r = heavy ? 9 : 6;
        dot(d, x(t), base(k), r, c, type === 'muted' ? 0 : 7);
        if (heavy && type !== 'muted') dot(d, x(t), base(k), 3, c, 0);
        items.push(t + 1 + (heavy ? ' акцент' : '') + (type === 'muted' ? ' глушение' : ''));
      }
      t += 2 * len;
    });
    d.alt += name + ' — ' + items.join(', ') + '. ';
  };
  row('А', a.voices, 0, 1);
  if (grid) {
    kitRows.forEach((name, i) => {
      const title = ['Тарелка', 'Малый', 'Бочка'][i];
      label(d, 44, base(i + 1) + 6, title, [8, 2, 0][i]);
      const y = base(i + 1);
      for (const j of grid[name]) {
        if (i === 0) path(d, 'M' + (x(j) - 5) + ' ' + (y - 5) + 'l10 10m0 -10l-10 10', 8, 6, 2.5);
        if (i === 1) path(d, 'M' + (x(j) - 5) + ' ' + (y - 5) + 'h10v10h-10Z', 2, 4, 2);
        if (i === 2) dot(d, x(j), y, 6, 0, 0);
      }
      d.alt += title + ' — ' + grid[name].map((j) => j + 1).join(', ') + '. ';
    });
  } else {
    row('Б', b.voices, 1, 2);
    row('Опора', accompaniment(a, bass!).voices, 2, 8);
  }
  return d;
};
