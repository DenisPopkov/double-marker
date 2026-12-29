import { strict as assert } from 'node:assert';
import { workById } from '../../server/press';
import { audioIndex, paginate } from '../../server/press/pagination';
import { secondPasses } from '../../server/press/second-pass';
import { editions } from '../../src/data/catalog';
import { earPacket } from '../../src/data/ear-packet';
import type { Figure, LineDrawing } from '../../src/academy/model';
import { describeTrace } from '../../src/school/reader/trace';

const skills: [RegExp, string][] = [
  [/^Куда идёт/, 'Шаг вверх или вниз'],
  [/^Сколько раз/, 'Счёт щипков'],
  [/^У которой/, 'Звук и пауза'],
  [/^Как изменилась/, 'Громкость'],
  [/^Где из четырёх/, 'Акцент'],
  [/^Даны /, 'Память высоты'],
  [/^В какой паре/, 'Расстояние между нотами'],
  [/^Какой интервал/, 'Интервалы в аккорде'],
  [/^Как движется/, 'Движение высоты'],
  [/^Откройте в разборе такт/, 'Сверка с нотами'],
];
const triples = 'Сравнение трёх дублей';
export const topics = [...skills.map(([, name]) => name), triples];
const orders = ['I → II → III', 'I → III → II', 'II → I → III', 'II → III → I', 'III → I → II', 'III → II → I'];
const quiz = (s: string) => s.replace(/^«[^»]+»\.\s*/, '');
const addClicks = new Set(['p75.20.q2', 'p97.3.q2']);

function describe(ref: string, index: number) {
  const [id, number, key] = ref.split('.');
  const chapter = Number(number);
  const book = editions.find((b) => b.id === id.toUpperCase())!;
  const work = workById(id)!;
  const unit = work.units[chapter - 1],
    task = unit.tasks[1],
    sheet = unit.sheets[2];
  const sources = audioIndex(work);
  const quizIndex = chapter * 2 - 1;
  const isSheet = key === 's3';
  assert(isSheet || key === 'q2', ref);
  const page =
    paginate(work).findIndex((p) =>
      isSheet
        ? p.kind === 'sheet' && p.sheet === sheet
        : p.kind === 'quiz' && p.index <= quizIndex && quizIndex < p.sub,
    ) + 1;
  assert(page > 2 && page <= book.pages, ref);
  const ask = isSheet ? sheet.ask : quiz(task.ask);
  const topic = isSheet ? triples : skills.find(([match]) => match.test(ask))?.[1];
  assert(topic, ref + ' ' + ask);
  let drawing: LineDrawing | undefined;
  let table: Extract<Figure, { kind: 'table' }> | undefined;
  if (isSheet) {
    assert(sheet.figure.kind === 'table' && sheet.audio.length === 3, ref);
    table = sheet.figure;
  } else if (ask.includes('такт В')) {
    const f = unit.sheets[0].figure;
    assert(f.kind === 'table' && f.drawing?.alt.includes('Такт В'), ref);
    drawing = f.drawing;
  }
  const choices = isSheet ? orders : task.choices.slice().sort((a, b) => a.localeCompare(b, 'ru'));
  const correct = isSheet ? sheet.answer.split('.')[0] : task.correct;
  const answer = choices.indexOf(correct);
  assert(answer >= 0 && new Set(choices).size === choices.length, ref);
  const clips = (isSheet ? sheet.audio : [task.ear!]).map((clip) => {
    const source = sources.find((row) => row.clip === clip)!;
    assert(source?.clip, ref);
    const name = source.code + '.wav';
    return {
      name,
      file: 'audio/' + id + '-' + name,
      api:
        '/api/editions/' +
        id +
        '/chapters/' +
        chapter +
        '/audio/' +
        (isSheet ? 'b' + Number(source.code.split('B')[1]) : 'q2') +
        '.wav',
      label: isSheet ? clip.label : 'Запись',
      lines: describeTrace(clip).parts.map((events) =>
        events.map((e) => [e.pitch, e.duration, e.emphasis].filter(Boolean).join(' · ')),
      ),
    };
  });
  const tick = addClicks.has(ref) ? clips[0].file.replace('.wav', '-click.wav') : undefined;
  return {
    ref,
    no: String(index + 1).padStart(3, '0'),
    id,
    book: book.title,
    chapter,
    page,
    chapterStart: book.facts!.starts![chapter - 1],
    title: unit.title,
    topic,
    link: '/read/' + book.slug + '/?chapter=' + chapter + (isSheet ? '&sheet=3' : '&task=2'),
    ask: ask.replace(
      'Откройте в разборе такт В без табулатуры. Сравните с записью по высотам и длительностям.',
      'Сравните такт В с записью. Проверьте высоту и длительность каждой ноты.',
    ),
    intro: isSheet ? sheet.intro : undefined,
    clue: isSheet ? sheet.walkthrough : undefined,
    drawing,
    table,
    choices,
    correct,
    answer,
    clips,
    tick,
    why: isSheet ? sheet.answer.slice(correct.length + 1).trim() : task.why,
    more: secondPasses[ref],
  };
}

export type Card = ReturnType<typeof describe>;
export function lessonCards() {
  const cards = Object.keys(secondPasses)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .map(describe);
  assert.equal(cards.length, earPacket.tasks);
  assert.equal(new Set(cards.map((c) => c.id)).size, earPacket.books);
  assert.equal(new Set(cards.map((c) => c.topic)).size, topics.length);
  assert.equal(new Set(cards.flatMap((c) => c.clips.map((a) => a.file))).size, earPacket.recordings);
  assert.equal(cards.filter((c) => c.tick).length, earPacket.clicks);
  return cards;
}
