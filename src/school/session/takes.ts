import { pitch } from '../../academy/model';
import type { Chart } from '../../score/model';
import { percussion } from '../../music/drums';
import { renderPluck } from '../../music/strings';

export const studioRate = 48000,
  beat = 30000,
  bar = 4 * beat;
export const parts = ['DI', 'AMP', 'BED', 'REF'] as const;
export type TakeName = (typeof parts)[number];
export type Takes = Record<TakeName, Float32Array>;
export const titles: Record<TakeName, string> = {
  DI: 'Чистая гитара',
  AMP: 'С усилителем',
  BED: 'Сопровождение',
  REF: 'Контрольный микс',
};
export const maxInt = 8388607;
export const studioSamples = bar * 10;
export const stamp = (x: number) => String(x).replace('.', ',') + ' с';
const quantize = (x: number) => {
  if (!Number.isFinite(x) || Math.abs(x) >= 1) throw Error('Перегружен канал');
  return Math.round(x * maxInt) / 8388608;
};
export function assembleTakes(score: Chart): Takes {
  if (
    score.tempo !== 96 ||
    score.meter !== '4/4' ||
    score.tracks.length !== 2 ||
    score.tracks.some((track) => track.bars.length !== 8)
  )
    throw Error('Проверьте этюд «Полоса дождя»');
  const cache = new Map<number, Float32Array>();
  const [di, bed] = score.tracks.map(({ bars, tuning }, j) => {
    const data = new Float32Array(studioSamples);
    bars.forEach((cells, k) =>
      cells.forEach((c) =>
        c.fingers.forEach(([s, f]) => {
          const midi = pitch(s, f, tuning),
            key = midi + j * 128;
          if (!cache.has(key))
            cache.set(key, renderPluck({ midi, colour: j ? 'round' : 'plain', label: '' }, studioRate, 2.5));
          const samples = cache.get(key)!,
            start = (k + 1) * bar + (c.at * beat) / 4,
            count = (c.len * beat) / 4;
          for (let i = 0; i < count; i++)
            data[start + i] +=
              samples[i] *
              (j ? 0.55 : c.fx === 'accent' ? 0.84 : 0.66) *
              Math.min(1, i / 26, (count - 1 - i) / 348);
        }),
      ),
    );
    return data;
  });
  for (let k = 0; k < 4; k++) {
    const click = percussion('rim', 751 + k, studioRate);
    for (let i = 0; i < click.length; i++) bed[k * beat + i] += click[i] * (k === 0 ? 0.21 : 0.125);
  }
  const DI = di.map(quantize),
    BED = bed.map(quantize);
  // A single soft stage with low-pass smoothing and three decreasing repeats.
  let memory = 0;
  const amp = DI.map((x) => (memory += 0.32 * (0.26 * Math.tanh(6 * x) - memory)));
  const delay = 18000;
  const AMP = amp.map((x, i) =>
    quantize(
      x + 0.25 * (amp[i - delay] || 0) + 0.125 * (amp[i - 2 * delay] || 0) + 0.0625 * (amp[i - 3 * delay] || 0),
    ),
  );
  const REF = AMP.map((x, i) => x + BED[i]);
  if (REF.some((v) => !Number.isFinite(v) || Math.abs(v) >= 1)) throw Error('Перегружен микс');
  return { DI, AMP, BED, REF };
}
/** All four files share the same origin. PCM words retain an exact integer null for REF − AMP − BED. */
export function encode24(data: Float32Array) {
  const n = data.length * 3,
    pad = n % 2;
  const bytes = new Uint8Array(44 + n + pad);
  const view = new DataView(bytes.buffer);
  for (const [p, text] of [
    [0, 'RIFF'],
    [8, 'WAVEfmt '],
    [36, 'data'],
  ] as const)
    bytes.set(new TextEncoder().encode(text), p);
  for (const [p, v] of [
    [4, bytes.byteLength - 8],
    [16, 16],
    [24, studioRate],
    [28, 3 * studioRate],
    [40, n],
  ])
    view.setUint32(p, v, true);
  for (const [p, v] of [
    [20, 1],
    [22, 1],
    [32, 3],
    [34, 24],
  ])
    view.setUint16(p, v, true);
  for (let i = 0; i < data.length; i++) {
    const v = Math.round(data[i] * 8388608);
    if (!Number.isFinite(v) || v > maxInt || v < -8388608) throw Error('Проверьте уровни до экспорта');
    const pos = 44 + i * 3;
    bytes[pos] = v;
    bytes[pos + 1] = v >> 8;
    bytes[pos + 2] = v >> 16;
  }
  return bytes;
}
export const takeFile = (id: TakeName) => 'Rain_T01_v01_' + id + '.wav';
export const memo = [
  'Полоса дождя · T01 · v01',
  '96 четвертей в минуту · 4/4 · без растяжения',
  'Моно WAV · 48 кГц · 24 бита · 1 200 000 отсчётов · 25 секунд',
  'Поставьте четыре файла на нулевой отметке. Запустите только BED и AMP. Сравните с одиночным REF.',
  'Чистая версия получится из BED и DI. Для игры оставьте только BED.',
  '00,000 — четыре щелчка в BED и REF',
  '02,500 — такт 1, вступление баса',
  '03,125 — первый щипок гитары',
  '09,375 — начало ноты для пробной правки в такте 3',
  '20,000 — такт 8',
  '21,250 — повтор ля',
  '22,500 — конец баса и запас на затухание',
  'Партии синтезированы по партитуре учебника. Имитация усилителя в AMP добавляет эхо с шагом 375 мс.',
].join('\n');
