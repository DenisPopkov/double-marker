import { note } from '../academy/model';
import { phraseBuffer } from '../music/sequence';
import { randomFrom } from '../score/studies';

export const majorSteps = [0, 2, 4, 5, 7, 9, 11];
export const minorSteps = [0, 2, 3, 5, 7, 8, 11];
export const naturalSteps = [0, 2, 3, 5, 7, 8, 10];

export function cadence(root: number, minor: boolean) {
  const third = root + (minor ? 3 : 4);
  return [
    [root, third, root + 7],
    [root - 5, root + 2, root + 5, root + 11],
    [root, third, root + 7, root + 12],
  ];
}
export type DegreeSet = { root: number; minor: boolean; steps: number[]; degrees: number[] };
export function degreeTrial(level: number, id: number) {
  const pick = randomFrom(id);
  const minor = level === 2 && pick([false, true]);
  const root = pick(minor ? [45, 47, 50, 52] : [43, 45, 48, 50, 52, 53]);
  const degrees = level === 0 ? [1, 3, 5] : [1, 2, 3, 4, 5, 6, 7];
  const steps = minor ? minorSteps : majorSteps;
  const names = degrees.map((n) => (minor && n === 7 ? '♯7' : String(n)));
  const tones = degrees.map((n) => root + 12 + steps[n - 1]);
  const answer = Array.from({ length: level === 2 ? 4 : 1 }, () => pick(degrees.map((_, i) => i)));
  const centre: DegreeSet = { root, minor, steps, degrees };
  const mode = minor ? 'гармонический минор, ♯7 — повышенная седьмая ступень от натурального ряда' : 'мажор';
  const prompt =
    'Прозвучат тоника, доминантсептаккорд и тоника. Лад — ' +
    mode +
    '. После паузы ' +
    (level === 2
      ? 'запишите четыре ступени по порядку. Звуки могут повторяться.'
      : 'определите ступень одиночного звука.');
  const clue =
    'Тоника — ' +
    note(root + 12) +
    '. ' +
    answer
      .map(
        (i) =>
          names[i] +
          ' = ' +
          note(tones[i], (!minor && root === 53) || (minor && root === 50 && degrees[i] === 6)),
      )
      .join(' → ') +
    '. В нотах показан только ответ. Пропойте его перед прослушиванием в новой тональности.';
  return { centre, names, tones, answer, prompt, clue };
}

export function degreeAudio(data: DegreeSet, entry: number[], bpm: number, rate: number, shift = 0) {
  const b = 60 / bpm,
    root = data.root + shift;
  const lead = cadence(root, data.minor).map((notes, i) => ({
    notes,
    start: i * b,
    length: b * (i === 2 ? 0.98 : 0.87),
    level: 0.64,
  }));
  const sequence = entry.map((i, k) => ({
    notes: [root + 12 + data.steps[data.degrees[i] - 1]],
    start: (4 + k * 0.5) * b,
    length: b * (entry.length === 1 ? 1 : 0.45),
  }));
  return phraseBuffer([...lead, ...sequence], (4 + Math.max(1, entry.length * 0.5) + 0.25) * b, rate);
}
