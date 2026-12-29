import { searchCourse } from '../scripts/courses/search';
import { expect, test } from 'vitest';
import { academySets } from '../src/data/academy-sets';
import { lessons } from '../src/data/lessons';
import { videoLessons } from '../src/data/studies';
import { bookForProduct } from '../src/data/catalog';
import { courseData, courseUrl, courseSize } from '../src/lib/courses';
import records from '../src/data/courses.json';
import { courseDocument, route, tools, remote, referenceNames, type Kit } from '../scripts/courses/manifest';

test('Каждый архив соответствует текущим книгам, озвучке и урокам программы', () => {
  expect(records.map((x) => x.id)).toEqual(academySets.map((s) => s.id));
  expect(new Set(records.map((x) => x.sha256)).size).toBe(30);
  for (const plan of academySets) {
    const meta = courseData(plan.id);
    const contents = new Set(plan.parts);
    const books = plan.parts.flatMap((p) => bookForProduct(p)?.facts ?? []);
    const lessonsCount = lessons.filter((l) => contents.has(l.topic.id)).length;
    const films = videoLessons.filter((l) => contents.has(l.topic.id)).length;
    expect(meta).toMatchObject({
      id: plan.id,
      title: plan.title,
      books: books.length,
      chapters: books.reduce((a, b) => a + b.contents.length, 0),
      clips: books.reduce((a, b) => a + b.tracks!, 0),
      videos: films + books.length,
      lessons: films + lessonsCount,
      tools: Object.keys(tools).length,
    });
    expect(meta.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(meta.files).toBeGreaterThan(100);
    expect(meta.unpacked).toBeGreaterThan(meta.size);
    expect(meta.size).toBeLessThan(2e9);
    expect(courseUrl(plan.id)).toBe(
      'https://github.com/DenisPopkov/double-marker/releases/download/' +
        (lessonsCount ? 'workbooks-3' : 'courses-30-v2') +
        '/DoubleMarker-Course-' +
        plan.id +
        '.zip',
    );
  }
  expect(courseData('all-set')).toMatchObject({
    lessons: 500,
    books: 100,
    videos: 500,
    clips: 17163,
    chapters: 1858,
  });
  expect(courseSize(70000123)).toBe('70,1 МБ');
  expect(courseSize(1199500000)).toBe('1,2 ГБ');
  expect(() => courseUrl('../')).toThrow();
});

test('При открытии с диска пути указывают только на включённые материалы', () => {
  const kit = {
    plan: { id: 'first-set' },
    books: [{ id: 'p24', slug: 'akustika' }],
    films: [{ number: 101 }],
    notes: [{ id: 'sound' }],
    lessons: [{ id: 'sound-01', href: '/lessons/sound-01/' }],
  } as unknown as Kit;
  const local = (s: string) => route(kit, 'p24', s);
  for (const name of Object.keys(tools)) {
    const path = Object.hasOwn(referenceNames, name) ? '/tools/' + name + '/' : '/school/' + name + '/';
    expect(local(path)).toBe(name + '.html' + (name === 'practice' ? '?book=p24' : ''));
  }
  expect(local('/school/#sync')).toBe('index.html#transfer');
  expect(local('/programs/first-set/#program')).toBe('index.html#program');
  expect(local('/read/akustika/?chapter=5')).toBe('p24.html?chapter=5');
  expect(local('?view=print&paper=13')).toBe('media/p24/book.pdf#page=13');
  expect(local('/api/editions/p24/speech.mp3')).toBe('media/p24/speech.mp3');
  expect(local('/api/editions/sound/file')).toBe('media/sound/book.pdf');
  expect(local('/lessons/sound-01/')).toBe('sound-01.html');
  expect(local('/lessons/practice-101/')).toBe('study-101.html');
  expect(local('/api/school/doctor/buzz/a.wav')).toBe('api/school/doctor/buzz/a.wav');
  for (const url of [
    '/read/other/',
    '/school/coach/?book=p10',
    '/school/practice/?book=p19',
    '/lessons/practice-500/',
    '/programs/solo-set/',
  ])
    expect(local(url)).toBe(remote + url);
});

test('В курсе обе ориентации открывают нужные PDF и сохраняют номер страницы', () => {
  for (const [regular, adapted] of [
    ['media/p01/book.pdf#page=22', 'media/p01/left.pdf#page=22'],
    ['media/p01/print.pdf', 'media/p01/left-print.pdf'],
    ['media/hands/book.pdf', 'media/hands/left.pdf'],
  ]) {
    expect(courseDocument(regular, true)).toBe(adapted);
    expect(courseDocument(adapted, true)).toBe(adapted);
    expect(courseDocument(adapted, false)).toBe(regular);
  }
  for (const file of [
    'media/p03/book.pdf',
    'media/p01/notebook.pdf',
    'media/p01/demo.mp4',
    'https://example.org/media/p01/book.pdf',
  ]) {
    expect(courseDocument(file, true)).toBe(file);
  }
});

test('Поиск в ZIP различает страницу, главу и книгу, которой нет в папке', () => {
  const books = ['p01', 'p10', 'p100'].map((id) => bookForProduct(id)!.facts!);
  expect(searchCourse(books, 'Р 1').books.map((b) => b.id)).toEqual(['p01']);
  expect(searchCourse(books, 'П100 гл. 33').hit?.href).toContain('?chapter=33');
  expect(searchCourse(books, 'P100 33').hit?.href).toContain('paper=33');
  expect(searchCourse(books, 'Р100 гл. 34').status).toContain('от 1 до 33');
  expect(searchCourse(books, 'Р100 с. 0').hit).toBeUndefined();
  expect(searchCourse(books, 'Р100 энциклопедия').books).toHaveLength(1);
  expect(searchCourse(books, 'Р24 с. 5').status).toContain('не входит');
  expect(searchCourse(books, 'P24').books).toHaveLength(0);
});
