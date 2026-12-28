/** A board with a single non-linear stage and a tapped delay.
 * These intentionally abstracted blocks apply to mono data at any sample rate. */
export type BoardDemo = 'footOrder' | 'footMute' | 'footBoost';
export function onBoard(data: Float32Array, rate: number, demo: BoardDemo, preset: number) {
  if (![0, 1, 2].includes(preset) || !Number.isFinite(rate) || rate <= 0)
    throw Error('Проверьте схему педалей');
  const step = Math.max(1, Math.round(rate * 0.25));
  const halfway = Math.floor(data.length / 2);
  const d = (x: number) => 0.24 * Math.tanh(12 * x);
  if (demo === 'footBoost') return data.map((x) => (preset === 0 ? d(x) : preset === 1 ? d(x * 2) : 2 * d(x)));
  const muting = demo === 'footMute';
  const signal = muting ? data : data.map(d);
  const result = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) {
    if (muting && preset === 2 && i >= halfway) break;
    let echo = 0,
      dist = 0;
    for (let j = 0; j <= 3; j++) {
      const k = i - step * j;
      if (k < 0) break;
      if (muting && preset === 1 && k >= halfway) continue;
      const coeff = 0.58 ** j;
      echo += coeff * data[k];
      dist += coeff * signal[k];
    }
    result[i] = muting
      ? 0.45 * echo
      : preset === 0
        ? 0.8 * dist
        : preset === 1
          ? 0.8 * d(echo)
          : 0.8 * (signal[i] + 0.45 * (echo - data[i]));
  }
  return result;
}
