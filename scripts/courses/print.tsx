import type { BookDetails } from '../../src/academy/model';
// file:// readers cannot give pdf.js permission to fetch another local file.
// Use the browser's ordinary PDF viewer. Pages still lead to the exact paper sheet.
export default function Print({ book }: { book: BookDetails }) {
  const n = Number(new URLSearchParams(location.search).get('paper'));
  const page = Number.isInteger(n) && n >= 1 && n <= book.pages ? n : 1;
  return (
    <div className="dk-block">
      <p>
        Страница {page} из {book.pages}. Если откроется обложка, введите номер страницы в программе для чтения
        PDF.
      </p>
      <a className="btn" href={'media/' + book.id + '/book.pdf#page=' + page}>
        Открыть страницу {page}
      </a>
    </div>
  );
}
