import { steelNote } from './steel';
import type { Guitar } from '../../src/music/rig';
import { clip, notes } from '../press/kit';
import type { Tone, Clip } from '../../src/academy/model';
import { playExample } from '../press/audio';
export const examples: Clip[] = [
  notes('Одиночные звуки', [45, 0, 52, 55, 0, 50, 47, 45], 2, 76),
  clip(
    'Квинты и остановки',
    [
      [40, 47],
      [40, 47],
      [],
      [43, 50],
      [45, 52],
      [],
      [45, 52],
      [43, 50],
      [40, 47],
      [],
      [40, 47],
      [],
      [38, 45],
      [43, 50],
      [],
      [40, 47],
    ].map((p, i): Tone => [p, 1, i % 4 === 0 ? 1.1 : 0.85]),
    82,
  ),
  notes('Разложенные созвучия', [45, 52, 60, 64, 60, 52, 55, 59, 48, 52, 55, 64, 62, 59, 55, 48], 1, 72),
];
export const rigAudio = (bank: Guitar, track: number) =>
  playExample(
    examples[track - 1],
    'both',
    examples[track - 1].bpm,
    0,
    bank === 'twelve' || bank === 'steel'
      ? (n, size, rate) => steelNote(n, size, rate, bank === 'twelve')
      : bank,
  );
