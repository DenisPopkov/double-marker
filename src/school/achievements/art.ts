export const ink = '#171a1d',
  paper = '#fffaf0',
  yellow = '#ffd600',
  red = '#ff632e',
  blue = '#2342a1';
export const colors = [red, yellow, '#87cde6', '#d1ec56', '#ee87bd', '#c0a4f7', '#ffa75d'];
export const pick =
  'M0 -55 C46 -55 67 -41 60 -8 C54 18 20 72 0 72 C-20 72 -54 18 -60 -8 C-67 -41 -46 -55 0 -55 Z';
// Single-stroke emblems in a 64 × 64 square. Each symbol corresponds to one learning path.
export const emblems = [
  'M32 9 Q59 9 54 28 Q49 46 32 56 Q15 46 10 28 Q5 9 32 9Z M20 25 h4 m16 0h4',
  'M10 52 L23 12 H38 L53 52 Z M15 40 H47 M27 47 L49 10 M40 18 L47 22',
  'M14 27 C13 13 25 8 34 9 S54 19 48 32 C44 40 38 40 36 47 S23 59 19 49 M23 27 C24 14 44 19 38 30 L31 37 Q25 42 24 36',
  'M24 40 V14 L50 9 V35 M24 23 L50 18 M24 40 a8 6 -18 1 1 -16 5 a8 6 -18 1 1 16 -5 M50 35 a8 6 -18 1 1 -16 5 a8 6 -18 1 1 16 -5',
  'M34 6 L12 36 H29 L24 58 L53 23 H36 L43 6 Z',
  'M12 50 L15 38 L43 9 Q47 5 54 13 L53 18 L24 47 Z M37 16 L47 26 M16 37 L25 46 M34 52 H55',
  'M10 28 V36 M17 18 V46 M25 10 V54 M33 23 V41 M41 15 V49 M49 22 V42 M56 29 V35',
];
export const spark = 'M0 -46 Q5 -5 38 0 Q5 4 0 46 Q-5 4 -38 0 Q-5 -5 0 -46Z';
export function wheel(count: number, outer: number, inner: number) {
  return (
    Array.from({ length: count * 2 }, (_, i) => {
      const a = (i * Math.PI) / count,
        r = i % 2 ? inner : outer;
      return (i ? 'L' : 'M') + (Math.cos(a) * r).toFixed(1) + ' ' + (Math.sin(a) * r).toFixed(1);
    }).join('') + 'Z'
  );
}
export const rosette = wheel(40, 174, 164);
export const ribbon = 'M-117 86 L-186 307 L-121 279 L-84 338 L-14 107Z';
export type Art = {
  label: string;
  title: string;
  sub: string;
  footer: string;
  date: string;
  index: number;
  branch: number;
};
export type Diploma = {
  name: string;
  program: string;
  number: number;
  count: number;
  day: string;
  level: string;
};
export const formatDay = (s: string) => s.split('-').reverse().join('.');
export const serial = (n: number) => String(n + 1).padStart(2, '0');
export const humanName = (v: string) =>
  v
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu, '')
    .replace(/\s+/gu, ' ')
    .trim()
    .slice(0, 64);
