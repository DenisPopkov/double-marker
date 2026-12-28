import { describe, expect, it } from 'vitest';
import {
  applied,
  areas,
  assessment,
  completed,
  extensions,
  freshQuiz,
  questions,
  readQuiz,
  recommendations,
  type ResponseValue,
} from '../src/music/diagnostic';
import { trainerIds, trainerInfo, tools } from '../src/data/tools';
import { lessonById } from '../src/data/lessons';
import { bookById } from '../src/data/catalog';
import { bookPath, readPath } from '../src/data/presentation';
import { chordType, identify, readShape } from '../src/music/chords';
import { cellFromQuery, readRoot } from '../src/music/theory';
import { noteAt } from '../src/music/guitar';
import { measureInterval } from '../src/music/intervals';
import { rhythmFromQuery } from '../src/music/rhythm';
import { scaleTones } from '../src/music/scales';

const correct = questions.map((q) => q.correct);
const wrong = questions.map((q) => (q.correct + 1) % q.options.length);

describe('Бесплатная диагностика', () => {
  it('равномерно проверяет все восемь тем и даёт разбор по каждому вопросу', () => {
    expect(Object.values(areas).map((a) => a.title)).toEqual([
      'Ноты',
      'Гриф',
      'Ритм',
      'Табулатуры',
      'Интервалы',
      'Аккорды',
      'Гаммы',
      'Гармония',
    ]);
    expect(questions).toHaveLength(16);
    expect(new Set(questions.map((q) => q.ask)).size).toBe(questions.length);
    for (const key of Object.keys(areas)) expect(questions.filter((q) => q.area === key)).toHaveLength(2);
    for (const q of questions) {
      expect(new Set(q.options).size).toBe(4);
      expect(q.options[q.correct]).toBeTruthy();
      expect(q.explain.length).toBeGreaterThan(55);
    }
    for (let i = 0; i < 4; i++) expect(correct.filter((n) => n === i)).toHaveLength(4);
  });
  it('сверяет ключ с содержанием ответов', () => {
    expect(questions.map((q) => q.options[q.correct])).toEqual([
      'Си',
      'Шестая',
      'Две',
      'Открытая первая струна',
      'Семь',
      'Ля, до, ми',
      'Ми и фа',
      'G',
      'Соль-бемоль',
      'На седьмом ладу',
      'Три',
      'Обе струны одновременно',
      'Уменьшённая квинта',
      'До мажор с ми в басу',
      'Соль повысить до соль-диеза',
      'Побочная доминанта к G',
    ]);
    expect(measureInterval(noteAt(5, 3), noteAt(4, 4), 'C', 'G♭').name).toBe(
      questions[12].options[questions[12].correct].toLowerCase(),
    );
    expect(noteAt(3, 2).midi).toBe(noteAt(4, 7).midi);
    expect(identify(readShape('xx2010')!)[0].name).toBe('C/E');
  });
  it('не присваивает результат незавершённому или некорректному тесту', () => {
    expect(completed(correct)).toBe(true);
    for (const invalid of [
      [],
      correct.slice(1),
      [...correct, 0],
      ...[null, -1, 4, 2.1, NaN, Infinity].map((n) => [n, ...correct.slice(1)]),
    ]) {
      expect(completed(invalid)).toBe(false);
      expect(() => assessment(invalid)).toThrow(RangeError);
    }
  });
  it.each(Array.from({ length: 17 }, (_, i) => i))(
    'при %i верных ответах учитывает каждый балл ровно один раз',
    (points) => {
      const answers = [...correct.slice(0, points), ...wrong.slice(points)];
      const result = assessment(answers);
      expect(result.points).toBe(points);
      expect(result.percent).toBe(Math.round((points / 16) * 100));
      expect(result.strengths.length + result.revisit.length).toBe(8);
      expect(result.summary.reduce((n, row) => n + row.points, 0)).toBe(points);
      expect(result.summary.every((row) => row.total === 2)).toBe(true);
      expect(result.next.length).toBeGreaterThanOrEqual(1);
      expect(result.next.length).toBeLessThanOrEqual(3);
      if (points === 16) {
        expect(result.next).toEqual(extensions);
        expect(result.revisit).toEqual([]);
        expect(result.level).toBe('Продвинутый уровень');
      } else
        for (const current of result.next) {
          expect(result.revisit.some((row) => row.title === current.title)).toBe(true);
        }
    },
  );
  it('при единственной ошибке адресует рекомендацию конкретному материалу', () => {
    for (const [index, question] of questions.entries()) {
      const answers = correct.slice();
      answers[index] = wrong[index];
      const result = assessment(answers);
      expect(result.strengths).toHaveLength(7);
      expect(result.revisit.map((r) => r.key)).toEqual([question.area]);
      expect(result.next).toEqual([(index < 8 ? areas : applied)[question.area]]);
    }
  });
  it('ставит тему с двумя ошибками выше темы с одной', () => {
    const answers = correct.slice();
    for (const index of [0, 7, 15]) answers[index] = wrong[index];
    expect(assessment(answers).next.map((a) => a.title)).toEqual(['Гармония', 'Ноты']);
  });
  it('восстанавливает состояние вкладки и отбрасывает повреждённые ответы', () => {
    const quiz = freshQuiz();
    const answers: ResponseValue[] = [...correct.slice(0, 4), ...quiz.answers.slice(4)];
    const valid = { done: false, index: 3, answers };
    expect(readQuiz(JSON.stringify(valid))).toEqual(valid);
    const finished = { done: true, index: 15, answers: correct };
    expect(readQuiz(JSON.stringify(finished))).toEqual(finished);
    for (const invalid of [
      null,
      '{bad',
      '[]',
      'null',
      '{}',
      ...[
        { ...valid, index: -1 },
        { ...valid, index: 5 },
        { ...valid, done: true },
        { ...valid, index: 16 },
        { ...valid, answers: [1] },
        { ...finished, answers: ['1', ...correct.slice(1)] },
        { ...valid, done: 'no' },
      ].map((q) => JSON.stringify(q)),
    ]) {
      expect(readQuiz(invalid)).toEqual(quiz);
    }
  });
});

