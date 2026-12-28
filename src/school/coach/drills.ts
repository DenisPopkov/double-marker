import { note } from '../../academy/model';
import type { Guide } from './types';

export const levels = ['С нуля', 'С практикой', 'Углублённо'];
export function levelOf(level: number) {
  return level < 1 ? 0 : level < 3 ? 1 : 2;
}
export function parts(marked: string) {
  const [before, word, after] = marked.split(/[\[\]]/);
  return { before, word, after, plain: before + word + after };
}
const quantities = [
  'ноль',
  'один|одна|одну|одной|одного',
  'два|две|двух',
  'три|трёх',
  'четыре|четырёх',
  'пять|пяти',
  'шесть|шести',
  'семь|семи',
  'восемь|восьми',
  'девять',
  'десять',
  'одиннадцать',
  'двенадцать',
  'тринадцать',
  'четырнадцать',
  'пятнадцать',
  'шестнадцать',
];
const numbers = new Map(
  quantities.flatMap((s, n) =>
    s
      .replaceAll('ё', 'е')
      .split('|')
      .map((word) => [word, String(n)] as const),
  ),
);
export function normalizeRecall(s: string) {
  return s
    .normalize('NFKC')
    .trim()
    .toLocaleLowerCase('ru')
    .replace(/ё/g, 'е')
    .replace(/[–−—‑]/g, '-')
    .replaceAll('♯', '#')
    .replaceAll('♭', 'b')
    .replaceAll(',', '.')
    .replace(/[!?.,»”]+$/, '')
    .replace(/[«„“”"']/g, '')
    .trim()
    .split(/\s+/)
    .map((w) => numbers.get(w) ?? w)
    .join(' ');
}
export function hintFor(word: string) {
  const masked = word
    .split(' ')
    .map((x) => x[0] + '·'.repeat(Math.max(0, x.length - 1)))
    .join(' ');
  return masked === word ? 'Короткий ответ из одного знака.' : 'Первые знаки и длина слов — ' + masked;
}

// Two isolated pitches, never a transcription. Anchor the generated interval to
// one of the pitches from this lesson. Keep all examples in a comfortable register.
export function earRound(guide: Guide, level: number, round: number) {
  const seed = Number(guide.book.slice(1)) * 43 + guide.chapter * 23;
  const anchors = guide.pitches;
  const start = anchors[(round + seed) % anchors.length] ?? 57;
  const offset = [
    [5, 7, 0, -5, -7, 12, -12, 0],
    [2, 3, 4, 5, 7, 9, 12],
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  ][level];
  const distance = offset[(seed + round * 5) % offset.length];
  const shift = level > 0 && (seed + round) % 2 ? -distance : distance;
  const motion = start + shift < 26 || start + shift > 97 ? -shift : shift;
  const end = start + motion;
  const points = [start, end];
  const answer =
    level === 0
      ? end === start
        ? 'Та же высота'
        : end > start
          ? 'Выше'
          : 'Ниже'
      : level === 1
        ? String(Math.abs(motion))
        : note(end);
  // Choose other pitches independently of the correct answer's position.
  // The midpoint of the visible numbers must not reveal the solution.
  const alternatives = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((n) => n !== Math.abs(motion));
  const distractor = (n: number) => alternatives[(seed + (round + n) * 7) % alternatives.length];
  const choices =
    level === 0
      ? ['Ниже', 'Та же высота', 'Выше']
      : level === 1
        ? [Math.abs(motion), distractor(0), distractor(1)].map(String)
        : [end, ...[0, 1, 2].map((i) => start + Math.sign(motion) * distractor(i))].map((n) => note(n));
  // A fixed middle button would give the interval away on every trial.
  if (level > 0) {
    let entropy = seed + round * 43;
    for (let i = choices.length - 1; i > 0; i--) {
      entropy = (entropy * 48271) % 2147483647;
      const k = entropy % (i + 1);
      [choices[i], choices[k]] = [choices[k], choices[i]];
    }
  }
  const question =
    level === 0
      ? 'Куда переместился второй звук?'
      : level === 1
        ? 'Сколько полутонов между звуками?'
        : 'Начальная нота ' + note(start) + '. Какая нота прозвучала второй?';
  const explanation =
    note(start) +
    ' → ' +
    note(end) +
    '. ' +
    (motion === 0
      ? 'Звуки совпали по высоте. Это унисон.'
      : 'Разница в полутонах — ' + Math.abs(motion) + '. Второй звук ' + (motion > 0 ? 'выше.' : 'ниже.'));
  return { question, points, choices, answer, explanation };
}
export function scramble(marked: string, round: number) {
  const { plain } = parts(marked);
  const sentences = plain.split(/(?<=[.!?])\s+/).filter((s) => s.split(/\s+/).length >= 4);
  const sentence = sentences[round % sentences.length] ?? plain;
  const tokens = sentence.split(/\s+/);
  const size = Math.max(1, Math.ceil(tokens.length / 7));
  const target = Array.from({ length: Math.ceil(tokens.length / size) }, (_, i) =>
    tokens.slice(i * size, (i + 1) * size).join(' '),
  );
  const pool = target.map((label, id) => ({ label, id }));
  let index = round + 13 * plain.length;
  for (let i = pool.length - 1; i > 0; i--) {
    index = (index * 16807) % 2147483647;
    const j = index % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  if (pool.every((x, i) => x.label === target[i])) pool.push(pool.shift()!);
  return { target, pool, sentence };
}
