import { draw, label, path, dot, type PlateMaker } from './plots';
import { pitched, take, type Score } from './score';
import { note, type Tone } from '../../../../src/academy/model';
import { cadence, majorSteps, naturalSteps } from '../../../../src/performance/degrees';
import { task } from '../../kit';

// Tonic for each dictation. Lower-case letters identify minor.
const tonics = 'C G D C F G C a e d C F C a C G D G G G'.split(' ');
const bases: Record<string, number> = { C: 48, G: 43, D: 50, F: 53, a: 45, e: 52, d: 50 };
function centre(k: number) {
  const name = tonics[k - 1],
    root = bases[name],
    minor = name === name.toLowerCase();
  const scale = minor ? naturalSteps : majorSteps;
  const describe = (n: number) => {
    const tone = (n - root + 120) % 12;
    const degree = scale.indexOf(tone);
    if (degree >= 0) return String(1 + degree);
    if (minor && tone === 11) return '♯7';
    if (tone === 6) return '♯4';
    if (tone === 1) return '♯1';
    if (tone === 3) return '♭3';
    throw Error('Знак в главе ' + k + ': ' + tone);
  };
  const spelling = (n: number) => note(n, (name === 'F' || name === 'd') && n % 12 === 10);
  return { root, minor, describe, spelling };
}
export const functionsEar: PlateMaker = (chapter, a) => {
  const { root, minor, describe, spelling } = centre(chapter);
  const notes = pitched(a);
  const d = draw(
    'Мотив А в тональности ' +
      note(root).slice(0, -1) +
      (minor ? ' минор. ' : ' мажор. ') +
      notes.map((n) => spelling(n.m) + ' — ступень ' + describe(n.m) + ', восьмых ' + n.len).join('. ') +
      '.',
  );
  const min = Math.min(...notes.map((n) => n.m)),
    max = Math.max(...notes.map((n) => n.m));
  const step = 570 / a.ticks;
  const y = (m: number) => 100 - ((m - min) * 52) / Math.max(1, max - min);
  path(d, 'M65 120H640', 8, 6, 1);
  label(d, 33, 21, 'Нота');
  label(d, 33, 78, 'Ст.');
  label(d, 33, 143, 'Счёт');
  notes.forEach(({ m, tick, len }, i) => {
    const x = 65 + step * (tick + len / 2),
      p = notes[i - 1];
    if (p) path(d, 'M' + (65 + step * (p.tick + p.len / 2)) + ' ' + y(p.m) + 'L' + x + ' ' + y(m), 8);
  });
  notes.forEach(({ m, tick, len }) => {
    const x = 65 + step * (tick + len / 2),
      n = describe(m);
    path(d, 'M' + (65 + step * tick + 3) + ' 120h' + (step * len - 6), n === '1' ? 2 : 1, 6, 4);
    dot(d, x, y(m), n.length > 1 ? 18 : 14, n === '1' ? 2 : 1, n === '1' ? 4 : 3);
    label(d, x, y(m), n, n === '1' ? 2 : 1);
    label(d, x, 21, spelling(m));
    label(d, x, 143, String(tick + 1) + (len > 1 ? '–' + String(tick + len) : ''));
  });
  return d;
};

// A second question entirely by ear. The melody after the gap is new in every chapter.
const quizzes = [
  '1 3 5',
  '55 51 11',
  '35 53 15',
  '313 513 315',
  '21 31 71',
  '43 42 53',
  '71 21 72',
  '7R1 R71 211',
  '231 251 321',
  '65 45 35',
  '4X5 455 X45',
  '465 456 645',
  '315 135 351',
  '2R1 271 231',
  '573 571 576',
  'X54 454 545',
  '3521 5231 5322',
  '1253 1235 1352',
  '6413 6423 4613',
  '2371 3217 3171',
];
export function keyCheck(chapter: number, title: string, a: Score) {
  const { root, minor, spelling } = centre(chapter);
  const target = quizzes[chapter - 1].split(' ');
  const steps = minor ? naturalSteps : majorSteps;
  const pattern = (s: string) =>
    [...s].map((letter) => (letter === 'X' ? '♯4' : letter === 'R' ? '♯7' : letter)).join('–');
  const opts = target.map(pattern);
  const line = [...target[0]].map((ch) => root + 12 + (ch === 'X' ? 6 : ch === 'R' ? 11 : steps[+ch - 1]));
  // Put the leading tone under tonic when it leads up a semitone.
  line.forEach((n, i) => {
    if (n === root + 23 && line[i + 1] === root + 12) line[i] -= 12;
  });
  if (chapter === 8) line[0] -= 12;
  const frame: Tone[] = cadence(root, minor).map((notes) => [notes, 2, 0.73]);
  const sounds: Tone[] = line.map((n, i) => [[n], i === line.length - 1 ? 3 : 2]);
  const ear = take(a, 'Ступени после паузы', [...frame, [[], 2], ...sounds]);
  const ask =
    '«' +
    title +
    '». Слышны три аккорда и пауза. ' +
    (line.length === 1 ? 'Какая ступень звучит в конце?' : 'Какой порядок ступеней после паузы?');
  const why =
    'Тоника — ' +
    spelling(root + 12) +
    (minor ? ', минор. ' : ', мажор. ') +
    line.map((n, i) => spelling(n) + ' = ' + pattern(target[0][i])).join(', ') +
    '. ' +
    (line.length > 1
      ? 'Пропойте этот ход и вернитесь к тонике.'
      : 'Сравните одиночный звук с верхом третьего аккорда.');
  return task(ask, opts.join('|'), why, ear);
}
