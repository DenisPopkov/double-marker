import { dirname } from 'node:path';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import { brand } from '../src/config/brand';
import { guides } from '../src/data/guides';

for (const family of ['oswald', 'golos', 'plex-mono'])
  if (!GlobalFonts.registerFromPath('public/fonts/' + family + '.woff2', 'DM' + family))
    throw Error('Font ' + family);
const cache = new Map<string, ReturnType<typeof loadImage>>();
async function art(name: string) {
  if (!cache.has(name)) cache.set(name, loadImage(await readFile(name)));
  return cache.get(name)!;
}
const colors = ['#ffd600', '#d1ec56', '#ff8654', '#7dd0c7', '#ff8abc'];
const category: Record<string, string> = {
  lessons: 'Урок',
  tools: 'Тренажёр',
  read: 'Читать онлайн',
  guides: 'Разбор',
  books: 'Издания',
  packs: 'Тетрадь',
  programs: 'Программы',
  learn: 'Маршрут',
  topics: 'Тема',
  gear: 'Оборудование',
  chords: 'Аккорды',
  notes: 'Ноты',
  theory: 'Теория',
  scales: 'Гаммы',
};
const illustration: Record<string, string> = {
  tools: 'hands',
  read: 'notes',
  books: 'tape',
  learn: 'harmony',
  gear: 'pedals',
  chords: 'hands',
  scales: 'notes',
  notes: 'notes',
  en: 'guitars',
  programs: 'tape',
};
const wrap = (text: string, measure: (x: string) => number) => {
  const lines = [''];
  for (const word of text.split(/\s+/)) {
    const line = lines.at(-1);
    const candidate = line ? line + ' ' + word : word;
    if (line && measure(candidate) > 673) lines.push(word);
    else lines[lines.length - 1] = candidate;
  }
  return lines;
};
export async function makePoster(file: string, path: string, rawTitle: string) {
  const [, section, id = ''] = path.split('/');
  const title = rawTitle
    .replace(' — ' + brand.name, '')
    .replace(brand.name + ' — ', '')
    .replace('Набор «', '«');
  const hint = id.split('-')[0];
  const name =
    guides.find((g) => g.slug === id)?.art ||
    (existsSync('public/assets/etch-' + hint + '.webp') ? hint : illustration[section] || 'guitars');
  const color = colors[Array.from(id || section).reduce((a, c) => a + c.charCodeAt(0), 0) % colors.length];
  const canvas = createCanvas(1200, 630),
    ctx = canvas.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1200, 630);
  ctx.fillStyle = '#151515';
  ctx.fillRect(0, 0, 1200, 115);
  ctx.fillRect(48, 540, 1104, 4);
  ctx.save();
  ctx.translate(80, 58);
  ctx.rotate(-0.21);
  ctx.drawImage(await art('public/mark.svg'), -32, -33, 64, 68);
  ctx.restore();
  ctx.font = '700 42px DMoswald';
  ctx.fillStyle = '#fffaf0';
  ctx.fillText(brand.name.toUpperCase(), 128, 75);
  ctx.textAlign = 'right';
  ctx.font = '500 24px DMplex-mono';
  ctx.fillText(section === 'en' ? 'GUITAR PRACTICE' : (category[section] || 'Гитара').toUpperCase(), 1150, 69);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#151515';
  let size = 103,
    lines: string[] = [];
  for (; size >= 32; size--) {
    ctx.font = '700 ' + size + 'px DMoswald';
    lines = wrap(title.toUpperCase(), (s) => ctx.measureText(s).width);
    if (lines.every((x) => ctx.measureText(x).width <= 673) && lines.length * size * 1.16 <= 366) break;
  }
  if (size < 32) throw Error('Длинный заголовок ' + path);
  const lineHeight = size * 1.15;
  lines.forEach((line, i) =>
    ctx.fillText(line, 49, 326 + size * 0.35 + (i - (lines.length - 1) / 2) * lineHeight),
  );
  ctx.font = '600 27px DMgolos';
  ctx.fillText(
    section === 'en' ? 'Notes    /    Chords    /    Practice' : 'Ноты    /    Аккорды    /    Практика',
    48,
    598,
  );
  ctx.fillRect(1080, 579, 72, 4);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#151515';
  ctx.beginPath();
  ctx.moveTo(1133, 564);
  ctx.lineTo(1153, 581);
  ctx.lineTo(1133, 598);
  ctx.stroke();
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(await art('public/assets/etch-' + name + '.webp'), 751, 133, 393, 393);
  ctx.globalAlpha = 0.13;
  const grain = await art('public/assets/grain.webp');
  ctx.fillStyle = ctx.createPattern(grain, 'repeat')!;
  ctx.fillRect(0, 0, 1200, 630);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, await canvas.encode('jpeg', 87));
}
