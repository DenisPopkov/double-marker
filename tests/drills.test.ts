import { describe, expect, it } from 'vitest';
import {
  card,
  countLabel,
  deck,
  describe as answerText,
  feedback,
  levels,
  notation,
  pitches,
  same,
  signature,
  tests,
  ticket,
} from '../src/school/drills/questions';
import {
  answerQuestion,
  drillPath,
  finish,
  initialSettings,
  modes,
  restore,
  roundResult,
  type Session,
} from '../src/school/drills/progress';

describe('Слуховые серии', () => {
  it('собирает пять разных заданий в каждом режиме и воспроизводит их по ключу', () => {
    for (const kind of tests)
      for (const level of levels) {
        const sample = deck(kind, level, 123);
        expect(deck(kind, level, 123)).toEqual(sample);
        for (let seed = 0; seed < 40; seed++) {
          const series = deck(kind, level, seed);
          expect(new Set(series.map(signature)).size).toBe(5);
          if (kind === 'chords' || kind === 'intervals')
            expect(new Set(series.map((q) => q.answer[0])).size).toBeGreaterThan(1);
          for (const q of series) {
            if (q.answer.some((n) => q.options.filter((o) => o.value === n).length !== 1))
              throw Error('Вариант ответа недоступен');
            if (pitches(q).some((n) => n < 36 || n > 96 || !Number.isInteger(n)))
              throw Error('Выход за диапазон');
          }
        }
        for (const q of sample) {
          expect(ticket(q)).toEqual({ kind, level, seed: q.seed });
          expect(card(ticket(q))).toEqual(q);
          expect(answerText(q)).not.toContain('undefined');
          expect(feedback(q, q.answer)).not.toContain('undefined');
          expect(same(q.answer, [...q.answer])).toBe(true);
          const wrong = q.options.find((o) => o.value !== q.answer.at(-1))!.value;
          const entry = [...q.answer.slice(0, -1), wrong];
          expect(same(q.answer, entry)).toBe(false);
          expect(feedback(q, entry)).not.toContain('undefined');
          expect(feedback(q, entry)).not.toEqual(feedback(q, q.answer));
        }
      }
  });
  it('задаёт точную форму диктанта и даёт осмысленное сравнение ошибок', () => {
    for (const level of levels) {
      const q = card({ kind: 'rhythm', level, seed: 42 });
      expect(q.options).toHaveLength(level * 4);
      expect(new Set(q.answer).size).toBe(q.answer.length);
      expect(q.answer).toEqual([...q.answer].sort((a, b) => a - b));
      expect(q.answer.length).toBeGreaterThan(0);
      expect(q.answer.length).toBeLessThan(q.options.length);
      const extra = q.options.find((o) => !q.answer.includes(o.value))!.value;
      const wrong = [...q.answer.slice(1), extra];
      expect(feedback(q, wrong)).toContain(countLabel(q.answer[0], level));
      expect(feedback(q, wrong)).toContain(countLabel(extra, level));
      const m = card({ kind: 'melody', level, seed: 19 });
      expect(m.answer).toHaveLength(level + 2);
      expect(m.root).toBe(m.answer[0]);
      expect(
        m.answer.every((n, i) => [60, 62, 64, 65, 67, 69, 71, 72].includes(n) && m.answer[i - 1] !== n),
      ).toBe(true);
      expect(
        feedback(
          m,
          m.answer.map((n, i) => (i === 1 ? m.root : n)),
        ),
      ).toContain('на месте 2');
    }
    expect(countLabel(13, 4)).toBe('4-е');
  });
  it('различает направление, основной тон и обращения', () => {
    for (const level of levels) {
      const q = card({ kind: 'intervals', level, seed: 9 });
      expect(pitches(q)[1] - q.root).toBe(q.answer[0] * (level === 3 ? -1 : 1));
      const chord = card({ kind: 'chords', level, seed: 93 });
      const notes = pitches(chord);
      expect(notes).toHaveLength(level <= 2 ? 3 : 4);
      expect(notes.every((n, i) => i === 0 || n > notes[i - 1])).toBe(true);
      expect(notes).toContain(level === 4 ? chord.root + 12 : chord.root);
      if (level === 4) expect(notes[0]).toBeGreaterThan(chord.root);
    }
  });
  it('показывает буквенную запись с учётом направления и ступеней', () => {
    const q = card({ kind: 'intervals', level: 1, seed: 0 });
    expect(notation({ ...q, root: 63, answer: [4] }).notes).toEqual(['E♭4', 'G4']);
    expect(notation({ ...q, root: 67, level: 3, answer: [4] }).notes).toEqual(['G4', 'E♭4']);
    const chord = card({ kind: 'chords', level: 4, seed: 0 });
    expect(notation({ ...chord, root: 51, inversion: 2, answer: [4] })).toEqual({
      notes: ['B♭3', 'D4', 'E♭4', 'G4'],
      tonic: 'E♭3',
    });
  });
});

