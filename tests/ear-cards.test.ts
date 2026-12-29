import { it, expect } from 'vitest';
import { lessonCards, topics } from '../scripts/listening/cards';
import { workById } from '../server/press';
import { paginate } from '../server/press/pagination';
import { earPacket } from '../src/data/ear-packet';
import { note } from '../src/academy/model';
import { describeFigure, durationName } from '../src/school/access/notation';
import { secondPasses } from '../server/press/second-pass';

const cards = lessonCards();
it('Все дополнения ведут к своей главе, записи, вопросу и странице бумажного издания', () => {
  expect(cards.map((c) => c.ref).sort()).toEqual(Object.keys(secondPasses).sort());
  expect(cards).toHaveLength(earPacket.tasks);
  expect(new Set(cards.map((c) => c.topic))).toEqual(new Set(topics));
  expect(cards.filter((c) => c.table)).toHaveLength(8);
  expect(cards.filter((c) => c.drawing)).toHaveLength(10);
  expect(cards.filter((c) => c.tick).map((c) => c.ref)).toEqual(['p75.20.q2', 'p97.3.q2']);
  for (const c of cards) {
    const work = workById(c.id)!;
    const pages = paginate(work),
      unit = work.units[c.chapter - 1];
    const heading = pages[c.chapterStart - 1];
    const question = pages[c.page - 1];
    expect([heading.kind, heading.index, heading.title]).toEqual(['lesson', c.chapter - 1, c.title]);
    expect(c.link).toMatch(
      new RegExp('^/read/[a-z0-9-]+/\\?chapter=' + c.chapter + (c.table ? '&sheet=3' : '&task=2') + '$'),
    );
    expect(c.choices[c.answer]).toBe(c.correct);
    if (c.table) {
      expect(question.sheet).toBe(unit.sheets[2]);
      expect(c.clips).toHaveLength(3);
      expect(c.choices).toHaveLength(6);
      expect(unit.sheets[2].answer.startsWith(c.correct + '.')).toBe(true);
    } else {
      expect(question.kind).toBe('quiz');
      expect(question.index).toBeLessThanOrEqual(c.chapter * 2 - 1);
      expect(question.sub).toBeGreaterThan(c.chapter * 2 - 1);
      expect(c.clips).toHaveLength(1);
      expect(c.choices).toHaveLength(3);
      expect(c.correct).toBe(unit.tasks[1].correct);
      expect(c.why).toBe(unit.tasks[1].why);
    }
    for (const clip of c.clips) {
      expect(clip.api).toMatch(/^\/api\/editions\/p\d+\/chapters\/\d+\/audio\/(q2|b\d+)\.wav$/);
      expect(clip.lines.flat().join(' ')).not.toMatch(/undefined|NaN/);
    }
  }
});

it('P96 · для всех печатных тактов В названы высоты, длительности и паузы до прослушивания ответа', () => {
  const book = workById('p96')!;
  let events = 0;
  const guides = book.units.map((unit, k) => {
    const fig = unit.sheets[0].figure;
    if (fig.kind !== 'table' || !fig.drawing?.reading) throw Error(unit.title);
    const data = fig.drawing.reading;
    const words = describeFigure(fig)!;
    expect(describeFigure(fig, true)).toEqual(words);
    expect(describeFigure(fig, false, '', true)).toBeUndefined();
    expect(words.lines).toHaveLength(data.events.length);
    expect(words.intro).toContain(data.meter);
    const [numerator, denominator] = data.meter.split('/').map(Number);
    expect(data.events.reduce((sum, e) => sum + e.eighths, 0)).toBe((numerator * 8) / denominator);
    const legacy = data.events
      .map(({ midi, eighths, flat, tied }, i) => {
        const line = words.lines[i];
        expect(line).not.toMatch(/undefined|NaN|TAB|струн[аеыу]|лад [0-9]/i);
        expect(line).toContain('Счёт «');
        expect(line).toContain(durationName(eighths * 2));
        if (midi !== null) {
          expect(line).toContain('(' + note(midi + 12, flat) + ')');
          expect(line).toContain('(' + note(midi, flat) + ')');
        } else expect(line).toContain('Пауза');
        if (tied) expect(line).toContain('под лигой');
        events++;
        return (
          (midi === null ? 'пауза' : note(midi, flat) + ' (на письме ' + note(midi + 12, flat) + ')') +
          ', восьмых ' +
          String(eighths).replace('.', ',')
        );
      })
      .join('. ');
    expect(fig.drawing.alt, 'Глава ' + (k + 1)).toContain(legacy);
    return words;
  });
  expect(guides).toHaveLength(20);
  expect(events).toBe(94);
  expect(guides[2].lines[0]).toContain('до первой октавы (C4), 1-я добавочная снизу');
  expect(guides[2].lines[0]).toContain('Звучит до малой октавы (C3)');
  expect(guides[7].lines.filter((l) => l.includes('Пауза'))).toHaveLength(2);
  expect(guides[11].lines[3]).toContain('шестнадцатая');
  expect(guides[12].lines[3]).toContain('Бекар');
  expect(guides[13].lines[1]).toContain('си-бемоль первой октавы (B♭4), 3-я линия снизу');
  expect(guides[13].lines[3]).toContain('си-бемоль малой октавы (B♭3)');
  expect(guides[14].lines[1]).toContain('Две восьмые под лигой');
  expect(guides[15].intro).toContain('Фа-диез и до-диез при ключе');
  expect(cards.find((c) => c.no === '093')!.drawing?.reading?.events.map((e) => e.eighths)).toEqual([
    2, 2, 2, 2,
  ]);
  expect(book.units[2].tasks[1].ear!.events.slice(0, 2).map((t) => t[1])).toEqual([3, 1]);
});
