import {siteUrl} from '../../lib/host';
import { brand } from '../../config/brand';
import { cardPng } from '../../lib/card-png';
import { percent, topics, validScore, levelText, type Score } from '../../music/challenge';

const layout = {
  notes: ['01', 'НОТЫ НА', 'ГРИФЕ'],
  chords: ['02', 'УГАДАЙТЕ', 'АККОРД'],
  intervals: ['03', 'МУЗЫКАЛЬНЫЕ', 'ИНТЕРВАЛЫ'],
  rhythm: ['04', 'РИТМ', 'И ПАУЗЫ'],
  diagnostic: ['05', 'ЗНАНИЕ', 'ГИТАРЫ'],
} as const;
const ink = '#171a1d',
  paper = '#f6f1e5';
function localImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(Error('Иллюстрация недоступна'));
    img.src = siteUrl(src);
  });
}
// Use the site's own illustrations and typefaces. No name, individual answer,
// referrer, exercise seed or other identifying detail appears in this PNG.
export async function drawResult(score: Score, site: string) {
  if (!validScore(score)) throw new RangeError('Некорректный результат');
  const { mode, points, total } = score;
  const data = topics[mode];
  const [edition, first, second] = layout[mode];
  const url = new URL(site);
  const address = url.host + (mode === 'diagnostic' ? '/diagnostic/' : '/challenges/');
  const [logo, etch, grain, paperSheet] = await Promise.all([
    localImage('/mark.svg'),
    localImage('/assets/etch-' + data.art + '.webp'),
    localImage('/assets/grain.webp'),
    localImage('/assets/paper.webp'),
    document.fonts.load('700 110px Oswald', first + second),
    document.fonts.load('850 420px Alumni', '0123456789%'),
    document.fonts.load('500 30px Plex', 'ПРАВИЛЬНЫХ ОТВЕТОВ 01234'),
    document.fonts.load('700 50px Golos', 'Ответы'),
    document.fonts.load('700 72px Caveat', 'Мой результат'),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Canvas недоступен');
  const box = (x: number, y: number, w: number, h: number, color: string | CanvasPattern) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  function dot(x: number, y: number, r: number, color: string) {
    ctx!.beginPath();
    ctx!.arc(x, y, r, 0, Math.PI * 2);
    ctx!.fillStyle = color;
    ctx!.fill();
  }
  // Anchor the visible ink, independent of platform font metrics.
  function print(
    str: string,
    x: number,
    y: number,
    w: number,
    h: number,
    family: string,
    weight: number,
    color = ink,
    align: 'left' | 'right' | 'center' = 'left',
  ) {
    ctx!.font = weight + ' 160px ' + family + ',sans-serif';
    const m = ctx!.measureText(str);
    const factor = Math.min(
      w / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight),
      h / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent),
    );
    ctx!.font = weight + ' ' + (160 * factor).toFixed(2) + 'px ' + family + ',sans-serif';
    const actual = ctx!.measureText(str);
    const width = actual.actualBoundingBoxLeft + actual.actualBoundingBoxRight;
    const height = actual.actualBoundingBoxAscent + actual.actualBoundingBoxDescent;
    ctx!.fillStyle = color;
    const offset = align === 'left' ? 0 : align === 'center' ? (w - width) / 2 : w - width;
    ctx!.fillText(
      str,
      x + offset + actual.actualBoundingBoxLeft,
      y + (h - height) / 2 + actual.actualBoundingBoxAscent,
    );
  }
  box(0, 0, 1080, 1350, paper);
  const pattern = ctx.createPattern(paperSheet, 'repeat');
  if (pattern) box(0, 0, 1080, 1350, pattern);
  box(0, 0, 1080, 128, ink);
  ctx.drawImage(logo, 55, 28, 67, 72);
  print(brand.name.toUpperCase(), 145, 42, 480, 44, 'Oswald', 700, paper);
  print('ТРЕНИРОВКА  /  ' + edition, 654, 50, 369, 25, 'Plex', 500, data.accent, 'right');
  box(0, 128, 1080, 841, data.accent);
  ctx.save();
  const grainPattern = ctx.createPattern(grain, 'repeat');
  ctx.globalCompositeOperation = 'soft-light';
  ctx.globalAlpha = 0.9;
  if (grainPattern) box(0, 128, 1080, 841, grainPattern);
  ctx.restore();
  for (let j = 0; j < 27; j++)
    for (let i = 0; i < 28; i++) {
      const distance = Math.hypot(i - 13, j - 13);
      if (distance < 13.45) dot(646 + i * 14, 172 + j * 14, 2.1 + i * 0.05, ink);
    }
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.translate(832, 341);
  ctx.rotate(0.113);
  ctx.drawImage(etch, -178, -178, 356, 356);
  ctx.restore();
  print(first, 55, 200, 548, 120, 'Oswald', 700);
  print(second, 55, 348, 548, 121, 'Oswald', 700);
  box(55, 543, 970, 3, ink);
  print(percent(score) + '%', 50, 583, 980, 336, 'Alumni', 850, ink, 'center');
  box(0, 966, 1080, 5, ink);
  print('ВЕРНЫХ ОТВЕТОВ', 56, 1026, 540, 38, 'Plex', 500);
  print(points + ' из ' + total, 620, 1014, 400, 57, 'Golos', 700, ink, 'right');
  const gap = 11;
  const segment = (968 - gap * (total - 1)) / total;
  for (let n = 0; n < total; n++) {
    const x = 56 + (segment + gap) * n;
    box(x, 1116, segment, 44, ink);
    if (n >= points) box(x + 3, 1119, segment - 6, 38, paper);
  }
  box(55, 1208, 970, 2, ink);
  print(address, 56, 1255, 609, 34, 'Plex', 500);
  ctx.save();
  ctx.translate(867, 1265);
  ctx.rotate(-0.08);
  print(
    mode === 'diagnostic' ? 'Восемь тем' : levelText[score.level],
    -153,
    -34,
    306,
    68,
    'Caveat',
    700,
    '#2046a8',
    'right',
  );
  ctx.restore();
  return cardPng(canvas);
}
