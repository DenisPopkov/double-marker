import { readFile, stat } from 'node:fs/promises';
import { PDFDocument, ParseSpeeds } from 'pdf-lib';
import { editions, sku } from '../../src/data/catalog';
import { bookPath, readPath } from '../../src/data/presentation';
import { levelText } from '../../src/data/shelf';
import { inStart } from '../../src/academy/model';
import { packs, packPath, packFlow, workbookPages } from '../../src/data/packs';
import { levels } from '../../src/data/topics';
import { resources } from '../../server/reading-list';
import { workById } from '../../server/press';
import { audioIndex } from '../../server/press/pagination';
import { academySets } from '../../src/data/academy-sets';

type Cell = string | number;
function cell(value: Cell) {
  const raw = String(value)
    .replace(/[\r\n]+/g, ' ')
    .trim();
  if (/^[=+@-]/.test(raw)) throw Error('Недопустимая формула в CSV');
  return '"' + raw.replaceAll('"', '""') + '"';
}

// CLI only. Parse one book at a time without yielding after every hundred objects.
const pdfOptions = { parseSpeed: ParseSpeeds.Fastest, updateMetadata: false };
const origin = 'http://localhost:4321';
export async function ledger() {
  const header = [
    'Код',
    'Вид',
    'Название',
    'Уровень',
    'Содержание',
    'Страниц',
    'Глав или уроков',
    'Вопросов',
    'Практических листов',
    'Записей WAV',
    'Длительность WAV',
    'Страниц блокнота',
    'Байт PDF',
    'Байт блокнота',
    'Байт аудио ZIP',
    'Байт PDF для печати',
    'Байт MP4',
    'Описание',
    'Чтение',
    'Полный PDF',
    'Блокнот',
    'Аудио',
    'Для печати',
    'Видео',
    'Отдельные дорожки',
    'Программы',
    'Практика на сайте',
  ];
  const rows: Cell[][] = [header];
  function add(id: string, fields: Cell[], href: string, read: string, book: boolean) {
    const url = origin + '/api/editions/' + id + '/';
    const programs = academySets
      .filter((s) => s.parts.includes(id))
      .map((s) => s.title)
      .join(' · ');
    const tools = resources
      .filter((r) => r.any.includes(id) && /^\/(?:school|tools)\//.test(r.path))
      .map((r) => r.title)
      .join(' · ');
    const columns = [
      ...fields,
      origin + href,
      origin + read,
      url + 'file',
      ...['notebook.pdf', 'audio.zip', 'print.pdf', 'demo.mp4'].map((ext) => (book ? url + ext : '')),
      ['p45', 'p46'].includes(id) ? url + 'tracks.zip' : '',
      programs,
      tools,
    ];
    if (columns.length !== header.length) throw Error('Неверная строка CSV ' + id);
    rows.push(columns);
  }
  for (const b of editions) {
    const id = sku(b),
      f = b.facts!;
    const pdf = await readFile(
      inStart(id) ? 'public/samples/' + b.id + '.pdf' : 'private/editions/' + id + '.pdf',
    );
    const notebook = await readFile('private/notebooks/' + id + '.pdf');
    const practice = (await PDFDocument.load(notebook, pdfOptions)).getPageCount();
    const videoBytes = (await stat('private/demos/' + id + '.mp4')).size;
    const seconds = Math.round(
      audioIndex(workById(id)!).reduce(
        (t, { clip }) => t + (clip.events.reduce((n, e) => n + e[1], 0) * 30) / clip.bpm,
        0,
      ),
    );
    const clock = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':');
    if (
      pdf.length !== f.bytes ||
      (await PDFDocument.load(pdf, pdfOptions)).getPageCount() !== b.pages ||
      (await stat('private/paper/' + id + '-print.pdf')).size !== f.paperBytes ||
      (await stat('private/audio/' + id + '.zip')).size !== f.audioBytes
    )
      throw Error('Сверьте файлы книги ' + b.id);
    add(
      id,
      [
        b.id,
        b.format,
        b.title,
        levelText(b.level),
        f.goal,
        b.pages,
        f.contents.length,
        f.tasks,
        f.sheets!,
        f.tracks!,
        clock,
        practice,
        f.bytes,
        notebook.byteLength,
        f.audioBytes!,
        f.paperBytes!,
        videoBytes,
      ],
      bookPath(b),
      readPath(b),
      true,
    );
  }
  for (const p of packs) {
    const data = await readFile('private/workbooks/' + p.id + '.pdf');
    const n = workbookPages(p);
    if ((await PDFDocument.load(data, pdfOptions)).getPageCount() !== n) throw Error('Сверьте тетрадь ' + p.id);
    const skill = Array.from(new Set(p.items.map((i) => i.level)))
      .sort()
      .map((k) => levels[k])
      .join(' / ');
    add(
      p.id,
      [
        p.number,
        p.kind === 'level' ? 'По уровню' : 'По теме',
        p.title,
        skill,
        p.description,
        n,
        p.items.length,
        '',
        '',
        '',
        '',
        '',
        data.length,
        '',
        '',
        '',
        '',
      ],
      packPath(p),
      p.items[0].href + '?via=' + packFlow(p),
      false,
    );
  }
  return '\uFEFF' + rows.map((row) => row.map(cell).join(';')).join('\r\n') + '\r\n';
}
