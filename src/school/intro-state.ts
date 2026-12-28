import { formatNote, noteAt } from '../music/guitar';
import type { SoundOption } from '../music/strings';

export const introKey = 'dm.intro.v1';
export const instruments = {
  acoustic: 'Акустика',
  electric: 'Электрогитара',
  none: 'Без гитары',
};
export type Instrument = keyof typeof instruments;
export const stages = [
  { name: 'Инструмент', minutes: 1 },
  { name: 'Посадка', minutes: 2 },
  { name: 'Медиатор', minutes: 3 },
  { name: 'Настройка', minutes: 4 },
  { name: 'Чистый звук', minutes: 3 },
  { name: 'Проверка', minutes: 2 },
] as const;
export const openStrings = [6, 5, 4, 3, 2, 1].map((string) => {
  const { midi } = noteAt(string, 0);
  const pitch = formatNote(midi);
  const name = formatNote(midi, 'ru', 'sharp', false).toLowerCase();
  const tone: SoundOption = { label: 'Струна ' + string + ' ' + pitch + ', ' + name, midi, colour: 'plain' };
  return { string, name, pitch, tone };
});
export const twoNotes: SoundOption[] = [
  { label: 'Пятая открытая', midi: noteAt(5, 0).midi, colour: 'round' },
  { label: 'Шестая, пятый лад', midi: noteAt(6, 5).midi, colour: 'bright' },
];
export type IntroState = {
  instrument: Instrument;
  left: boolean;
  step: number;
  heard: number[];
  done: boolean;
  completedWith?: Instrument;
};

function isInstrument(value: unknown): value is Instrument {
  return typeof value === 'string' && Object.hasOwn(instruments, value);
}

export function readIntro(): IntroState {
  const initial: IntroState = { instrument: 'acoustic', left: false, step: 0, heard: [], done: false };
  try {
    const raw = JSON.parse(localStorage.getItem(introKey) || 'null');
    if (!raw || typeof raw !== 'object') return initial;
    const done = raw.done === true && isInstrument(raw.completedWith);
    return {
      instrument: isInstrument(raw.instrument) ? raw.instrument : initial.instrument,
      left: raw.left === true,
      step: Number.isInteger(raw.step) && raw.step >= 0 && raw.step < stages.length ? raw.step : 0,
      heard: Array.isArray(raw.heard)
        ? openStrings.map(({ string }) => string).filter((n) => raw.heard.includes(n))
        : [],
      done,
      completedWith: done ? raw.completedWith : undefined,
    };
  } catch {
    return initial;
  }
}

export function saveIntro(data: IntroState) {
  try {
    localStorage.setItem(introKey, JSON.stringify(data));
  } catch {
    return false;
  }
  window.dispatchEvent(new CustomEvent('dm:intro', { detail: data }));
  return true;
}

export function finishIntro(data: IntroState): IntroState {
  // A listening replay never overwrites a completed hands-on trial.
  const completedWith = data.instrument === 'none' ? (data.completedWith ?? 'none') : data.instrument;
  return { ...data, done: true, completedWith, step: 0, heard: [] };
}
