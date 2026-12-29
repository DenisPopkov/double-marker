import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLeft } from '../orientation/useLeft';
import { address, draft, kinds, type Form, type Place, type Selection, type Volume } from './location';
import './correction.css';

type Source = { place: Place; excerpt?: Selection; trigger?: HTMLElement };
const Report = createContext<((source: Source) => void) | null>(null);

export function Corrections({ book, children }: { book: Volume; children: ReactNode }) {
  const [source, open] = useState<Source>();
  return (
    <Report.Provider value={open}>
      {children}
      {source && <FormDialog book={book} source={source} close={() => open(undefined)} />}
    </Report.Provider>
  );
}
export function ReportButton({ place, excerpt, label = 'Сообщить об ошибке' }: Source & { label?: string }) {
  const open = useContext(Report);
  if (!open) return null;
  return (
    <button
      type="button"
      className="er-open"
      aria-haspopup="dialog"
      onClick={(event) => {
        open({ place, excerpt, trigger: event.currentTarget });
        if (excerpt) window.getSelection()?.removeAllRanges();
      }}
    >
      {label}
    </button>
  );
}
function FormDialog({ book, source, close }: { book: Volume; source: Source; close: () => void }) {
  const handed = useLeft();
  const ref = useRef<HTMLDialogElement>(null);
  const status = useRef<HTMLHeadingElement>(null);
  const [page, flip] = useState(source.place.type === 'print' ? source.place.page : 1);
  const [kind, choose] = useState<Form['kind']>('Опечатка'),
    [code, setCode] = useState('');
  const [left, adapt] = useState(handed),
    [comment, write] = useState(''),
    [suggestion, edit] = useState(''),
    [quote, include] = useState(!!source.excerpt);
  const [view, preview] = useState(false),
    [copied, tell] = useState('');
  const where = address(
    book,
    source.place.type === 'print' ? { type: 'print', page } : source.place,
    source.excerpt,
  );
  useEffect(() => {
    const modal = ref.current!,
      last = source.trigger ?? document.activeElement;
    modal.showModal();
    return () => {
      modal.close();
      if (last instanceof HTMLElement && last.isConnected) last.focus({ preventScroll: true });
      else if (source.excerpt) {
        const passage = Array.from(document.querySelectorAll<HTMLElement>('[data-passage]')).find(
          (node) => node.dataset.passage === source.excerpt?.section,
        );
        if (passage) {
          const temporary = !passage.hasAttribute('tabindex');
          if (temporary) passage.tabIndex = -1;
          passage.focus({ preventScroll: true });
          if (temporary)
            passage.addEventListener('blur', () => passage.removeAttribute('tabindex'), { once: true });
        }
      }
    };
  }, []);
  useEffect(() => {
    const h = status.current;
    if (h) {
      h.focus({ preventScroll: true });
      ref.current?.scrollTo(0, 0);
    }
  }, [view]);
  const item = where
    ? draft(book, {
        where,
        kind,
        code,
        left,
        comment,
        suggestion,
        quote: quote ? source.excerpt?.text : undefined,
      })
    : undefined;
  async function copy(s: string, body = false) {
    try {
      await navigator.clipboard.writeText(s);
      tell(body ? 'Описание скопировано. Вставьте его в поле описания на GitHub.' : 'Черновик скопирован.');
    } catch {
      tell('Браузер не разрешил копирование. Выделите текст в поле или скачайте TXT.');
      const field = ref.current?.querySelector('textarea');
      field?.focus();
      field?.select();
    }
  }
  function save(text: string) {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'DoubleMarker-' + book.id + '-page-' + where?.page + '.txt';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  return (
    <dialog
      className="er-dialog"
      ref={ref}
      aria-labelledby="er-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="er-head">
        <h2 id="er-title" tabIndex={-1} ref={status}>
          {view ? 'Проверьте черновик' : 'Сообщить об ошибке'}
        </h2>
        <button className="er-link" type="button" onClick={close}>
          Закрыть ×
        </button>
      </div>
      <p className="er-name">
        {book.id.toUpperCase()} · {book.title}
      </p>
      {where && item ? (
        <>
          {!view && source.place.type === 'print' && (
            <label>
              Страница PDF
              <select
                value={page}
                onChange={(e) => {
                  flip(Number(e.target.value));
                  setCode('');
                }}
              >
                {book.paper?.map((v, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1}. {v.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <p className="er-where">
            {where.label} · {where.section}
            {source.place.type !== 'print' && ' · стр. ' + where.page + ' в PDF'}
          </p>
          {!view ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (comment.trim()) preview(true);
              }}
            >
              {source.excerpt && (
                <>
                  <blockquote>{source.excerpt.text}</blockquote>
                  <label className="er-toggle">
                    <input type="checkbox" checked={quote} onChange={(e) => include(e.target.checked)} />
                    Включить цитату в черновик
                  </label>
                </>
              )}
              <div className="er-fields">
                <label>
                  В чём ошибка?
                  <select value={kind} onChange={(e) => choose(e.target.value as Form['kind'])}>
                    {kinds.map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </label>
                {!!where.codes.length && (
                  <label>
                    Аудиопример
                    <select value={code} onChange={(e) => setCode(e.target.value)}>
                      <option value="">Не указывать</option>
                      {where.codes.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              <label>
                Что проверить?
                <textarea
                  required
                  value={comment}
                  rows={3}
                  maxLength={1300}
                  onChange={(e) => write(e.target.value)}
                  placeholder="Укажите, в каком месте расходятся текст, схема или запись."
                />
              </label>
              <label>
                Как исправить (необязательно)
                <textarea value={suggestion} rows={2} maxLength={700} onChange={(e) => edit(e.target.value)} />
              </label>
              <label className="er-toggle">
                <input type="checkbox" checked={left} onChange={(e) => adapt(e.target.checked)} />
                Описываю версию для левшей
              </label>
              <p className="er-info">
                Сначала вы увидите черновик. Личные заметки, история занятий и записи с микрофона в него не
                попадают. Не добавляйте личные данные.
              </p>
              <button type="submit" className="btn ink" disabled={!comment.trim()}>
                Посмотреть черновик →
              </button>
            </form>
          ) : (
            <>
              <label>
                Текст сообщения
                <textarea
                  rows={9}
                  readOnly
                  value={item.text}
                  spellCheck={false}
                  onFocus={(e) => e.currentTarget.select()}
                />
              </label>
              <p className="er-info">
                Пока ничего не отправлено. По кнопке ниже GitHub получит текст из ссылки и откроет форму. Для
                публикации нужен вход в GitHub. После подтверждения сообщение будет видно всем.
              </p>
              {item.overflow && (
                <p className="er-notice">
                  Текст длинный. В ссылке только заголовок. Скопируйте описание и вставьте его в форму на
                  GitHub.
                </p>
              )}
              <div className="er-row">
                <button
                  className="er-link"
                  type="button"
                  onClick={() => {
                    tell('');
                    preview(false);
                  }}
                >
                  Исправить
                </button>
                <button
                  className="er-link"
                  type="button"
                  onClick={() => copy(item.overflow ? item.body : item.text, item.overflow)}
                >
                  {item.overflow ? 'Скопировать описание' : 'Скопировать'}
                </button>
                <button className="er-link" type="button" onClick={() => save(item.text)}>
                  Скачать TXT
                </button>
              </div>
              <p role="status">{copied}</p>
              <a
                className="btn ink"
                href={item.url}
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
                target="_blank"
              >
                Открыть форму на GitHub ↗
              </a>
            </>
          )}
        </>
      ) : (
        <p role="alert">Не удалось определить страницу. Закройте окно и откройте её в PDF.</p>
      )}
    </dialog>
  );
}
