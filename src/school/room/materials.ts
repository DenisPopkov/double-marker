import * as T from 'three';
import { map, noise, box, mesh, panel, surface, contact, type Point } from '../models/world';
import { ampKeys, ampKnobs, effects, type Rig, type Effect } from '../../music/rig';

export function lettering(
  c: CanvasRenderingContext2D,
  what: string,
  x: number,
  y: number,
  size: number,
  color = '#fff',
  width = 4096,
  bold = 800,
) {
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = bold + ' ' + size + 'px Arial,sans-serif';
  c.fillStyle = color;
  c.fillText(what, x, y, width);
}
export function grain(seed: number, size = 256) {
  const rng = noise(seed);
  return map(
    size,
    size,
    (c, w, h) => {
      const px = c.createImageData(w, h);
      for (let i = 0; i < w * h; i++) {
        const v = Math.floor(255 * rng());
        px.data.set([v, v, v, 255], i * 4);
      }
      c.putImageData(px, 0, 0);
    },
    false,
  );
}
export const cabinetColors = { clean: '#272d2d', edge: '#302e2b', lead: '#232124', off: '#343532' };
export function shell(color: string) {
  const tex = grain(207, 512);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(1.6, 1.6);
  return surface(color, 0.64, 0.11, { bumpMap: tex, bumpScale: 0.029, roughnessMap: tex });
}
export function grille(kind: Rig['cabinet'], head: Rig['amp']['type']) {
  const dots =
    kind === 'stack'
      ? [
          [0.31, 0.26],
          [0.69, 0.26],
          [0.31, 0.74],
          [0.69, 0.74],
        ]
      : kind === 'pair'
        ? [
            [0.27, 0.5],
            [0.73, 0.5],
          ]
        : [[0.5, 0.5]];
  const cloth = head === 'edge' ? '#d3b98c' : head === 'clean' ? '#cbcac4' : '#b9beca';
  const rng = noise(993);
  const tex = map(1536, 864, (c, w, h) => {
    c.fillStyle = '#202329';
    c.fillRect(0, 0, w, h);
    for (const [x, y] of dots) {
      const r = kind === 'stack' ? 0.244 : kind === 'pair' ? 0.416 : 0.475;
      const g = c.createRadialGradient(w * x, h * y, 0, w * x, h * y, h * r);
      for (const [f, k] of [
        [0, '#15191c'],
        [0.17, '#0c0e0f'],
        [0.26, '#1c1c1c'],
        [0.29, '#020303'],
        [0.69, '#080808'],
        [0.84, '#151614'],
        [0.89, '#020305'],
        [0.94, '#292828'],
        [0.95, '#0f0e0c'],
        [1, '#14151900'],
      ] as const)
        g.addColorStop(f, k);
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
    c.fillStyle = cloth;
    for (let i = 0; i < w; i += 6) {
      c.globalAlpha = 0.12 + rng() * 0.16;
      c.fillRect(i, 0, 2.1, h);
      c.globalAlpha = 0.07;
      c.fillRect(i + 3, 0, 1, h);
    }
    for (let i = 0; i < h; i += 6) {
      c.globalAlpha = 0.16 + rng() * 0.13;
      c.fillRect(0, i, w, 1.5);
      c.globalAlpha = 0.29;
      c.setLineDash([4, 8]);
      c.lineDashOffset = (i / 6) % 2 ? 6 : 0;
      c.lineWidth = 2;
      c.strokeStyle = cloth;
      c.beginPath();
      c.moveTo(0, i + 1);
      c.lineTo(w, i + 1);
      c.stroke();
    }
    c.globalAlpha = 1;
    for (const [x, y, u, v] of [
      [0, 0, 54, 0],
      [w, 0, w - 54, 0],
      [0, 0, 0, 42],
      [0, h, 0, h - 32],
    ]) {
      const g = c.createLinearGradient(x, y, u, v);
      g.addColorStop(0, '#0b0a08ea');
      g.addColorStop(1, '#0b0a0800');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
  });
  return surface('#ffffff', 0.91, 0, { map: tex });
}
export const jackPositions = { in: -2.02, send: 1.66, out: 2.04 };
export const controlXs = ampKeys.map((_, i) => -1.45 + i * 0.49);
export function fascia(warm: boolean) {
  const texture = map(2048, 320, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, warm ? '#75543b' : '#0e1115');
    grad.addColorStop(0.28, warm ? '#bf9453' : '#292a2d');
    grad.addColorStop(1, warm ? '#795b3f' : '#161719');
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    const ink = warm ? '#191612' : '#f0ebdf';
    const x = (pos: number) => w / 2 + (pos * w) / 4.54;
    c.lineWidth = 4;
    ampKeys.forEach((key, index) => {
      const pos = x(controlXs[index]);
      c.strokeStyle = ink;
      for (let i = 0; i <= 10; i++) {
        const a = ((225 - 27 * i) * Math.PI) / 180;
        const u = Math.cos(a),
          v = -Math.sin(a),
          n = i % 5 === 0 ? 94 : 87;
        c.beginPath();
        c.moveTo(pos + 77 * u, h / 2 + v * 77);
        c.lineTo(pos + n * u, h / 2 + v * n);
        c.stroke();
      }
      lettering(c, ampKnobs[key][0].toUpperCase(), pos, 267, 26, ink, 218);
    });
    for (const [name, key] of [
      ['INPUT', 'in'],
      ['SEND', 'send'],
      ['RETURN', 'out'],
    ] as const)
      lettering(c, name, x(jackPositions[key]), 267, 24, ink);
    lettering(c, 'FX LOOP', x(1.85), 54, 25, ink);
    lettering(c, 'ON', x(1.28), 267, 22, ink);
    c.strokeStyle = ink;
    c.globalAlpha = 0.5;
    c.beginPath();
    c.moveTo(x(1.48), 45);
    c.lineTo(x(1.48), 278);
    c.stroke();
  });
  return surface('#fff', 0.48, 0.19, { map: texture });
}
export function pedalLabel(type: Effect) {
  const item = effects[type];
  return map(640, 460, (c, w) => {
    const ink = '#181c21';
    lettering(c, item.name.toUpperCase(), w / 2, 326, 56, ink, 567);
    lettering(c, item.code, 104, 406, 24, ink, 137);
    lettering(c, '● ●', 540, 406, 30, ink);
    lettering(c, '◀  OUT', 99, 239, 23, ink);
    lettering(c, 'IN  ◀', w - 92, 239, 23, ink);
    for (let i = 0; i < 3; i++) {
      const x = w / 2 + (i - 1) * 202;
      lettering(c, item.knobs[i].name.toUpperCase(), x, 27, 22, ink, 180);
      for (let k = 0; k <= 8; k++) {
        const a = ((225 - (270 * k) / 8) * Math.PI) / 180;
        c.fillStyle = ink;
        c.beginPath();
        c.arc(x + 81 * Math.cos(a), 151 - 81 * Math.sin(a), k % 4 ? 3 : 5, 0, Math.PI * 2);
        c.fill();
      }
    }
  });
}
function parquet() {
  const rng = noise(554);
  const tex = map(1024, 1024, (c, w, h) => {
    const hue = ['#8b5840', '#865237', '#76513f', '#885d42', '#834d35', '#895b3e'];
    for (let j = 0; j < h; j += 128) {
      c.fillStyle = hue[Math.floor(rng() * hue.length)];
      c.fillRect(0, j, w, 128);
      const sep = Math.round(rng() * w);
      c.fillStyle = '#311e19';
      c.fillRect(sep, j, 2, 128);
      c.fillRect(0, j, w, 2);
      c.fillStyle = '#ffc18755';
      c.fillRect(0, j + 2, w, 1);
      for (let n = 0; n < 450; n++) {
        const x = rng() * w,
          y = j + rng() * 128;
        c.strokeStyle = rng() > 0.68 ? '#e3ac78' : '#2d1c15';
        c.globalAlpha = 0.015 + rng() * 0.15;
        c.lineWidth = 0.45 + rng() * 0.85;
        c.beginPath();
        c.moveTo(x, y);
        c.bezierCurveTo(x + 92, y - 1.5, x + 148, y + 2, x + 750 * rng(), y + rng() * 2);
        c.stroke();
      }
      c.globalAlpha = 1;
    }
  });
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(3, 3);
  return surface('#fff3e2', 0.63, 0, { map: tex, bumpMap: tex, bumpScale: 0.014 });
}
function mat() {
  const rng = noise(5938);
  const tex = map(1536, 768, (c, w, h) => {
    c.fillStyle = '#522422';
    c.fillRect(0, 0, w, h);
    const colors = ['#d7b483', '#9b4229', '#2a3541', '#292321', '#d4ae85', '#7f342e'];
    function rhombus(x: number, y: number, r: number, color: string, b = 0.68) {
      c.beginPath();
      c.moveTo(x - r, y);
      c.lineTo(x, y - r * b);
      c.lineTo(x + r, y);
      c.lineTo(x, y + r * b);
      c.closePath();
      c.fillStyle = color;
      c.fill();
    }
    for (let y = 0; y < h + 64; y += 96)
      for (let x = y % 192 === 0 ? 0 : 72; x < w + 100; x += 144) {
        for (const [i, f] of [70, 64, 61, 48, 43, 36, 29, 22, 18, 9].entries())
          rhombus(x, y, f, colors[(i + 1) % 6]);
        rhombus(x, y, 9, colors[4]);
      }
    for (const [i, v] of [7, 14, 26, 43, 55, 62].entries()) {
      c.strokeStyle = colors[i];
      c.lineWidth = i === 3 ? 24 : 6;
      c.strokeRect(v, v, w - 2 * v, h - 2 * v);
    }
    for (let i = 22; i < w - 25; i += 28) for (const y of [40, h - 40]) rhombus(i, y, 12, '#b39768');
    for (let i = 22; i < h - 25; i += 28) for (const x of [40, w - 40]) rhombus(x, i, 10, '#a38364', 1.1);
    c.fillStyle = '#000';
    c.globalAlpha = 0.35;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff';
    c.globalAlpha = 0.09;
    for (let x = 1; x < w; x += 2) c.fillRect(x, 0, 1, h);
    c.globalAlpha = 0.2;
    c.fillStyle = '#160c05';
    for (let y = 1; y < h; y += 3) c.fillRect(0, y, w, 1);
    const px = c.getImageData(0, 0, w, h);
    for (let n = 0; n < w * h * 4; n += 4) {
      const v = (rng() - 0.5) * 22;
      for (let j = 0; j <= 2; j++) px.data[n + j] += v;
    }
    c.putImageData(px, 0, 0);
  });
  return surface('#fff4df', 0.95, 0, { map: tex, bumpMap: tex, bumpScale: 0.033 });
}
export function setRoom(root: T.Object3D) {
  const dark = surface('#1c1b20'),
    frame = surface('#332725'),
    wood = surface('#67463a');
  box(root, [35, 0.12, 33], [0, -0.124, 0], parquet(), 0, false);
  box(root, [12.8, 0.055, 7.7], [0.15, -0.034, 0.65], dark, 0.018, false);
  panel(root, [0.15, -0.005, 0.65], 12.79, 7.68, mat(), true);
  box(root, [36, 19, 0.18], [0, 9, -5.72], dark, 0, false);
  for (let x = -11; x < 12; x += 2.38) {
    box(root, [2.23, 6.64, 0.25], [x, 3.65, -5.52], frame, 0.04);
    for (let i = 0; i < 9; i++)
      box(root, [0.126, 6.61, 0.11], [x + (i - 4) * 0.243, 3.66, -5.34], wood, 0.015, false);
  }
  box(root, [32, 0.29, 0.22], [0, 0.12, -5.24], dark);
  const bar = mesh(
    root,
    new T.BoxGeometry(24, 0.028, 0.02),
    new T.MeshBasicMaterial({ color: '#ffaf6e' }),
    [0, 0.29, -5.11],
    false,
  );
  bar.receiveShadow = false;
  for (const p of [
    [-4, 2, -3.7],
    [3, 0.85, -4.1],
  ] as Point[]) {
    const light = new T.PointLight(0xff7929, 7.2, 8);
    light.position.set(...p);
    root.add(light);
  }
  contact(root, [0, 0.002, -3], 19, 5, 0.61);
}