describe('Ошибки, журнал и навигация', () => {
  const example: Session = { mode: 'rhythm', at: 1, bpm: 88, score: 80, level: 2 };
  it('повторяет вопрос с неизменной высотой, убирает его за верный ответ и ведёт одну запись на ошибку', () => {
    const q = card({ kind: 'chords', level: 4, seed: 773 });
    let progress = restore(null);
    progress = answerQuestion(progress, q, false);
    progress = answerQuestion(progress, q, false);
    expect(progress.misses).toHaveLength(1);
    expect(card(progress.misses[0])).toEqual(q);
    expect(answerQuestion(progress, q, true).misses).toHaveLength(0);
    for (let i = 0; i < 180; i++)
      progress = answerQuestion(progress, card({ kind: 'rhythm', level: 4, seed: i }), false);
    expect(progress.misses).toHaveLength(32);
    expect(restore(JSON.parse(JSON.stringify(progress)))).toEqual(progress);
  });
  it('разделяет смешанные повторы для журнала и не меняет уровень за повтор', () => {
    const entries = tests.map((kind, i) => ({
      question: card({ kind, level: 2, seed: i }),
      right: i === 0 || i === 1,
    }));
    const { session, reports } = roundResult(entries, true, 105, 1);
    expect(session).toEqual({ mode: 'review', bpm: 105, level: 2, score: 50, at: 1 });
    expect(reports).toMatchObject([
      { tool: 'ear', score: 33, bpm: 105 },
      { tool: 'rhythm', score: 100, bpm: 105 },
    ]);
    const variable = roundResult(
      entries.map((e, i) => ({ ...e, bpm: i === 1 ? 77 : 105 })),
      true,
      105,
    );
    expect(variable.session.bpm).toBeNull();
    expect(variable.reports[0].bpm).toBeUndefined();
    expect(variable.reports[1].bpm).toBe(105);
    const perfect = finish(restore({}), { ...session, score: 100 });
    expect(performSet(1)).toBe(80);
    expect(performSet(3)).toBe(40);
    function performSet(errors: number) {
      const round = deck('intervals', 1, 8).map((question, i) => ({ question, right: i >= errors }));
      const { session, reports } = roundResult(round, false, 80);
      expect(reports).toHaveLength(1);
      expect(reports[0].score).toBe(session.score);
      return session.score;
    }
    expect(performSet(0)).toBe(100);
    expect(performSet(5)).toBe(0);
    expect(perfect.next.rhythm).toBe(1);
    expect(perfect.next.intervals).toBe(1);
  });
  it('помнит пройденный уровень и ограничивает локальный объём', () => {
    let p = finish(restore({}), { ...example, score: 79 });
    expect(p.next.rhythm).toBe(1);
    p = finish(p, example);
    expect(p.next.rhythm).toBe(3);
    for (let i = 0; i < 50; i++) p = finish(p, { ...example, level: 1, score: i });
    expect(p.next.rhythm).toBe(3);
    expect(p.sessions).toHaveLength(40);
    expect(p.sessions[0].score).toBe(10);
    expect(finish(p, { ...example, level: 4 }).next.rhythm).toBe(4);
  });
  it('отбрасывает неподходящие или повреждённые данные', () => {
    const bad = restore({
      next: { melody: 4, tap: 5, review: 1, intervals: '3' },
      misses: [null, 'bad', {}, { kind: 'melody', level: 1, seed: -1 }],
      sessions: [null, {}, example, { ...example, score: 200 }, { ...example, mode: 'metro' }],
      correction: 225,
    });
    expect(bad).toEqual({ ...restore({ next: { melody: 4 } }), sessions: [example] });
    expect(restore({ next: {}, sessions: '1', misses: false, correction: -87 }).correction).toBe(-87);
  });
  it('принимает только известные параметры и не записывает содержание вопроса в адрес', () => {
    const p = restore({ next: { rhythm: 3 } });
    const read = (query: string) => initialSettings(new URLSearchParams(query), p);
    expect(read('mode=unknown&bpm=201&level=0')).toEqual({ mode: 'metro', bpm: 80, level: 1 });
    expect(read('mode=rhythm')).toEqual({ mode: 'rhythm', bpm: 80, level: 3 });
    for (const mode of modes) {
      const s = read('mode=' + mode + '&bpm=155&level=4&email=example&seed=35');
      const path = drillPath(s);
      expect(path).toBe(
        '/school/drills/?mode=' + mode + '&bpm=155' + (mode === 'metro' || mode === 'review' ? '' : '&level=4'),
      );
      expect(read(path.split('?')[1])).toEqual(s);
    }
  });
});
