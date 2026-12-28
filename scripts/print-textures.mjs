// Procedural paper, ink transfer and film grain for small repeatable CSS textures.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
const dest = new URL('../public/assets/', import.meta.url);
await mkdir(dest, { recursive: true });
let state = 8291;
function rand() {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return state / 4294967296;
}
const w = 500,
  h = 500;
const paper = Buffer.alloc(w * h * 3);
const dust = Buffer.alloc(w * h * 3);
const ink = Buffer.alloc(w * h * 3);
for (let i = 0; i < w * h; i++) {
  const g = rand() * rand(),
    fibers = rand() > 0.998;
  const n = (g - 0.25) * 18 - (fibers ? rand() * 36 : 0);
  const scratch = rand() > 0.985 ? rand() * 173 : 0;
  const density = rand() * 175 + 42;
  for (let ch = 0; ch < 3; ch++) {
    paper[i * 3 + ch] = Math.min(255, [246, 241, 229][ch] + n);
    dust[i * 3 + ch] = density;
    ink[i * 3 + ch] = Math.max(20, Math.min(255, [250, 245, 233][ch] - g * 32 - scratch));
  }
}
for (const [name, raw, q] of [
  ['paper', paper, 84],
  ['grain', dust, 67],
  ['press', ink, 87],
]) {
  await sharp(raw, { raw: { width: w, height: h, channels: 3 } })
    .webp({ quality: q })
    .toFile(new URL(name + '.webp', dest).pathname);
}
