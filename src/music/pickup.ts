// A source with series winding loss and inductance, terminated by a parallel R and C.
// This single lumped circuit omits eddy currents, magnetic aperture and distributed winding.
export type PickupLoad = { henries: number; ohms: number; pico: number; kilo: number };
export const typical: PickupLoad = { henries: 2.5, ohms: 6200, pico: 680, kilo: 120 };
export const controls = { henries: [1.2, 2.5, 5.5], pico: [220, 680, 1500], kilo: [47, 120, 250] } as const;
export type PickupControl = keyof typeof controls;
export function network(what: PickupControl, v: number) {
  return { ...typical, [what]: v };
}
export function circuit(load: PickupLoad, rate: number) {
  const { ohms: r, henries: l } = load,
    c = 1e-12 * load.pico,
    g = 0.001 / load.kilo;
  if (![r, l, c, g, rate].every((x) => x > 0 && Number.isFinite(x)))
    throw Error('Задайте положительные параметры контура');
  // H(s) = 1/(1 + (r + sL) (g + sC)). Bilinear substitution s = 2fs (1-z^-1)/(1+z^-1).
  const b = 1 + r * g,
    a = (r * c + l * g) * 2 * rate,
    d = 4 * rate * rate * l * c;
  const norm = 1 / (b + a + d),
    u = 2 * (b - d) * norm,
    v = (b - a + d) * norm;
  return { norm, u, v, rate };
}
export function pickupResponse(coef: ReturnType<typeof circuit>, hz: number) {
  const { norm, u, v, rate } = coef,
    w = (2 * Math.PI * hz) / rate;
  return (
    (norm * (2 + 2 * Math.cos(w))) /
    Math.hypot(1 + u * Math.cos(w) + v * Math.cos(2 * w), u * Math.sin(w) + v * Math.sin(2 * w))
  );
}
export function throughPickup(data: Float32Array, rate: number, load: PickupLoad) {
  const { norm, u, v } = circuit(load, rate);
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  const out = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) {
    const x = data[i],
      y = norm * (x + 2 * x1 + x2) - u * y1 - v * y2;
    out[i] = y;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
  }
  return out;
}
