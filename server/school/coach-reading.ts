import type { ChapterRef } from '../../src/school/coach/types';
import { lessonItem } from '../../src/data/studies';

// Printed pages are calculated at runtime. These are editorial references
// by volume and chapter, so re-pagination doesn't break the links.
export function chapterRef(ref: string): ChapterRef {
  const [book, n] = ref.split('.');
  return { book: 'p' + book.padStart(2, '0'), chapter: Number(n) };
}
const lessons: Record<string, string[]> = {
  sound: ['49.1', '49.12', '49.3', '49.12', '49.9', '47.4', '49.7', '49.5', '49.6', '49.2'],
  guitars: ['50.1', '1.1', '50.7', '48.2', '48.1', '50.15', '50.16', '40.1', '41.1', '24.1'],
  hands: ['24.4', '24.4', '51.3', '51.13', '51.11', '24.14', '51.9', '47.13', '25.8', '51.12'],
  rhythm: ['2.1', '2.2', '2.2', '2.7', '2.5', '2.3', '36.5', '17.6', '7.6', '7.7'],
  notes: ['39.1', '24.3', '1.6', '1.4', '5.1', '4.4', '5.2', '6.9', '24.8', '6.3'],
  harmony: ['100.9', '100.9', '3.7', '100.11', '100.12', '100.14', '17.9', '6.4', '100.13', '17.2'],
  cables: ['25.2', '48.7', '80.3', '85.4', '85.2', '48.27', '45.6', '48.7', '79.13', '48.8'],
  amps: ['48.10', '81.1', '48.28', '25.4', '80.6', '48.13', '80.7', '82.13', '80.14', '82.6'],
  pedals: ['85.7', '48.12', '48.12', '48.14', '48.16', '48.18', '48.19', '48.15', '85.15', '84.3'],
  processors: ['48.22', '48.24', '84.4', '48.25', '45.9', '45.8', '45.12', '45.11', '48.24', '84.15'],
};
export function lessonChapter(id: string) {
  const lesson = lessonItem(id);
  if (!lesson) return;
  if ('chapter' in lesson) return { book: lesson.topic.id, chapter: lesson.chapter };
  const link = lessons[lesson.topic.id]?.[lesson.position - 1];
  if (link) return chapterRef(link);
}
export const monthReading = [
  '24.4',
  '1.2',
  '2.3',
  '24.1',
  '24.3',
  '49.5',
  '51.3',
  '51.11',
  '24.14',
  '24.8',
  '2.2',
  '24.8',
  '36.1',
  '24.11',
  '47.4',
  '47.5',
  '47.3',
  '27.1',
  '27.3',
  '24.10',
  '36.14',
  '24.15',
  '42.9',
  '42.1',
  '42.16',
  '42.17',
  '43.7',
  '45.1',
  '56.4',
  '56.18',
];
export const issueReading: Record<string, string> = {
  buzz: '47.13',
  neighbor: '51.10',
  miss: '51.12',
  rest: '2.3',
  pick: '36.3',
  mute: '25.8',
  slide: '30.8',
  bend: '38.1',
  pull: '37.3',
  change: '24.8',
  barre: '27.1',
  bass: '6.3',
  capo: '11.1',
  pulse: '7.12',
  sync: '7.6',
  triplet: '7.4',
  sing: '24.15',
  octave: '1.3',
  interval: '4.4',
  tune: '24.3',
  color: '100.3',
  silence: '48.27',
  hum: '85.12',
  gain: '25.4',
  'pedal-silent': '85.16',
  gate: '48.15',
  delay: '48.18',
  wash: '48.19',
  mod: '48.16',
  drive: '48.12',
  input: '45.6',
  latency: '45.11',
  double: '45.12',
  clip: '45.8',
  buffer: '45.11',
  cabinet: '84.4',
};
export const firstReading: Record<string, string> = {
  'Почему слышно струну': '49.2',
  'Головка, гриф и корпус': '50.1',
  'Первый щипок': '49.1',
  'Как настроить шесть струн': '24.3',
  'Гитара и ведущая рука': '51.1',
  'Откуда считать струны': '1.1',
};
export const termReading: Record<string, string> = {
  Медиатор: '51.11',
  Щипок: '49.1',
  Лад: '50.4',
  Струна: '50.1',
  Баррэ: '27.1',
  Аппликатура: '5.7',
  Октава: '1.3',
  Унисон: '1.2',
  Полутон: '1.6',
  'Целый тон': '38.4',
  Интервал: '4.1',
  Табулатура: '2.2',
  Тембр: '49.11',
  Тюнер: '24.3',
};
