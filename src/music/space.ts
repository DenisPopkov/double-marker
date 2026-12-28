/**
 * Mono feedback delay network for the guitar studies. No impulse file or
 * captured performance. The predelay is independent of the recirculating paths.
 */
export type RoomSettings = {
  seconds: number;
  preMs: number;
  dampingHz?: number;
};
export function reflections(input: Float32Array, rate: number, settings: RoomSettings) {
  if (!Number.isFinite(rate) || rate < 8000 || rate > 192000) throw Error('Частота дискретизации');
  if (!(settings.seconds > 0 && settings.seconds <= 60 && settings.preMs >= 0 && settings.preMs <= 2000))
    throw Error('Время реверберации');
  const pre = Math.round((settings.preMs * rate) / 1000);
  const cutoff = settings.dampingHz ?? 5600;
  const k = 1 - Math.exp((-2 * Math.PI * cutoff) / rate);
  const lines = [29.71, 37.11, 41.09, 43.79, 49.31, 53.59, 61.73, 71.39].map(
    (ms) => new Float32Array(Math.round((ms * rate) / 1000) | 1),
  );
  const read = new Int32Array(8);
  // Force is redistributed by an orthogonal 8-point Hadamard transform.
  // Each path decays by a factor of 0.001 over the target low-frequency time.
  const feedback = lines.map((line) => Math.pow(0.001, line.length / (settings.seconds * rate)) / Math.sqrt(8));
  const damp = new Float64Array(8);
  const a = new Float64Array(8);
  const wet = new Float32Array(input.length);
  const early = Math.round(0.0117 * rate),
    other = Math.round(0.0187 * rate);
  for (let i = pre; i < input.length; i++) {
    const j = i - pre,
      x = input[j];
    for (let l = 0; l < 8; l++) {
      damp[l] += k * (lines[l][read[l]] - damp[l]);
      a[l] = damp[l];
    }
    wet[i] =
      0.44 * x -
      0.26 * (input[j - early] ?? 0) +
      0.19 * (input[j - other] ?? 0) +
      0.35 * (a[0] - a[1] + a[2] + a[3] - a[4] + a[5] - a[6] - a[7]);
    for (let step = 1; step < 8; step *= 2) {
      for (let b = 0; b < 8; b += 2 * step) {
        for (let h = b; h < b + step; h++) {
          const left = a[h],
            right = a[h + step];
          a[h] = left + right;
          a[h + step] = left - right;
        }
      }
    }
    for (let l = 0; l < 8; l++) {
      const line = lines[l],
        h = read[l];
      line[h] = a[l] * feedback[l] + (l === 2 || l === 6 || l === 7 ? -0.28 : 0.28) * x;
      read[l] = h + 1 === line.length ? 0 : h + 1;
    }
  }
  return wet;
}

export type SpaceMode = 'roomTail' | 'roomLag' | 'roomMix' | 'roomRoute' | 'roomReverse' | 'roomTone';
export function spacePass(input: Float32Array, rate: number, type: SpaceMode, value: number) {
  const reverse = type === 'roomReverse';
  const route = type === 'roomRoute' ? value : -1;
  const drive = (x: number) => 0.195 * Math.tanh(15 * x);
  const dry = route === 0 ? input.map(drive) : input;
  const wash = reflections(reverse ? dry.slice().reverse() : dry, rate, {
    seconds: type === 'roomTail' || reverse ? value : 1.9,
    preMs: type === 'roomLag' ? value : 18,
    dampingHz: type === 'roomTone' ? value : 5600,
  });
  if (reverse) wash.reverse();
  const mix = type === 'roomMix' ? value / 100 : reverse ? 0.76 : 0.64;
  for (let i = 0; i < wash.length; i++) {
    const tail = wash[i];
    const joint = (1 - mix) * dry[i] + mix * tail;
    wash[i] = route === 2 ? drive(joint) : route === 1 ? (1 - mix) * drive(input[i]) + mix * tail : joint;
  }
  return wash;
}
