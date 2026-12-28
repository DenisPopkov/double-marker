import { section, unit, task, soundtrack, clip, type Clip, type Leaf } from './author';
import { study, phrase, type Drill } from './group';
type Check = [question: string, answers: string, why: string];
type Score = [label: string, score: string, bpm: number, second?: string];
export type Scene = Drill | Leaf;
export function workshop(...labels: string[]) {
  return function lab(
    title: string,
    idea: string,
    reason: string,
    example: string,
    assignment: string,
    score: Score,
    q: Check,
    r: Check,
    ...cards: Scene[]
  ) {
    if (cards.length !== labels.length) throw Error('Число листов ' + title + ' ' + cards.length);
    const [label, notes, tempo, second] = score;
    const tab = phrase(label, notes);
    const audio: Clip = clip(
      label,
      soundtrack(tab)[0].events,
      tempo,
      second ? soundtrack(phrase('Опора', second))[0].events : undefined,
    );
    return section(
      unit(title, idea, reason, tab, example, assignment, task(...q), task(...r), [audio]),
      ...cards.map((card, i) => (Array.isArray(card) ? study(labels[i], card) : card)),
    );
  };
}

import type { StudyProcess } from '../study-effects';
/** Render both versions from the same MIDI event stream on the server. */
export function compare(
  card: Drill,
  notes: string,
  bpm: number,
  changed: StudyProcess,
  labels: [string, string],
  baseline?: StudyProcess,
): Leaf {
  const sheet = study('Сравнение на слух', card);
  const tab = phrase(card[0], notes);
  if (tab.beats.reduce((s, b) => s + b[2], 0) !== 8) throw Error('Нужен один такт 4/4 в ' + card[0]);
  const base = soundtrack(tab)[0].events;
  sheet.audio = [
    { ...clip('А · ' + labels[0], base, bpm), process: baseline },
    { ...clip('Б · ' + labels[1], base, bpm), process: changed },
  ];
  for (const track of sheet.audio) track.sourceBank = 'direct';
  return sheet;
}
