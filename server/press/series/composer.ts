import { note } from '../../../src/academy/model';
import { line, section, unit, page, task, soundtrack, table, clip, pitch, type Figure } from './author';
type Passage = [title: string, score: string, intro: string, cue: string, ask: string, check: string];
type Cut = [
  title: string,
  situation: string,
  change: string,
  keep: string,
  cue: string,
  experiment: string,
  check: string,
];
type Question = [prompt: string, answers: string, reason: string];
type Score = Extract<Figure, { kind: 'bar' }>;
function score(pass: Passage, bpm: number, meter: string, accent: number[]) {
  const [title, tokens] = pass;
  const f = line(title, tokens.replace(/\b([1-6])(\d{1,2})\b/g, '$1/$2'), meter, accent) as Score;
  const phrase = soundtrack(f)[0];
  const sound = clip(title, phrase.events, bpm);
  const notes = f.beats.flatMap(([s, n]) => (s ? [pitch(s, n)] : []));
  if (!notes.length) throw Error('Нет нот ' + title);
  const high = Math.max(...notes);
  const low = Math.min(...notes);
  const span = low === high ? note(low) : note(low) + ' – ' + note(high);
  const reference = f.beats
    .map(([s, n, d]) => (s ? note(pitch(s, n)) : 'пауза') + ' (' + String(d).replace('.', ',') + ')')
    .join(' · ');
  return { f, sound, notes, span, start: notes[0], end: notes.at(-1)!, reference };
}
type Part = ReturnType<typeof score>;
function sketch(piece: Passage, a: Part, i: number, bpm: number, audio = a.sound) {
  const [title, , intro, cue, ask, check] = piece;
  return page(
    ['Первый эскиз', 'Ответ и развитие', 'Слой под ответом'][i],
    title,
    intro,
    a.f,
    cue + ' ' + bpm + ' BPM · Длины в восьмых · ' + a.reference + '.',
    ask,
    check,
    [audio],
  );
}
export function scene(
  title: string,
  premise: string,
  reason: string,
  axis: string,
  write: string,
  bpm: number,
  draft: Passage,
  answer: Passage,
  partner: Passage,
  cut: Cut,
  q1: Question,
  q2: Question,
  meter = '4/4',
  accents = meter === '6/8' ? [0, 3] : [0, 4],
) {
  const a = score(draft, bpm, meter, accents),
    b = score(answer, bpm, meter, accents),
    bass = score(partner, bpm, meter, accents);
  const duet = clip('Ответ с нижним голосом', b.sound.events, bpm, bass.sound.events);
  const compare = clip('Эскиз и ответ', [...a.sound.events, ...b.sound.events], bpm);
  const chart = table(
    'Партитура мастерской · ' + meter + ' · ' + bpm + ' BPM',
    'Слой|Диапазон|Атак|Вход|Финиш',
    ...[a, b, bass].map((v, i) =>
      [['Эскиз', 'Ответ', 'Опора'][i], v.span, v.notes.length, note(v.start), note(v.end)].join('|'),
    ),
  );
  const [heading, caseText, swap, keep, cue, experiment, rubric] = cut;
  const pulse = meter === '6/8' ? 'Шесть восьмых в двух группах' : 'Четыре четверти в такте';
  const mixer = table(
    'Лист решений',
    'Контроль|Ограничение',
    'Пульс|' + pulse,
    'Измените|' + swap,
    'Оставьте|' + keep,
    'Партия|' + answer[0],
  );
  const listen = page('Авторская редактура', heading, caseText, mixer, cue, experiment, rubric);
  return section(
    unit(title, premise, reason, chart, axis, write, task(...q1), task(...q2), [compare]),
    sketch(draft, a, 0, bpm),
    sketch(answer, b, 1, bpm),
    sketch(partner, bass, 2, bpm, duet),
    listen,
  );
}