describe('Связи и параметры тренажёров', () => {
  it('публикует пять самостоятельных инструментов, навигатор и диагностику', () => {
    expect(trainerIds).toHaveLength(5);
    expect(tools.map((t) => t.href)).toEqual([
      '/tools/',
      ...trainerIds.map((id) => '/tools/' + id + '/'),
      '/diagnostic/',
    ]);
    for (const tool of tools) {
      expect(tool.description.length).toBeGreaterThan(50);
      expect(tool.keywords.length).toBeGreaterThan(0);
    }
  });
  it('все рекомендации ведут в существующие уроки, опубликованные карточки и корректные упражнения', () => {
    for (const entry of recommendations) {
      const lesson = lessonById(entry.lesson);
      const book = bookById(entry.book);
      expect(lesson.href).toBe('/lessons/' + entry.lesson + '/');
      expect(book.status).not.toBe('hidden');
      expect(readPath(book)).toBe('/read/' + book.slug + '/');
      expect(bookPath(book)).toMatch(/^\/books\//);
      expect(trainerInfo(entry.tool).href).toBe('/tools/' + entry.tool + '/');
      const params = new URLSearchParams(entry.query);
      const root = readRoot(params.get('root'), '');
      if (entry.tool === 'scales') expect(scaleTones(root, params.get('scale')!)[0].note).toBe(root);
      if (entry.tool === 'chord-builder') {
        expect(root).toBeTruthy();
        expect(chordType(params.get('type')!)).toBeDefined();
      }
      if (entry.tool === 'rhythm') expect(rhythmFromQuery(params).sequence[0]).toBe(params.get('value'));
      if (entry.tool === 'chord-finder')
        expect(identify(readShape(params.get('shape'))!).length).toBeGreaterThan(0);
      if (entry.tool === 'intervals') {
        const fallback = noteAt(6, 22);
        expect(cellFromQuery(params.get('from'), fallback)).not.toBe(fallback);
        expect(cellFromQuery(params.get('to'), fallback)).not.toBe(fallback);
      }
    }
  });
});
