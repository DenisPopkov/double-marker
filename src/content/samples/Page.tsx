import { type BookCode } from './editions';
import { Sheet } from './print';
import { notes } from './notes';
import { intervals } from './intervals';

const pages = { P01: notes, P04: intervals };

export default function Page({ book, page }: { book: BookCode; page: number }) {
  const Contents = pages[book][page];
  return (
    <Sheet book={book} page={page}>
      <Contents />
    </Sheet>
  );
}