export async function typeReady() {
  if ('fonts' in document)
    await Promise.all(
      ['700 54px Oswald', '600 54px Golos', '500 42px Plex'].map((f) =>
        document.fonts.load(f, 'Двойная метка'),
      ),
    );
}
type Face = 'Golos' | 'Oswald' | 'Plex';
function tools(c: CanvasRenderingContext2D) {
  function rect(x: number, y: number, w: number, h: number, color = ink) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function path(d: string, fill?: string, line = ink, weight = 0) {
    const p = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    if (weight) {
      c.lineWidth = weight;
      c.strokeStyle = line;
      c.stroke(p);
    }
  }
  function disc(x: number, y: number, r: number, fill?: string, line = ink, w = 0) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (w) {
      c.strokeStyle = line;
      c.lineWidth = w;
      c.stroke();
    }
  }
  function spot(x: number, y: number, s: number, rotation: number, f: () => void) {
    c.save();
    c.translate(x, y);
    c.rotate(rotation);
    c.scale(s, s);
    f();
    c.restore();
  }
  function text(
    str: string,
    x: number,
    y: number,
    size: number,
    limit: number,
    font: Face = 'Golos',
    color = ink,
    align: CanvasTextAlign = 'left',
    weight = font === 'Plex' ? 500 : font === 'Oswald' ? 700 : 600,
  ) {
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'alphabetic';
    const apply = (s: number) => {
      c.font = weight + ' ' + s + 'px ' + font;
    };
    apply(size);
    const w = c.measureText(str).width;
    if (w > limit) apply(Math.floor((size * limit) / w));
    c.fillText(str, x, y, limit);
  }
  function brand(x: number, y: number, s: number) {
    spot(x, y, s, 0, () => {
      path(pick, red);
      disc(-18, -5, 11, ink);
      disc(18, -5, 11, ink);
      text('ДВОЙНАЯ МЕТКА', 90, 10, 60, 530, 'Oswald');
      text('ШКОЛА ГИТАРЫ', 92, 54, 26, 440, 'Plex');
    });
  }
  function seal(branch?: number) {
    const accent = branch === undefined ? yellow : colors[branch];
    if (branch === undefined) {
      path(ribbon, blue);
      path('M-104 133 L-150 283 M-74 127 L-117 267 M-46 133 L-93 288', undefined, paper, 1.7);
      c.save();
      c.scale(-1, 1);
      path(ribbon, red);
      path('M-104 133 L-150 283 M-74 127 L-117 267 M-46 133 L-93 288', undefined, ink, 1.7);
      c.restore();
    }
    path(rosette, accent, ink, 3);
    disc(0, 0, 150, ink);
    for (let i = 0; i < 10; i++) disc(0, 0, 106 + i * 4, undefined, '#6b6b69', 1.1);
    disc(0, 0, 96, accent);
    disc(0, 0, 89, undefined, ink, 1.6);
    if (branch === undefined) {
      spot(0, 0, 1.07, 0, () => {
        path(pick, ink);
        disc(-18, -5, 11, accent);
        disc(18, -5, 11, accent);
      });
    } else {
      spot(-62, -62, 1.94, 0, () => {
        c.lineCap = 'round';
        c.lineJoin = 'round';
        path(emblems[branch], undefined, ink, 4.6);
      });
    }
  }
  return { rect, path, spot, disc, text, brand, seal };
}
function surface(canvas: HTMLCanvasElement, w: number, h: number) {
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  if (!c) throw Error('Браузер не смог подготовить изображение.');
  return tools(c);
}
export function drawDiploma(canvas: HTMLCanvasElement, d: Diploma) {
  const { rect, spot, disc, text, brand, seal, path } = surface(canvas, 2970, 2100);
  rect(0, 0, 2970, 2100, paper);
  // A quiet outer margin keeps the frame inside ordinary printer limits.
  rect(104, 104, 2762, 1892);
  rect(111, 111, 2748, 1878, paper);
  rect(139, 139, 2692, 1822);
  rect(141, 141, 2688, 1818, paper);
  brand(296, 281, 1.18);
  text('ПРОГРАММА   /   ' + serial(d.number), 2715, 305, 43, 850, 'Plex', ink, 'right');
  rect(231, 407, 2486, 4);
  rect(231, 407, 696, 16, red);
  for (let j = 0; j < 6; j++) {
    const y = 715 + j * 97;
    path('M1930 ' + (y + 225) + ' Q2300 ' + y + ' 2716 ' + (y - 200), undefined, '#8b8073', 3);
    disc(1930, y + 225, 8, ink);
  }
  spot(2356, 876, 1.88, 0.17, () => seal());
  spot(2743, 1157, 1.25, 0, () => path(spark, ink));
  spot(1951, 681, 1.7, 0, () => path(spark, red));
  spot(2504, 510, 0.75, 0, () => path(spark, ink));
  text('СЕРТИФИКАТ', 218, 751, 305, 1620, 'Oswald');
  text('О САМОСТОЯТЕЛЬНОМ ПРОХОЖДЕНИИ', 236, 866, 61, 1550, 'Plex', blue);
  const name = humanName(d.name);
  if (name) {
    text('ИМЯ УЧАСТНИКА', 235, 1010, 37, 1550, 'Plex');
    text(name, 230, 1152, 118, 1615);
  }
  text('ПРОГРАММА ШКОЛЫ', 235, name ? 1285 : 1065, 37, 1400, 'Plex');
  text(d.program, 226, name ? 1439 : 1245, 138, 1660, 'Oswald');
  text(d.level + '    /    Пройдено этапов · ' + d.count + ' из ' + d.count, 235, 1551, 48, 1690);
  rect(231, 1655, 2486, 4);
  text('ДАТА ВЫДАЧИ', 235, 1745, 35, 580, 'Plex', blue);
  text(formatDay(d.day), 232, 1845, 68, 640, 'Oswald');
  text('Основание — отметки участника о выполнении всех этапов.', 1010, 1765, 44, 1685);
  text('Для личного портфолио. Не присваивает квалификацию.', 1010, 1843, 42, 1685, 'Golos', ink, 'left', 400);
}
export function drawBadge(canvas: HTMLCanvasElement, d: Art) {
  const { text, rect, seal, spot, brand } = surface(canvas, 1400, 1400);
  rect(0, 0, 1400, 1400, paper);
  rect(46, 46, 1308, 1308);
  rect(51, 51, 1298, 1298, paper);
  brand(143, 143, 0.78);
  text(d.label + '  /  ' + serial(d.index), 1236, 162, 34, 590, 'Plex', ink, 'right');
  rect(105, 234, 1190, 3);
  spot(700, 612, 1.87, 0, () => seal(d.branch));
  text(d.sub, 700, 1052, 40, 1140, 'Plex', blue, 'center');
  text(d.title, 700, 1185, 98, 1160, 'Oswald', ink, 'center');
  text(d.footer + '   /   ' + formatDay(d.date), 700, 1292, 32, 1130, 'Plex', ink, 'center');
}
export function png(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((ok, fail) =>
    canvas.toBlob((b) => (b ? ok(b) : fail(new Error('Не удалось создать изображение.'))), 'image/png'),
  );
}
export async function pdf(canvas: HTMLCanvasElement, plan: string) {
  const [{ PDFDocument, PageSizes }, bytes] = await Promise.all([
    import('pdf-lib'),
    png(canvas).then((b) => b.arrayBuffer()),
  ]);
  const file = await PDFDocument.create();
  file.setTitle('Двойная метка · ' + plan);
  file.setSubject('Самостоятельное прохождение программы');
  file.setCreator('Двойная метка');
  file.setLanguage('ru-RU');
  const [h, w] = PageSizes.A4;
  const page = file.addPage([w, h]);
  page.drawImage(await file.embedPng(bytes), { x: 0, y: 0, width: w, height: h });
  return new Blob([new Uint8Array(await file.save())], { type: 'application/pdf' });
}
