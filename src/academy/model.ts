// Public shape of a chapter. Solutions are evaluated by the local server or the stand-alone teaching worker.
export const startIds = ['p01', 'p02'] as const;
export const inStart = (id: string) => startIds.some((item) => item === id.toLowerCase());
export const standard = [40, 45, 50, 55, 59, 64];
export const dropD = [38, 45, 50, 55, 59, 64];
export const dadgad = [38, 45, 50, 55, 57, 62];
export const pitch = (string: number, fret: number, tuning = standard) => tuning[6 - string] + fret;
export function note(n: number, flats = false) {
  const letters = flats ? 'C D♭ D E♭ E F G♭ G A♭ A B♭ B' : 'C C♯ D D♯ E F F♯ G G♯ A A♯ B';
  return letters.split(' ')[n % 12] + (Math.floor(n / 12) - 1);
}
export type Point = [string: number, fret: number];
export type Beat = [string: number, fret: number, duration: number, mark?: string]; // in eighth notes, string 0 is silence
export type LineDrawing = {
  alt: string;
  // The printed bar can intentionally differ from the recording in a listening quiz.
  reading?: {
    meter: string;
    keySigns?: string;
    events: {
      midi: number | null;
      eighths: number;
      sign?: '♯' | '♮' | '♭';
      flat?: boolean;
      tied?: boolean;
    }[];
  };
  paths: [string, number, number?, number?][];
  labels: [number, number, string, number?][];
};
export type Figure =
  | { kind: 'map'; name: string; points: Point[]; tuning: number[]; max: number; paired?: boolean }
  | { kind: 'grips'; name: string; chords: { name: string; shape: string; tones: string }[] }
  | {
      kind: 'bar';
      name: string;
      left?: (number | null)[];
      palm?: boolean[];
      strokes?: (import('./strokes').Stroke | null)[];
      beats: Beat[];
      meter: string;
      accents: number[];
      tuning: number[];
    }
  | { kind: 'wheel'; name: string; from: number; to: number; keys: string[] }
  | { kind: 'table'; name: string; cols: string[]; rows: string[][]; drawing?: LineDrawing };
export function countAt(time: number, meter: string) {
  if (meter === '6/8') return ['1', 'и', 'а', '2', 'и', 'а'][time];
  if (meter.endsWith('/8')) return time % 1 ? 'и' : String(time + 1);
  const sub = time % 2;
  return sub ? ['', 'е', 'и', 'а'][sub * 2] : String(time / 2 + 1);
}
// Leave room for coincident attacks when the two stems meet in Web Audio.
export const duetGain = 0.8;
export type PitchMove = {
  /** Continue into the following written note on the same string, without a second pluck. */
  carry?: boolean;
  swing?: number;
  kind: 'hammer' | 'pull' | 'slide' | 'glide' | 'bend' | 'release' | 'vibrato';
  to: number;
};
export type Tone = [
  notes: number[],
  length: number,
  accent?: number,
  colour?:
    | 'plain'
    | 'tap'
    | 'muted'
    | 'overdrive'
    | import('../music/partials').PartialMark
    | import('../music/body').BodyMark,
  motion?: PitchMove,
];
export type Clip = {
  rhythmSection?: { chapter: number; isolated: boolean };
  reference?: ['partial' | 'pair' | 'phase' | 'pitch' | 'upper' | 'sense' | 'pick' | 'decay', number];
  sourceBank?: 'direct' | 'nylon' | 'electric';
  process?: import('../../server/press/study-effects').StudyProcess;
  label: string;
  events: Tone[];
  bpm: number;
  beat?: number;
  second?: Tone[];
};
export type Task = { ask: string; choices: string[]; ear: boolean; steps: number };
export type Recording = {
  label: string;
  seconds: number;
  duet: boolean;
  bpm: number;
  durations: number[];
  markers?: number[];
  grouping?: { meter: string; accents: number[] };
};
export type Variation = {
  title: string;
  task: string;
  controls: { name: string; values: string[] }[];
  outcomes: { text: string; right?: boolean; answer?: string; diagram?: Figure }[];
};
export type Lab = {
  variation?: Variation;
  figure: Figure;
  audio: Recording[];
  formulas?: string[];
  reference?: Point;
};
export type VideoTip = {
  author: string;
  duration: string;
  subject: string;
  start?: number;
  time?: string;
  ref: string;
  before: string;
  after: string;
  platform?: 'YouTube';
};
// Extra pages form part of the same chapter in the reader and in print.
export type StudySheet<T = Recording> = {
  title: string;
  section: string;
  intro: string;
  figure: Figure;
  second?: Figure;
  walkthrough: string;
  ask: string;
  answer: string;
  audio: T[];
  // Only a paper answer space is left blank. The web reader can reveal the check individually.
  blank?: boolean;
  blind?: boolean;
  journal?: number;
  dictation?: 8 | 16;
  placement?: 'opening' | 'practice' | 'key' | 'end';
};
export type LessonUnit = {
  project?: import('../school/notebook-model').StudyProject;
  sheets: (Omit<StudySheet, 'answer'> & { levels?: string[] })[];
  video?: VideoTip;
  title: string;
  prose: string[];
  figure: Figure;
  example: string;
  tryIt: string;
  audio: Recording[];
  lab?: Lab;
  tasks: Task[];
};
export type Chapter = { id: string; index: number; count: number; unit: LessonUnit };
export type Extension = { title: string; action: string; check: string };
export type EarTrace = Pick<Clip, 'bpm' | 'events' | 'second' | 'beat'>;
export type Answer = {
  right: boolean;
  correct: string;
  why: string;
  hints?: string[];
  trace?: EarTrace;
  extra?: Extension;
};
export type ReaderPage = {
  title: string;
  chapter: number;
  task?: number;
  leaf?: number;
  day?: number;
  codes?: string[];
  questions?: [number, number];
  printOnly?: boolean;
};
export type BookDetails = {
  voice?: import('../school/reader/listening').Voice;
  id: string;
  title: string;
  slug: string;
  question: string;
  goal: string;
  requires: string;
  contents: string[];
  series: string;
  tool: string;
  tasks: number;
  starts?: number[];
  sheets?: number;
  tracks?: number;
  audioBytes?: number;
  paperBytes?: number;
  paper?: ReaderPage[];
  library?: ReturnType<typeof import('../school/atlas/links').chapterLinks>[];
  videoLessons?: Record<number, { href: string; title: string; number: number }>;
  inAtlas?: { href: string; title: string };
  revision?: number;
  pages: number;
  bytes: number;
  previewBytes: number;
};
export function fingering(shape: string) {
  return shape.includes('-') ? shape.split('-') : [...shape];
}
export function tones(shape: string) {
  return fingering(shape).flatMap((s, i) => (s === 'x' ? [] : [standard[i] + Number(s)]));
}
export function seconds(clip: Clip) {
  return (clip.events.reduce((length, [, duration]) => length + duration, 0) * 30) / clip.bpm;
}

export type ListeningResult = { rhythm: number[]; pitch: number[]; unnamed: number[] };
export const symbolsByPitch = Array.from({ length: 49 }, (_, i) => i + 36).flatMap((n) => [
  ...new Set([note(n), note(n, true)]),
]);
export const earPalette = ['●', '—', '○', ...symbolsByPitch];
export type AtlasCard = {
  root: string;
  symbol: string;
  family: string;
  section: number;
  leaf: number;
  item: number;
  position: number;
  last: number;
  bass: number;
  melody: number;
  shape: string;
  page: number;
};
