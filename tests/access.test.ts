import { describe, it, expect } from 'vitest';
import { works } from '../server/press';
import { movie } from '../server/school/study-movie';
import { standard, type Figure } from '../src/academy/model';
import { emptyScore, part } from '../src/score/model';
import { chartText } from '../src/school/access/chart';
import {
  describeBar,
  describeFigure,
  describeReading,
  pitches,
  spokenNote,
  staffPlace,
} from '../src/school/access/notation';
import { safeView, standardView } from '../src/school/access/view';
const fig: Extract<Figure, { kind: 'bar' }> = {
  kind: 'bar',
  meter: '4/4',
  name: 'Тактовая проверка',
  tuning: standard,
  accents: [0, 4],
  beats: [
    [1, 2, 1],
    [1, 1, 1],
    [1, 0, 2],
    [0, 0, 1],
    [3, 2, 2],
    [6, 0, 1, 'h2'],
  ],
};
describe('Доступное чтение', () => {
  it('читает пять бемолей на линиях соответствующих натуральных нот и сохраняет звучащую высоту', () => {
    const flats = [
      [49, 'ре-бемоль', 'D♭'],
      [51, 'ми-бемоль', 'E♭'],
      [54, 'соль-бемоль', 'G♭'],
      [56, 'ля-бемоль', 'A♭'],
      [58, 'си-бемоль', 'B♭'],
    ] as const;
    const { lines } = describeReading({
      meter: '4/4',
      events: [
        ...flats.map(([midi]) => ({ midi, eighths: 1, flat: true, sign: '♭' as const })),
        { midi: 59, eighths: 1, flat: true },
        { midi: 49, eighths: 2 },
      ],
    });
    flats.forEach(([midi, name, letter], i) => {
      expect(lines[i]).toContain(name + ' первой октавы (' + letter + '4), ' + staffPlace(midi + 13));
      expect(lines[i]).toContain('Звучит ' + name + ' малой октавы (' + letter + '3).');
      expect(lines[i]).not.toContain('диез');
    });
    expect(lines[5]).toContain(pitches(59));
    expect(lines[6]).toContain('до-диез первой октавы (C♯4), 1-я добавочная снизу');
  });
  it('не применяет произвольные данные как тему и размер шрифта', () => {
    for (const v of [null, true, [], 42, { palette: 'inherit', size: 'huge', still: 1, words: 'false' }])
      expect(safeView(v)).toEqual(standardView);
    const saved = { palette: 'night', size: 'extra', words: true, still: false };
    expect(safeView(saved)).toEqual(saved);
  });
  it('описывает добавочные линии, знаки, октаву гитары, паузы и флажолеты', () => {
    expect(spokenNote(40)).toBe('ми большой октавы (E2)');
    expect(spokenNote(69)).toBe('ля первой октавы (A4)');
    expect(staffPlace(60)).toBe('1-я добавочная снизу');
    expect(staffPlace(64)).toBe('1-я линия снизу');
    expect(staffPlace(69)).toBe('между 2-й и 3-й линиями');
    expect(staffPlace(77)).toBe('5-я линия снизу');
    expect(staffPlace(81)).toBe('1-я добавочная сверху');
    const d = describeBar(fig);
    expect(d.lines[0]).toMatch(/Диез.+F♯5.+F♯4.+Акцент/);
    expect(d.lines[1]).toMatch(/Бекар.+F5.+F4/);
    expect(d.lines[3]).toMatch(/Пауза — восьмая/);
    expect(d.lines[4]).toMatch(/A4.+A3.+Струна 3, лад 2/);
    expect(d.lines.at(-1)).toMatch(/E4.+E3.+флажолет.+12/);
  });
  it('сохраняет смысл задания при отключении счёта, нотной строки или табулатуры', () => {
    for (const tag of [describeBar(fig, 'tab'), describeBar(fig, 'tab', true)])
      expect(tag.lines.join(' ')).not.toMatch(/струн|лад |палец|касанием/iu);
    expect(describeBar(fig, 'score').lines.join(' ')).not.toMatch(/F♯|стане|Звучит|диез|бекар/i);
    expect(describeBar(fig, 'count').lines.join(' ')).not.toMatch(/Счёт|Акцент/);
    expect(describeFigure(fig, true, 'duration')).toBeUndefined();
    expect(describeFigure(fig, false, '', true)).toBeUndefined();
  });
  it('разборы охватывают все события во всех книгах и двухтактовых уроках', () => {
    let count = 0,
      events = 0,
      studies = 0;
    const check = (f: Figure) => {
      const d = describeFigure(f);
      if (f.kind === 'bar') {
        if (d?.lines.length !== f.beats.length) throw Error(f.name);
        count++;
        events += f.beats.length;
      }
      if (d && /NaN|undefined|(?:^|\s)null(?:\s|$)/u.test(d.lines.join(' '))) throw Error(f.name);
    };
    for (const w of works)
      for (const unit of w.units)
        for (const page of [unit, ...unit.sheets]) {
          check(page.figure);
          if ('second' in page && page.second) check(page.second);
        }
    for (let n = 101; n <= 500; n++) {
      for (const b of movie(n).bars) {
        const d = describeBar(b.score);
        expect(d.lines.length).toBe(b.cells.length);
        expect(d.lines.join(' ')).not.toMatch(/NaN|undefined/);
        studies += d.lines.length;
      }
    }
    expect(count).toBeGreaterThanOrEqual(2706);
    expect(events).toBeGreaterThanOrEqual(15174);
    expect(studies).toBeGreaterThanOrEqual(2400);
  });
  it('показывает только выбранную партию, сохраняет паузы и различает глухой удар и аккорд', () => {
    const score = emptyScore('Этюд');
    score.tracks = [part('Первая'), part('Вторая')];
    score.tracks[0].bars[0] = [
      {
        at: 2,
        len: 2,
        fingers: [
          [1, 0],
          [2, 1],
        ],
        fx: 'normal',
      },
      { at: 4, len: 4, fingers: [[3, 2]], fx: 'dead' },
    ];
    const d = chartText(score, 0, 0);
    expect(d.lines).toHaveLength(4);
    expect(d.lines[0]).toMatch(/паузы.+восьмая/);
    expect(d.lines[1]).toMatch(/вместе.+E5.+C5/);
    expect(d.lines[2]).toMatch(/Глухой удар/);
    expect(d.lines[2]).not.toContain('Звучит');
    expect(d.lines[3]).toMatch(/паузы.+половинная/);
    expect(d.lines.join(' ')).not.toContain('Вторая');
  });
});
