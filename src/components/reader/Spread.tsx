import { publicBase } from '../../lib/host';
import { PdfLeaf } from './PdfLeaf';
import { useState } from 'react';
export interface PrintBook {
  id: string;
  pages: { title: string; link: string }[];
}
function Page({ book, page }: { book: PrintBook; page: number }) {
  const [error, setError] = useState('');
  const leaf = book.pages[page];
  if (!leaf)
    return (
      <div className="dm-end" aria-hidden="true">
        <b>••</b>Двойная метка
      </div>
    );
  if(publicBase)return <PdfLeaf key={page} id={book.id} n={page+1} title={leaf.title}/>;
  const src = `/api/editions/${book.id}/pages/${page + 1}.webp`;
  if (error === src)
    return (
      <div className="dm-end" role="alert">
        Не удалось открыть страницу.{' '}
        <button type="button" onClick={() => setError('')}>
          Повторить
        </button>
      </div>
    );
  return (
    <img
      className="dm-paper"
      alt={`Стр. ${page + 1}. ${leaf.title}`}
      src={src}
      onError={() => setError(src)}
      draggable={false}
    />
  );
}

export interface Turn {
  previous: number;
  forward: boolean;
  id: number;
}

/**
 * The previous and next pages are the two sides of one turning sheet.
 * Everything between them is temporary and hidden from assistive technology.
 */
export default function Spread({
  book,
  first,
  single,
  turn,
  onTurnEnd,
}: {
  book: PrintBook;
  first: number;
  single: boolean;
  turn: Turn | null;
  onTurnEnd: () => void;
}) {
  const left = turn?.forward;
  const oldSide = (turn?.previous ?? 0) + (left && !single ? 1 : 0);
  return (
    <>
      <div className="dm-leaf">
        <Page book={book} page={first} />
      </div>
      {!single && (
        <div className="dm-leaf">
          <Page book={book} page={first + 1} />
        </div>
      )}
      {turn && (
        <div
          key={turn.id}
          aria-hidden="true"
          data-direction={turn.forward ? 'forward' : 'back'}
          className="dm-turn"
        >
          {!single && (
            <div className="dm-turn-static dm-leaf">
              <Page book={book} page={turn.previous + (left ? 0 : 1)} />
            </div>
          )}
          <div
            className="dm-turn-leaf"
            onAnimationEnd={(e) => {
              if (e.currentTarget === e.target) onTurnEnd();
            }}
          >
            <div className="dm-face dm-front">
              <Page book={book} page={oldSide} />
            </div>
            {!single && (
              <div className="dm-face dm-back">
                <Page book={book} page={first + (left ? 0 : 1)} />
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
