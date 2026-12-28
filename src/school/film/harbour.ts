// Original short film, rendered frame by frame in the browser and for the silent download.
import { frames } from './signal';
const tau = Math.PI * 2,
  random = (i: number) => {
    const v = Math.sin(i * 18.3947) * 5147.469;
    return v - Math.floor(v);
  };
const smooth = (x: number) => {
  const v = Math.min(1, Math.max(0, x));
  return v * v * (3 - 2 * v);
};
const ink = '#081427',
  dusk = '#152940',
  bright = '#fff4bf',
  gold = '#ffb354';
export function harbour(c: CanvasRenderingContext2D, frame: number) {
  const f = Math.floor(Math.max(0, Math.min(frames - 1, frame))),
    t = f / 24,
    lit = f >= 441;
  type Paint = string | CanvasGradient;
  const rect = (x: number, y: number, w: number, h: number, p: Paint) => {
    c.fillStyle = p;
    c.fillRect(x, y, w, h);
  };
  const disk = (x: number, y: number, r: number, p: Paint) => {
    c.fillStyle = p;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
  };
  const line = (x: number, y: number, x2: number, y2: number, p: Paint, w = 2) => {
    c.strokeStyle = p;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x2, y2);
    c.stroke();
  };
  const poly = (p: Paint, ...coords: number[]) => {
    c.fillStyle = p;
    c.beginPath();
    c.moveTo(coords[0], coords[1]);
    for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1]);
    c.closePath();
    c.fill();
  };
  const haze = (x: number, y: number, r: number, a: string, b: string) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  };
  const ramp = (y: number, end: number, ...colors: string[]) => {
    const g = c.createLinearGradient(0, y, 0, end);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  };
  const glow = (x: number, y: number, r: number) => {
    disk(x, y, r, haze(x, y, r, '#ffb153de', '#f6812700'));
    disk(x, y, r * 0.13, bright);
  };
  const sea = 449;
  function sky() {
    rect(0, 0, 1280, sea + 3, ramp(0, sea, '#0c1637', '#254572', '#6d7296', '#de8c86', '#ffbb89'));
    for (let i = 1; i < 160; i++) {
      const x = random(i) * 1280,
        y = random(i + 155) * 270;
      disk(x, y, 0.3 + random(i * 13) * 1.35, '#ffeaca9e');
    }
    disk(292, 181, 162, haze(292, 181, 162, '#ffe9be46', '#fffada00'));
    disk(292, 181, 46, '#ffe1af');
    for (let i = 0; i < 18; i++) {
      const x = ((random(i + 12) * 1540 + t * 5) % 1540) - 240,
        y = 127 + random(i + 13) * 234,
        w = 110 + random(i + 11) * 326;
      poly(
        i % 2 ? '#752f5b4d' : '#ffd2ac29',
        x,
        y,
        x + w * 0.48,
        y - (i % 8) - 4,
        x + w,
        y,
        x + w * 0.71,
        y + 3,
        x + w * 0.2,
        y + 2,
      );
    }
    for (let j = 0; j < 3; j++) {
      const rim = [0, sea];
      for (let x = 0; x <= 1280; x += 20)
        rim.push(
          x,
          398 +
            18 * j +
            Math.sin(x * 0.013 + j) * 11 +
            Math.cos(x * 0.023 + 3 * j) * 6 +
            random(x + 200 * j) * 9 -
            64 * Math.pow(Math.abs(x - 650) / 650, 2),
        );
      poly(['#8a647c', '#594e6b', '#364568'][j], ...rim, 1280, sea);
    }
    for (let i = 0; i < 105; i++) {
      const x = random(i * 3) * 1280,
        y = sea - random(i + 53) * 16 - 4;
      rect(x, y, 18, sea - y, '#303f62');
      if (i % 3) rect(x + 2, y + 4, 3, 2, '#ffcb92');
    }
  }
  function water() {
    rect(0, sea, 1280, 720 - sea, ramp(sea, 720, '#577398', '#254872', '#102748', '#091831'));
    for (let i = 0; i < 440; i++) {
      const z = random(i + 266),
        x = xa(i) - 44 + Math.sin(t * (0.9 + z) + i * 6) * (4 + 15 * z);
      const y = sea + Math.pow(z, 2) * 265 + 4 * Math.sin(t * 2 + i * 0.71) * z;
      const w = (random(i * 7) + 0.2) * (12 + 51 * z);
      rect(
        x,
        y,
        w,
        1.4 + z * 2.1,
        Math.abs(x - 280) < 9 + random(i) * 116 && z < 0.78 ? '#ffd19e95' : i % 2 ? '#a4c7de39' : '#03152f56',
      );
    }
  }
  function xa(i: number) {
    return random(i + 151) * 1360;
  }
  function tower() {
    poly(
      ink,
      747,
      487,
      777,
      462,
      843,
      455,
      871,
      436,
      949,
      396,
      1058,
      405,
      1124,
      425,
      1193,
      386,
      1280,
      389,
      1280,
      513,
      949,
      506,
    );
    poly('#2a384d', 756, 479, 842, 453, 792, 481, 876, 448, 937, 410, 1031, 410, 915, 450, 917, 436, 806, 486);
    rect(1046, 351, 135, 78, dusk);
    poly('#b56b59', 1046, 351, 1096, 308, 1182, 352);
    poly(ink, 1084, 308, 1141, 308, 1194, 351, 1136, 351);
    rect(1088, 369, 18, 31, gold);
    rect(1095, 369, 3, 31, ink);
    rect(1143, 367, 16, 24, '#f09354');
    rect(1111, 293, 14, 32, ink);
    poly(ink, 935, 432, 961, 179, 1032, 179, 1060, 433);
    poly(ramp(193, 430, '#f2cd9d', '#c7907a', '#886372'), 940, 425, 964, 180, 1008, 180, 1001, 424);
    poly('#3d4963', 1007, 180, 1029, 180, 1054, 425, 1001, 425);
    poly('#bd493c', 958, 240, 1020, 240, 1027, 297, 952, 297);
    poly('#6a3441', 1005, 240, 1035, 240, 1040, 297, 1003, 297);
    rect(973, 348, 16, 28, ink);
    rect(976, 351, 10, 21, '#e7aa79');
    rect(966, 380, 27, 47, ink);
    rect(973, 202, 13, 18, ink);
    rect(940, 168, 113, 11, ink);
    for (let i = 0; i < 10; i++) rect(941 + 12 * i, 149, 2, 19, ink);
    rect(939, 147, 116, 3, ink);
    rect(962, 97, 69, 71, ink);
    rect(967, 110, 59, 39, lit ? gold : '#64768b');
    for (let i = 0; i < 5; i++) rect(967 + 14 * i, 108, 4, 42, dusk);
    poly(ink, 949, 109, 994, 70, 1044, 109);
    poly('#8f4a55', 948, 105, 996, 70, 981, 105);
    line(995, 82, 995, 51, ink, 3);
    disk(995, 54, 5, ink);
    line(1163, 376, 1224, 331, ink, 2);
    line(1224, 402, 1224, 306, ink, 4);
    line(1224, 331, 1281, 345, ink, 2);
    for (let i = 0; i < 28; i++) {
      const x = 863 + i * 17;
      rect(x, 492 + Math.sin(t + i * 0.3) * 5, 14, 4 + random(i) * 17, '#07192ee0');
    }
    if (lit) {
      const phase = smooth((f - 441) / 63),
        y = 236 + (804 + 3.6 * (f - 504)) * phase;
      const fall = Math.min(1, 460 / (y - 128));
      const cone = c.createLinearGradient(995, 128, 995 * (1 - fall), 128 + (y - 128) * fall);
      cone.addColorStop(0, '#fff09ced');
      cone.addColorStop(0.65, '#ffcb5d83');
      cone.addColorStop(1, '#ffc26e00');
      poly(cone, 995, 118, 0, y - 185, 0, y + 185, 995, 141);
      glow(995, 128, 158);
      for (let i = 1; i <= 23; i++) {
        rect(
          992 - 6 * i + random(i + 3) * 72 + 10 * Math.cos(t * 2 + i),
          506 + i * 6,
          random(i) * 57 + 8,
          2,
          '#eb9f4a9b',
        );
      }
    }
  }
  function boat() {
    if (f < 18) return;
    const x = 10 + 1.36 * (f - 18) + 94 * (1 - Math.exp(-(f - 18) / 55)),
      y = 556 + 6 * Math.sin(2.4 * t) + 7 * Math.sin(0.54 * t);
    for (let i = 0; i < 24; i++) {
      const dx = random(i) * 175;
      rect(
        x - 220 - dx + 8 * Math.sin(i + t * 2),
        y + 12 + dx * 0.12 + 4 * Math.cos(t * 2 + i),
        44 + 24 * random(i * 3),
        1.9,
        '#b8ced98a',
      );
    }
    c.save();
    c.translate(x - 122, y);
    c.rotate(0.021 * Math.sin(t * 2.4));
    poly(ink, -137, -37, -14, -32, 122, -56, 91, -9, 62, 6, -98, 6);
    poly('#a3474a', -121, -14, 93, -14, 81, -5, -111, -5);
    poly('#657886', -105, -38, -93, -81, -6, -81, 12, -34);
    poly('#d89574', -101, -38, -89, -81, -29, -81, -24, -35);
    poly(ink, -111, -82, -105, -89, 0, -89, 0, -80);
    rect(-71, -106, 21, 21, ink);
    rect(-36, -161, 5, 75, ink);
    rect(-57, -137, 52, 4, ink);
    line(-34, -151, 84, -50, ink, 1.7);
    line(-34, -143, -123, -34, ink, 1.4);
    rect(-27, -63, 17, 24, ink);
    for (let i = 0; i < 3; i++) {
      rect(-88 + i * 20, -73, 14, 17, ink);
      rect(-86 + i * 20, -71, 10, 12, '#e7a375');
    }
    line(-148, -36, 122, -56, '#8ea2ad', 3);
    for (let i = 0; i < 5; i++) {
      line(18 + i * 24, -49 - i * 2, 18 + i * 24, -68 - i * 2, ink, 2);
    }
    line(18, -68, 114, -76, ink, 2);
    for (let i = 0; i < 3; i++) disk(15 + i * 26, -29, 5, '#ffce8b');
    if (f >= 504) poly('#fff7cc9c', -100, -83, -30, -84, -28, -80, -98, -80);
    if (f >= 99) {
      glow(-11, -93, 44);
      rect(-11, -76, 11, 18, bright);
    }
    c.restore();
    for (let i = 0; i < 12; i++) {
      const dx = random(i * 4) * 143;
      rect(x - dx - 17, y - 9 + dx * 0.14 + 3 * Math.sin(t * 3 + i), 24, 2.7, '#c0d8e4a8');
      if (f >= 99)
        rect(x - 141 + Math.sin(3 * t + i) * 12, y + 23 + 9 * i, random(i + 170) * 34, 2.4, '#ffc47b9a');
    }
  }
  function windowShot() {
    rect(0, 0, 1280, 720, ramp(0, 720, '#573d48', '#784e50', '#392e40'));
    for (let i = 0; i < 15; i++) {
      line(0, i * 59, 1280, i * 59, '#281f35', 4);
      for (let j = i % 2 ? -130 : 0; j < 1280; j += 265) rect(j, i * 59, 5, 59, '#281f35');
    }
    c.save();
    c.translate(665, 362);
    const s = 1 + (f - 144) * 0.00153;
    c.scale(s, s);
    disk(0, 12, 303, ink);
    disk(0, 0, 298, '#ae6952');
    disk(0, 0, 290, dusk);
    disk(0, 0, 257, ink);
    for (let i = 0; i < 16; i++) {
      const a = (i * tau) / 16;
      disk(Math.sin(a) * 273, Math.cos(a) * 273, 7, '#956451');
    }
    c.save();
    c.beginPath();
    c.arc(0, 0, 241, 0, tau);
    c.clip();
    rect(-250, -250, 500, 500, ramp(-241, 242, '#365174', '#75959f', '#ffb57a'));
    if (f >= 180) {
      const y = 217 - 249 * smooth((f - 180) / 34);
      rect(-400, y, 800, 490, dusk);
      rect(-400, y, 800, 17, ink);
      for (let i = 0; i < 6; i++) rect(-220 + i * 78, y + 13, 10, 300, ink);
    }
    poly('#f2ffe724', -301, 182, -132, 212, 249, -225, 50, -200);
    poly('#ffffff14', -115, 252, -73, 253, 302, -201, 243, -201);
    rect(-262, -7, 530, 14, ink);
    rect(-6, -250, 12, 510, ink);
    c.restore();
    c.restore();
  }
  function lantern() {
    rect(0, 0, 1280, 720, ramp(0, 720, '#0b213d', '#386080', '#bd8279'));
    const second = f >= 360,
      b = smooth((f - (second ? 360 : 216)) / 71);
    c.save();
    c.translate(640 + (second ? 1 : -1) * (68 - 68 * b), 360);
    disk(0, 0, 427, ink);
    disk(0, 0, 392, '#774a4b');
    disk(0, 0, 365, ink);
    disk(0, 0, 345, haze(0, 0, 345, '#feae69', '#435578'));
    for (let i = 0; i < 10; i++) {
      c.lineWidth = 12;
      c.strokeStyle = '#f0ab7444';
      c.beginPath();
      c.arc(0, 0, 84 + i * 27, 0, tau);
      c.stroke();
    }
    disk(0, 0, 64, '#824948');
    disk(0, 0, 52, '#d18255');
    disk(0, 0, 31, '#ffcb86');
    const opening = second ? 0.34 + 0.66 * b : 0.1 + 0.24 * b;
    for (let i = -4; i <= 4; i++) {
      const y = i * 94 + 44,
        hh = 44 * (1 - opening);
      poly(ink, -487, y - hh, 486, y - hh, 486, y + hh + 4, -487, y + hh + 4);
      rect(-487, y - hh, 974, 4, '#a76a58');
    }
    for (const side of [-1, 1]) {
      rect(side * 435 - 37, -390, 74, 780, dusk);
      rect(side * 435 - 39, -390, 6, 780, '#c78064');
      for (let i = 0; i < 5; i++) disk(side * 435, -310 + i * 155, 13, ink);
    }
    c.restore();
  }
  c.save();
  c.scale(c.canvas.width / 1280, c.canvas.height / 720);
  if (f >= 558) rect(0, 0, 1280, 720, '#000000');
  else {
    if (f >= 144 && f < 216) windowShot();
    else if ((f >= 216 && f < 288) || (f >= 360 && f < 432)) lantern();
    else {
      sky();
      water();
      tower();
      boat();
    }
    rect(0, 0, 1280, 720, haze(640, 372, 752, '#06112a00', '#03091d50'));
  }
  c.restore();
}
