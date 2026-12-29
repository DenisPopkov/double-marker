import { expect, it } from 'vitest';
import { lookUp } from '../server/school/find';
import { answer } from '../server/school/coach';
import { guides } from '../server/school/search-guides';
import { workById } from '../server/press';
import { bookForProduct } from '../src/data/catalog';
import { lessonById } from '../src/data/lessons';
import { prompts } from '../src/school/coach/types';

it('Все редакционные ссылки ведут на существующую главу или урок', () => {
  for (const [, keys] of guides) {
    for (const key of keys) {
      const [book, chapter] = key.split(':');
      if (!chapter) {
        expect(lessonById(key), key).toBeTruthy();
        continue;
      }
      expect(workById(book)?.units[Number(chapter) - 1], key).toBeDefined();
      expect(bookForProduct(book)?.contents[Number(chapter) - 1], key).toBeTruthy();
    }
  }
});
it('Любая подсказка на первом экране помощника ведёт к объяснению и практике', () => {
  for (const question of prompts) {
    const { card } = answer(question);
    expect(card, question).toBeDefined();
    expect(card!.body.length, question).toBeGreaterThan(20);
    expect(card!.exercise.length, question).toBeGreaterThan(15);
    expect(card!.check.length, question).toBeGreaterThan(15);
    expect(card!.href).toMatch(/^\/(?:read\/(odna-nota|ritm-i-taby)|school\/(?:month|doctor))\//);
    expect(card!.practice).toMatch(/^\/(?:read\/(odna-nota|ritm-i-taby)|school\/(?:month|doctor))\//);
  }
  expect(answer('Что такое звук?').card?.body).toContain('звуковая волна');
  expect(answer('Как настроить гитару?').card?.body).toContain('E2, A2, D3, G3, B3, E4');
  expect(answer('Я левша').card?.body).toContain('гриф направлен вправо');
  expect(answer('С какой струны начинать?').card?.title).toContain('считать струны');
  expect(answer('Как сделать щипок?').card?.title).toContain('щипок');
  expect(answer('Как держать гитару стоя?').card?.href).toBe('/lessons/hands-03/');
});
it('Подбирает материал по смыслу и даёт задание со ссылкой на практику', () => {
  for (const [question, doc, target] of [
    ['Как поменять струны?', 'p47', '/read/uhod-za-gitaroy/?chapter=4'],
    ['Как заменить струны на классической гитаре?', 'p47', '/read/uhod-za-gitaroy/?chapter=6'],
    ['Куда подключить педаль?', 'p25', '/read/elektrogitara-s-nulya/?chapter=16'],
    ['Какой кабель нужен для электрогитары?', 'cables-01', '/lessons/cables-01/'],
    ['Для чего нужен процессор?', 'processors-01', '/lessons/processors-01/'],
    ['Гитарный процессор для наушников', 'processors-03', '/lessons/processors-03/'],
    ['Как записать электрогитару дома?', 'p45', '/read/domashnyaya-studiya/?chapter=14'],
    ['Что такое рифф?', 'p30', '/read/pentatonika/?chapter=6'],
    ['Как написать песню?', 'p42', '/read/svoya-muzyka/?chapter=1'],
  ]) {
    const hit = lookUp(question).hits[0];
    expect(hit?.id, question).toBe(doc);
    expect(hit?.href, question).toMatch(/^\/(read|lessons)\//);
    const { card } = answer(question);
    expect(card?.href, question).toBe(target);
    expect(card?.practice, question).toBe(target + (target.startsWith('/read/') ? '&practice=1' : '#practice'));
    expect(card?.exercise.length, question).toBeGreaterThan(15);
  }
});
it('Контекстный запрос относится к выбранной главе и не подменяет тему вопроса', () => {
  const context = { book: 'p48', chapter: 22 };
  const card = answer('Покажи пример', context).card;
  expect(card?.context).toEqual(context);
  expect(card?.href).toBe('/read/enciklopediya-oborudovaniya/?chapter=22');
  expect(answer('Как сварить суп?', context)).toEqual({ also: [] });
  expect(answer('О чём эта глава?', context).card?.title).toBe('Процессор и память звука');
  expect(answer('Покажи пример', { ...context, chapter: 999 })).toEqual({ also: [] });
  expect(answer('Какой кабель нужен для электрогитары?').card?.body).toContain('6,35');
  expect(answer('Для чего нужен процессор?').card?.body).toContain('обработки в одном приборе');
});

it('Точная ссылка ведёт к главе своей книги, а номер без подписи обозначает страницу', () => {
  for (const query of ['Р100 гл. 33', 'p100 глава 033', 'П100, главу 33', 'P 100 · гл 33']) {
    const found = lookUp(query);
    expect(found.exact).toBe(true);
    expect(found.hits).toHaveLength(1);
    expect(found.hits[0]).toMatchObject({
      id: 'p100',
      title: 'Из комнаты на сцену',
      href: '/read/entsiklopediya-gitarista/?chapter=33',
      label: 'P100 · глава 33 · с. 163',
    });
  }
  for (const query of ['Р100 33', 'Р100 стр. 33', 'р100 с.33']) {
    expect(lookUp(query).hits[0].href).toBe('/read/entsiklopediya-gitarista/?view=print&paper=33');
  }
  for (const query of ['Р100 гл.34', 'р100 гл. 0', 'P101 глава 1', 'П00 с.5', 'P01 стр 25']) {
    expect(lookUp(query)).toEqual({ hits: [], exact: true });
  }
  expect(lookUp('почему дребезжат струны').exact).toBe(false);
});
