import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  challengeModes,
  challengeRound,
  readChallenge,
  roundPath,
  resultPath,
  readShared,
  validScore,
  percent,
  type RoundConfig,
  type Attempt,
  type Score,
} from '../src/music/challenge';
import {
  practiceHistoryKey,
  maximumHistory,
  remember,
  eraseHistory,
  loadHistory,
  parseHistory,
  historyStats,
} from '../src/music/history';
import { questions } from '../src/music/diagnostic';
import { identify, analyzeShape } from '../src/music/chords';
import { formatNote, noteAt } from '../src/music/guitar';
import { cellFromQuery } from '../src/music/theory';
import { measureInterval } from '../src/music/intervals';
import { rhythmFromQuery, seconds, beatCount, ticks } from '../src/music/rhythm';

const url = (path: string) => new URL(path, 'http://localhost');
const initial: RoundConfig = { mode: 'notes', count: 5, level: 'basic', seed: 1701 };
const score: Score = { mode: 'notes', level: 'basic', total: 5, points: 4 };
const diagnostic: Score = { mode: 'diagnostic', level: 'basic', total: questions.length, points: 15 };
const sample: Attempt = { ...score, at: 1481080108208 };

describe('Задание по ссылке', () => {
  it('восстанавливает одинаковые вопросы и ответы у двух игроков с разными локальными настройками', () => {
    for (const mode of challengeModes)
      for (const level of ['basic', 'plus'] as const) {
        const original = { ...initial, level, mode };
        const restored = readChallenge(url(roundPath(original)).searchParams, 888);
        expect(restored).toEqual(original);
        expect(challengeRound(restored)).toEqual(challengeRound(original));
        expect(challengeRound({ ...original, seed: 888 })).not.toEqual(challengeRound(original));
        expect(challengeRound({ ...original, count: 10 }).slice(0, 5)).toEqual(challengeRound(original));
      }
  });
  it('отбрасывает неизвестные поля и не даёт подменить число вопросов', () => {
    const dirty = new URLSearchParams('mode=bogus&count=1000&level=custom&seed=0&answer=3&name=user&token=123');
    expect(readChallenge(dirty, initial.seed)).toEqual(initial);
    expect([...url(roundPath(readChallenge(dirty, initial.seed))).searchParams.keys()]).toEqual([
      'mode',
      'level',
      'count',
      'seed',
    ]);
    for (const seed of [0, -1, 1000000000, 3.14, NaN])
      expect(() => challengeRound({ ...initial, seed })).toThrow();
  });
  it.each(challengeModes)('строит по 10 разных заданий с одним точным ответом в режиме %s', (mode) => {
    for (const level of ['basic', 'plus'] as const)
      for (const seed of [1, 905, 48531, 187568131, 999999999]) {
        const rows = challengeRound({ mode, level, seed, count: 10 });
        expect(new Set(rows.map((q) => q.id)).size).toBe(10);
        if (mode === 'notes') expect(rows.filter((row) => row.locate)).toHaveLength(5);
        for (const row of rows) {
          expect(new Set(row.choices).size).toBe(4);
          expect(row.choices.filter((choice) => choice === row.answer)).toHaveLength(1);
          expect(row.explain.length).toBeGreaterThan(45);
          const q = url(row.link).searchParams;
          const plus = level === 'plus';
          if (mode === 'notes') {
            const p = noteAt(Number(q.get('string')), Number(q.get('fret')));
            expect(row.point).toEqual(p);
            const expected = formatNote(p.midi, 'latin', 'sharp', plus);
            if (row.locate) {
              expect(row.locate).toBe(expected);
              expect(row.answer).toBe(String(p.fret));
              expect(row.pitches).toEqual([p.midi]);
              expect(
                row.choices.filter(
                  (o) => formatNote(noteAt(p.string, Number(o)).midi, 'latin', 'sharp', plus) === expected,
                ),
              ).toHaveLength(1);
            } else expect(row.answer).toBe(expected);
            if (!plus) {
              expect(row.answer).not.toContain('♯');
              expect(p.fret).toBeLessThanOrEqual(5);
            }
          } else if (mode === 'chords') {
            const names = identify(row.shape!)
              .filter((c) => c.bass.number === 1)
              .map((c) => c.name);
            expect(row.choices.filter((c) => names.includes(c))).toEqual([row.answer]);
            expect(row.pitches).toEqual(analyzeShape(row.shape!).sounds.map((p) => p.midi));
          } else if (mode === 'intervals') {
            const a = cellFromQuery(q.get('from'), noteAt(6, 22));
            const b = cellFromQuery(q.get('to'), noteAt(1, 22));
            const d = measureInterval(a, b, q.get('first')!, q.get('second')!);
            expect(row.answer).toEqual(plus ? d.name : String(d.semitones));
          } else {
            const { meter, bpm } = rhythmFromQuery(q);
            const length = ticks(row.symbol!, meter);
            if (plus)
              expect(
                Math.abs(Number(row.answer.split(' ')[0].replace(',', '.')) - seconds(length, meter, bpm)),
              ).toBeLessThanOrEqual(0.0005 + Number.EPSILON * 4);
            else expect(row.answer).toEqual(beatCount(length, meter));
          }
        }
      }
  });
  it('хранит переданный счёт только во фрагменте после # и проверяет границы', () => {
    for (const [result, settings] of [
      [score, initial],
      [diagnostic, undefined],
    ] as const) {
      const u = url(resultPath(result, settings));
      expect(u.search).not.toContain('result');
      expect(u.hash).toBe('#result=' + result.points + '-' + result.total);
      expect(readShared(u.searchParams, u.hash)).toEqual(result);
    }
    const q = url(roundPath(initial)).searchParams;
    for (const hash of [
      '#result=6-5',
      '#result=0-10',
      '#result=-1-5',
      '#result=1-5&name=test',
      '#result=0-16',
      '#result=01-5',
      '#other=3-5',
    ])
      expect(readShared(q, hash)).toBeUndefined();
    expect(readShared(new URLSearchParams('mode=notes'), '#result=0-5')).toBeUndefined();
    expect(readShared(q, '#result=0-5')?.points).toBe(0);
    expect(readShared(new URLSearchParams('mode=diagnostic'), '#result=9-10')).toBeUndefined();
    expect(() => resultPath(score, { ...initial, mode: 'chords' })).toThrow();
    expect(() => resultPath(score)).toThrow();
    expect(() => resultPath(diagnostic, initial)).toThrow();
    expect(percent(diagnostic)).toBe(94);
  });
});

