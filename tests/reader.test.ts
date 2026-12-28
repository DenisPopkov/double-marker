import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Page from '../src/content/samples/Page';
import { samples, type BookCode } from '../src/content/samples/editions';
import { bookById, editions } from '../src/data/catalog';
import { lessonById } from '../src/data/lessons';
import { Plate } from '../src/academy/Figure';
import { standard, type Figure } from '../src/academy/model';

const renderSheet = (book: BookCode, page: number) =>
  renderToStaticMarkup(createElement(Page, { book, page: page - 1 }));

describe('Печатные и экранные страницы', () => {
  it('сохраняет в исходниках первую редакцию карты и старого фрагмента P04 отдельно от текущей библиотеки', () => {
    expect(Object.keys(samples)).toEqual(['P01', 'P04']);
    expect(editions.length).toBeGreaterThanOrEqual(59);
    expect(editions.every((b) => b.status === 'ready')).toBe(true);
    expect(samples.P01).toHaveLength(8);
    expect(bookById('P01').pages).toBeGreaterThanOrEqual(samples.P01.length);
    expect(samples.P04).toHaveLength(4);
    expect(samples.P04.length).toBeLessThan(bookById('P04').pages);
  });

  for (const book of Object.keys(samples) as BookCode[]) {
    it(`собирает все развороты ${book} и связывает их с уроками по теме`, () => {
      expect(samples[book].length % 2).toBe(0);
      const relevant = book === 'P01' ? ['notes-04', 'notes-05'] : ['notes-06', 'notes-07'];
      const destinations = new Set<string>();
      for (const [index, { link, title }] of samples[book].entries()) {
        const sheet = renderSheet(book, index + 1);
        expect(sheet).toContain(`Страница ${index + 1}. ${title}`);
        expect(sheet).not.toMatch(/NaN|undefined/);
        const target = new URL(link, 'https://reader.test');
        expect(target.origin).toBe('https://reader.test');
        destinations.add(target.pathname);
      }
      expect(destinations).toEqual(new Set(relevant.map((id) => lessonById(id).href)));
    });
  }

  it('показывает семь ля до двенадцатого лада и оставляет упражнение пустым', () => {
    const map = renderSheet('P01', 2);
    expect(map.match(/Струна [1-6], лад \d+ — Ля\d/g)).toEqual([
      'Струна 1, лад 5 — Ля4',
      'Струна 2, лад 10 — Ля4',
      'Струна 3, лад 2 — Ля3',
      'Струна 4, лад 7 — Ля3',
      'Струна 5, лад 0 — Ля2',
      'Струна 5, лад 12 — Ля3',
      'Струна 6, лад 5 — Ля2',
    ]);
    expect(renderSheet('P01', 6)).toContain('Пустая схема грифа');
    expect(renderSheet('P01', 8)).toMatch(/4 \/ 12\s+и\s+2 \/ 3/);
  });

  it('переносит большую терцию ре — фа-диез по двум соседним парам струн', () => {
    const answer = renderSheet('P04', 4);
    expect(answer).toContain('Струна 3, лад 7 — Ре4. Струна 2, лад 7 — Фа♯4');
    expect(answer).toContain('Струна 2, лад 3 — Ре4. Струна 1, лад 2 — Фа♯4');
    expect(renderSheet('P04', 3)).not.toContain('Струна 3, лад 7 — Ре4. Струна 2, лад 7 — Фа♯4');
  });
});

describe('Подписи такта для экранного диктора', () => {
  const fig: Figure = {
    kind: 'bar',
    name: 'Восьмые на открытой струне',
    tuning: standard,
    meter: '2/4',
    accents: [0, 2],
    beats: [
      [1, 0, 1],
      [0, 0, 1],
      [1, 0, 1, 'x'],
      [1, 0, 0.5],
      [1, 0, 0.5],
    ],
  };
  const render = (hide = '') => renderToStaticMarkup(createElement(Plate, { fig, hide }));
  it('обозначает акценты, приглушение и паузу в том же порядке, что на схеме', () => {
    const sheet = render();
    expect(sheet.match(/class="staff-accent"/g)).toHaveLength(2);
    expect(sheet).toContain(
      'струна 1 лад 0 на одну восьмую с акцентом, пауза на одну восьмую, приглушённый удар по струне 1 на одну восьмую с акцентом, струна 1 лад 0 на одну шестнадцатую',
    );
    expect(sheet.match(/с акцентом/g)).toHaveLength(2);
  });
  it('не сообщает скрытый ответ при восстановлении строки', () => {
    expect(render('count')).not.toMatch(/staff-accent|с акцентом/);
    expect(render('tab')).not.toMatch(/струна 1|лад 0|удар по струне/);
  });
});
