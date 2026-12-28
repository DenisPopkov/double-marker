import { convolve } from '../../music/impulse';
import { edgeChoices, windowChoices, foldChoices, shapeIR, spacedIR, spectrumAt } from '../../music/impulse';
import { renderPluck } from '../../music/strings';
export const labRate = 48000;
export const groups = ['Баланс частот', 'Длина окна', 'Два пути'] as const;
export const presets = [edgeChoices, windowChoices, foldChoices] as const;
export function preset(group: number, index: number) {
  const value = presets[group][index];
  const h =
    group === 0 ? shapeIR(labRate, value) : spacedIR(labRate, group === 1 ? 'irSlice' : 'irFold', value);
  return {
    h,
    value,
    id: ['tone-', 'window-', 'blend-'][group] + (group === 2 ? value * 100 : value),
    label: group === 2 ? value * 100 + ' %' : value + (group === 0 ? ' Гц' : ' мс'),
  };
}
export function exportIR(h: Float32Array, ms: number) {
  if (![200, 500].includes(ms) || h.length > (labRate * ms) / 1000) throw Error('Проверьте длительность');
  const samples = new Float32Array((labRate * ms) / 1000);
  samples.set(h);
  return { samples, rate: labRate };
}
export const reading = (h: Float32Array, hz: number) =>
  Math.max(-48, 20 * Math.log10(spectrumAt(h, labRate, hz).level));
export const levelText = (db: number) =>
  db <= -48 ? '≤ −48 дБ' : db.toLocaleString('ru-RU', { maximumFractionDigits: 1 }) + ' дБ';
export const graph = (h: Float32Array) => {
  const grid = Array.from({ length: 241 }, (_, i) => 32 * 2 ** (i / 30));
  // Place true comb minima and maxima on the path, even between log bins.
  grid.push(125, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000);
  return grid
    .sort((a, b) => a - b)
    .map((hz) => (60 * Math.log2(hz / 32)).toFixed(2) + ' ' + (-reading(h, hz) * 3.5).toFixed(1))
    .join(' ');
};
export function demoPhrase() {
  const data = new Float32Array(labRate * 2.5);
  const eighth = (labRate * 30) / 96;
  for (const [midi, start, length] of [
    [52, 0, 1],
    [55, 2, 1],
    [57, 3, 1],
    [52, 4, 2],
  ]) {
    const note = renderPluck({ midi, colour: 'bright', label: '' }, labRate);
    for (let i = 0; i < length * eighth; i++)
      data[start * eighth + i] =
        note[i] * (start === 0 ? 0.47 : 0.39) * Math.min(1, i / 30, (length * eighth - 1 - i) / 410);
  }
  return data;
}

export function colouredDemo(raw: Float32Array, group: number, index: number) {
  const ir = preset(group, index);
  if (group !== 0) return convolve(raw, ir.h, true);
  // Exact finite exponential using a running sum with the oldest input subtracted.
  const y = new Float32Array(raw.length),
    n = ir.h.length;
  for (const freq of [ir.value, 82]) {
    const a = Math.exp((-2 * Math.PI * freq) / labRate),
      cut = a ** n;
    const scale = ((freq === 82 ? -0.5 : 0.5) * (1 - a)) / (1 - cut);
    let v = 0;
    for (let i = 0; i < raw.length; i++) {
      v = v * a + raw[i] - (i < n ? 0 : raw[i - n] * cut);
      y[i] += v * scale;
    }
  }
  return y;
}
