// Original educational model. The course assignment is for the three
// first-position rig studies only (including the drop-D example).
export function courseFor(midi: number) {
  return midi < 45 ? 6 : midi < 50 ? 5 : midi < 55 ? 4 : midi < 59 ? 3 : midi < 64 ? 2 : 1;
}

// A small parallel bank of damped resonators stands in for the soundbox.
// The values are illustrative, not an IR or measurements of an instrument.
function soundbox(input: Float32Array, rate: number) {
  const out = input.slice();
  for (const [hz, q, gain] of [
    [104, 7, 1.12],
    [203, 11, 1.05],
    [321, 8, 0.9],
    [529, 10, 0.72],
    [811, 6, 0.57],
    [1840, 3, 0.37],
    [3400, 4, 0.41],
  ]) {
    const omega = (2 * Math.PI * hz) / rate;
    const alpha = Math.sin(omega) / (2 * q);
    const b = alpha / (1 + alpha),
      a1 = (2 * Math.cos(omega)) / (1 + alpha),
      a2 = (1 - alpha) / (1 + alpha);
    let y1 = 0,
      y2 = 0;
    for (let i = 0; i < input.length; i++) {
      const y = b * (input[i] - (input[i - 2] ?? 0)) + a1 * y1 - a2 * y2;
      out[i] += gain * y;
      y2 = y1;
      y1 = y;
    }
  }
  return out;
}
export function steelNote(midi: number, size: number, rate: number, paired: boolean) {
  const mix = new Float32Array(size);
  const course = courseFor(midi);
  let noise = 1027 + midi * 79;
  function string(n: number, offset: number, level: number, pick: number) {
    const frequency = 440 * 2 ** ((n - 69) / 12);
    const k = 0.000029 + (7 - course) * 0.000008;
    for (let partial = 1; partial <= 44; partial++) {
      const hz = partial * frequency * Math.sqrt((1 + k * partial * partial) / (1 + k));
      if (hz > rate * 0.41) break;
      const delta = (2 * Math.PI * hz) / rate;
      const fade = Math.exp(-(1.35 + 0.15 * partial + 0.00000047 * hz * hz) / rate);
      const c = 2 * Math.cos(delta) * fade,
        d = fade * fade;
      const amplitude = (level * Math.sin(Math.PI * pick * partial)) / partial ** 1.13;
      let prev = 0,
        current = Math.sin(delta) * amplitude;
      for (let i = offset; i < size; i++) {
        mix[i] += current;
        const next = current * c - prev * d;
        prev = current;
        current = next;
      }
    }
    for (let i = 0; i < Math.min(size - offset, rate * 0.035); i++) {
      noise = (Math.imul(1664525, noise) + 1013904223) >>> 0;
      mix[offset + i] += level * 0.21 * (noise / 2147483648 - 1) * Math.exp((-i * 191) / rate);
    }
  }
  string(midi, 0, paired ? 0.245 : 0.31, 0.163);
  if (paired)
    string(
      midi + (course >= 3 ? 12 : 0) + (course % 2 ? 0.038 : -0.032),
      Math.round(0.0045 * rate),
      0.178,
      0.129,
    );
  for (let i = 0; i < Math.min(size, rate * 0.002); i++) mix[i] *= i / (rate * 0.002);
  return soundbox(mix, rate);
}
