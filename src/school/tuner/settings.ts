import { formatNote } from '../../music/guitar';
import { tunings } from '../../music/string-catalog';
import { cents, frequency, nearestMidi } from './pitch';

export const modes = { tuner: 'Тюнер', accuracy: 'Точность ноты', bend: 'Бенд', stability: 'Стабильность' };
export type Mode = keyof typeof modes;
export const counts = [4, 6, 7, 8] as const;
export type Count = (typeof counts)[number];
const bass = [
  { name: 'Ми стандарт', pitches: [43, 38, 33, 28] },
  { name: 'Ниже на полтона', pitches: [42, 37, 32, 27] },
  { name: 'Ре стандарт', pitches: [41, 36, 31, 26] },
  { name: 'Дроп ре', pitches: [43, 38, 33, 26] },
];
const banks = { 4: bass, 6: tunings(6), 7: tunings(7), 8: tunings(8) };
export const presets = (count: Count) => banks[count];

export type Settings = {
  mode: Mode;
  count: Count;
  preset: number;
  string: number;
  auto: boolean;
  fret: number;
  interval: number;
  hold: number;
  a4: number;
  tolerance: number;
};
export const initial: Settings = {
  mode: 'tuner',
  count: 6,
  preset: 0,
  string: 5,
  auto: true,
  fret: 0,
  interval: 1,
  hold: 2,
  a4: 440,
  tolerance: 5,
};
export function chooseMode(config: Settings, mode: Mode): Settings {
  if (config.mode === mode) return config;
  return {
    ...config,
    mode,
    tolerance: mode === 'tuner' ? 5 : 10,
    auto: mode === 'tuner',
    fret: mode === 'tuner' ? 0 : mode === 'bend' ? 7 : 5,
    string: config.count === 4 ? 1 : mode === 'tuner' ? 5 : 3,
  };
}
export const isMode = (s: string | null): s is Mode => !!s && Object.hasOwn(modes, s);
export const preset = (s: Settings) => presets(s.count)[s.preset]!;
export type Target = { string: number; fret: number; start: number; midi: number; startHz: number; hz: number };
export function target(s: Settings, hz?: number): Target {
  const open = preset(s).pitches;
  let string = s.string;
  if (s.mode === 'tuner' && s.auto && hz && hz > 0) {
    let smallest = Infinity;
    open.forEach((m, i) => {
      const d = Math.abs(cents(hz, frequency(m, s.a4)));
      if (d < smallest) {
        smallest = d;
        string = i + 1;
      }
    });
  }
  const fret = s.mode === 'tuner' ? 0 : s.fret;
  const start = open[string - 1]! + fret;
  const midi = start + (s.mode === 'bend' ? s.interval : 0);
  return { string, fret, start, midi, hz: frequency(midi, s.a4), startHz: frequency(start, s.a4) };
}
export function decimal(x: number, places = 1) {
  return Number(x.toFixed(places)).toString().replace('.', ',').replace('-', '−');
}
export function signed(c: number, places = 0) {
  const shown = decimal(c, places);
  return (c > 0 && shown !== '0' ? '+' : '') + shown;
}
export const note = (midi: number) => formatNote(midi);
export const detected = (hz: number, s: Settings) => note(nearestMidi(hz, s.a4));
export const ruNote = (midi: number) => formatNote(midi, 'ru', 'sharp', false).toLowerCase();
export function targetName(t: Target) {
  return t.start === t.midi ? note(t.midi) : note(t.start) + ' → ' + note(t.midi);
}
export function instruction(s: Settings, t: Target) {
  const where = s.fret ? 'лад ' + t.fret : 'открытая';
  switch (s.mode) {
    case 'tuner':
      return s.auto
        ? 'Сыграйте одну открытую струну, заглушив соседние. Тюнер подберёт ближайшую ноту вашего строя.'
        : 'Сыграйте открытую струну № ' +
            t.string +
            ' и дайте ей прозвучать около секунды. Следите за стрелкой после атаки.';
    case 'accuracy':
      return (
        'Струна № ' +
        t.string +
        ', ' +
        where +
        '. Сравните с эталоном и удержите ноту секунду. Не добавляйте вибрато.'
      );
    case 'stability':
      return (
        'Струна № ' +
        t.string +
        ', ' +
        where +
        '. Удерживайте одну ровную ноту ' +
        s.hold +
        ' с без повторного щипка. Измеряем колебания высоты, громкость может убывать.'
      );
    case 'bend':
      return (
        'Струна № ' +
        t.string +
        ', лад ' +
        t.fret +
        '. Сначала дайте ноте прозвучать полсекунды. Плавно подтяните её до высоты лада ' +
        (t.fret + s.interval) +
        ' и задержитесь там ещё на полсекунды.'
      );
  }
}
