import { editions, sku, type Book } from '../../../src/data/catalog';
import { bookPath, readPath, coverFor } from '../../../src/data/presentation';
import { leftFiles } from '../../../src/school/orientation/editions';
import { workById } from '../../press';
import { rev } from '../../press/pagination';
import { secondPasses } from '../../press/second-pass';
import { notes } from './notes';

// Dates use the author calendar of each publication commit (+06:00).
// They identify releases. Individual manuscript edits may predate them.
const deliveries = [
  { through: 59, date: '2026-12-28', sha: '59a7a8e6f8b7f5dbee9cb1adb8913f4641712f40' },
  { through: 68, date: '2026-12-28', sha: '5c2577fe77b2a9f3eaccab85276ec4a513be138c' },
  { through: 78, date: '2026-12-28', sha: '916d7b09adbe2ed5d2934aab2cc42ef539a412fa' },
  { through: 88, date: '2026-12-28', sha: 'dc2088b1a2af2f00b2d4285356e9e9e7e5a90025' },
  { through: 100, date: '2026-12-29', sha: 'decc2ba9aad6850c803278a13355b623751129d1' },
];
export const webDate = '2026-12-29';
export const calendar = (iso: string) =>
  new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
    .format(new Date(iso))
    .replace(/\s*г\.$/, '');
const root = 'https://github.com/DenisPopkov/double-marker/';
const journal = (sha: string, name: string) => root + 'blob/' + sha + '/docs/academy/' + name + '.md';
export const webReport = journal('a480ad2a7c42d1ba5dfbda7ff83627f0198caedf', 'editorial');
export function record(book: Book) {
  const id = sku(book);
  const work = workById(id);
  const publication = deliveries.find((v) => v.through >= Number(id.slice(1)));
  const note = notes[book.id];
  if (!work || !publication || !note) throw Error('В журнале нет ' + book.id);
  const { date, sha } = publication,
    read = readPath(book);
  const page = (n: number) => read + '?chapter=' + n;
  const updates = note.changes.map(([from, last, text]) => {
    if (!work.units[from - 1] || !work.units[last - 1] || from > last)
      throw Error('Диапазон правки ' + book.id);
    return {
      from,
      last,
      text,
      link: page(from),
      label: from === last ? 'Глава ' + from : 'Главы ' + from + '–' + last,
    };
  });
  const extra = Object.entries(secondPasses)
    .filter(([key]) => key.startsWith(id + '.'))
    .map(([key, entry]) => {
      const [, raw, part] = key.split('.');
      const n = Number(raw),
        k = Number(part.slice(1)),
        isSheet = part[0] === 's';
      const unit = work.units[n - 1];
      if (!(isSheet ? unit.sheets[k - 1] : unit.tasks[k - 1])) throw Error('Пример ' + key);
      return {
        title: entry.title,
        code: key,
        loc: 'Гл. ' + n + (isSheet ? ' · Лист ' : ' · Задание ') + k,
        link: page(n) + (isSheet ? '&sheet=' : '&task=') + k,
      };
    });
  const sounds = work.units.flatMap((unit, i) =>
    unit.tasks.flatMap((q, k) => (q.ear ? [page(i + 1) + '&task=' + (k + 1)] : [])),
  );
  return {
    id,
    book: bookPath(book),
    read,
    code: book.id,
    title: book.title,
    version: rev(work),
    tint: coverFor(book).colour,
    pages: book.pages,
    chapters: work.units.length,
    date,
    sha,
    webDate,
    updates,
    sounds,
    extra,
    left: !!leftFiles(id),
    report: journal(sha, 'review-' + note.journal),
    appendix: book.id === 'P100' ? journal(sha, 'review-directory') : undefined,
    commit: root + 'commit/' + sha,
  };
}
export const history = editions.map(record).sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
export const sources = new Set([
  webReport,
  ...history.flatMap((r) => [r.commit, r.report, ...(r.appendix ? [r.appendix] : [])]),
]);