describe('Личная статистика без аккаунта', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('отбрасывает повреждённые записи, лишние поля и неподходящие значения', () => {
    expect(validScore(diagnostic)).toBe(true);
    expect(validScore({ ...diagnostic, total: 5 })).toBe(false);
    for (const raw of [null, '', 'null', '{"foo":1}', '[]', '[null,1,true,{}]', '[', 'x'.repeat(20001)])
      expect(parseHistory(raw)).toEqual([]);
    const records = [
      { ...sample, name: 'Лишнее поле', answers: [1, 2] },
      null,
      { ...sample, points: 6 },
      { ...sample, at: -1 },
      { ...sample, points: 3.2 },
      { ...sample, mode: 'constructor' },
      { ...sample, level: 'other' },
      { ...diagnostic, at: '1234' },
    ];
    expect(parseHistory(JSON.stringify(records))).toEqual([sample]);
  });
  it('ограничивает число сохранённых попыток и очищает только историю практики', () => {
    const db = new Map([['different-key', 'other']]);
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (s: string) => db.get(s) ?? null,
        setItem: (s: string, v: string) => db.set(s, v),
        removeItem: (s: string) => db.delete(s),
      },
    });
    for (let i = 0; i < maximumHistory + 8; i++) remember(score);
    remember(diagnostic);
    expect(db.has(practiceHistoryKey)).toBe(true);
    expect(loadHistory()).toHaveLength(maximumHistory);
    expect(loadHistory()![0]).toMatchObject(diagnostic);
    expect(eraseHistory()).toBe(true);
    expect(loadHistory()).toEqual([]);
    expect([...db.keys()]).toEqual(['different-key']);
  });
  it('считает точность по числу вопросов и хранит рекорды уровней отдельно', () => {
    const data: Attempt[] = [
      sample,
      { ...sample, total: 10, points: 2 },
      { ...sample, points: 5, level: 'plus' },
    ];
    expect(historyStats(data, 'notes', 'basic')).toEqual({
      attempts: 2,
      points: 6,
      total: 15,
      accuracy: 40,
      best: 80,
    });
    expect(historyStats(data, 'notes', 'plus').best).toBe(100);
    expect(historyStats(data).accuracy).toBe(55);
    expect(historyStats(data, 'chords').best).toBeUndefined();
  });
  it('работает без доступа к хранилищу', () => {
    vi.stubGlobal('window', {
      get localStorage() {
        throw new Error('Storage disabled');
      },
    });
    expect(loadHistory()).toBeUndefined();
    expect(remember(score)).toBeUndefined();
    expect(eraseHistory()).toBe(false);
  });
});
