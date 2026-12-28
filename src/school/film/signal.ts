import type { Chart } from '../../score/model';
import { pitch } from '../../academy/model';
import { renderPluck } from '../../music/strings';

export const fps = 24,
  frames = 576,
  rate = 24000,
  samples = rate / fps;
export const shots = [
  [0, 'Синий час над молом'],
  [18, 'Появляется катер'],
  [99, 'Загорается огонь на рубке'],
  [144, 'Круглое окно башни'],
  [180, 'За стеклом движется тень'],
  [216, 'Фонарь под жалюзи'],
  [288, 'Катер приближается'],
  [360, 'Открывается фонарь'],
  [432, 'Маяк над морем'],
  [441, 'Загорается свет маяка'],
  [504, 'Катер в луче'],
  [558, 'Чёрное поле'],
] as const;
export const atFrame = (f: number) => shots.findLast(([at]) => at <= f)![1];
export const timecode = (frame: number) =>
  '00:00:' + String(Math.floor(frame / fps)).padStart(2, '0') + ':' + String(frame % fps).padStart(2, '0');
export function attacks(score: Chart, track: number) {
  if (score.meter !== '4/4' || score.tempo !== 80 || score.tracks[track]?.bars.length !== 8)
    throw Error('Нужны восемь тактов сцены');
  const part = score.tracks[track];
  return part.bars.flatMap((bar, i) =>
    bar.flatMap((c) =>
      c.fingers.map(([string, fret]) => {
        const start = 72 * i + c.at * 4.5,
          end = start + c.len * 4.5;
        if (!Number.isInteger(start) || !Number.isInteger(end)) throw Error('Проверьте синхронизацию');
        return { start, end, midi: pitch(string, fret, part.tuning) };
      }),
    ),
  );
}
// Both stems run on the same clock as the picture. Always preserve leading/trailing silence.
export function stem(score: Chart, track: number) {
  const pcm = new Float32Array(samples * frames);
  for (const { start, end, midi } of attacks(score, track)) {
    const src = renderPluck({ midi, label: '', colour: track ? 'round' : 'plain' }, rate, 2);
    const duration = (end - start) * samples;
    for (let i = 0; i < Math.min(src.length, duration); i++)
      pcm[start * samples + i] +=
        src[i] * (track ? 0.39 : 0.54) * Math.min(1, i / 22, (duration - 1 - i) / 256);
  }
  return pcm;
}
export function wave(pcm: Float32Array) {
  const buf = new ArrayBuffer(44 + 2 * pcm.length),
    view = new DataView(buf);
  for (const [i, s] of [
    [0, 'RIFF'],
    [8, 'WAVEfmt '],
    [36, 'data'],
  ] as const)
    for (let j = 0; j < s.length; j++) view.setUint8(i + j, s.charCodeAt(j));
  for (const [i, n] of [
    [4, buf.byteLength - 8],
    [16, 16],
    [24, rate],
    [28, rate * 2],
    [40, pcm.length * 2],
  ])
    view.setUint32(i, n, true);
  for (const [i, n] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    view.setUint16(i, n, true);
  pcm.forEach((v, i) => view.setInt16(44 + 2 * i, Math.round(32767 * Math.max(-1, Math.min(1, v))), true));
  return new Blob([buf], { type: 'audio/wav' });
}
