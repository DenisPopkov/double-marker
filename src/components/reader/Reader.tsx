import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import type { BookDetails } from '../../academy/model';
const pad = (n: number) => String(n).padStart(2, '0');
import Spread, { type Turn } from './Spread';
import './reader.css';

const glyphs = {
  previous: 'M21 12H3m8-8-8 8 8 8',
  next: 'M3 12h18m-8-8 8 8-8 8',
  drop: 'm6 9 6 6 6-6',
  out: 'M5 12h14',
  in: 'M5 12h14M12 5v14',
  open: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  close: 'M9 3v6H3m12-6v6h6m0 6h-6v6M3 15h6v6',
  link: 'M4 20 20 4M4 4h16v16',
};

function Icon({ name, size = 22 }: { name: keyof typeof glyphs; size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      strokeWidth="2"
      stroke="currentColor"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={glyphs[name]} />
    </svg>
  );
}

const zooms = [1, 1.25, 1.5, 2, 2.5, 3];
const clamp = (n: number, max: number) => Math.min(Math.max(n, 0), max);
type Gesture = { x: number; y: number; left: number; top: number; drag: boolean };

export default function PrintReader({ book, pageChanged }: { book: BookDetails; pageChanged?:(number:number)=>void }) {
  const root = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const fullscreenButton = useRef<HTMLButtonElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const returnScroll = useRef<number | null>(null);
  const focalPoint = useRef<{ x: number; y: number } | null>(null);
  const [fullscreen, setFullscreen] = useState<'native' | 'dialog' | null>(null);
  const [dialogHeight, setDialogHeight] = useState(0);
  const [narrow, setNarrow] = useState<boolean | null>(null);
  const single = narrow ?? false;
  const [page, setPage] = useState(0);
  useEffect(() => {pageChanged?.(page + 1)}, [page, pageChanged]);
  const [zoomIndex, setZoomIndex] = useState(0);
  const [turn, setTurn] = useState<Turn | null>(null);
  const info = Array.from({ length: book.pages }, (_, i) => {
    const nav = book.paper?.[i];
    const chapter = nav?.chapter ?? Math.max(1, (book.starts ?? []).filter((n) => n <= i + 1).length);
    return {
      title: i === 0 ? book.title : nav?.title || book.contents[chapter - 1],
      link: '?chapter=' + chapter + (nav?.task ? '&task=' + nav.task : nav?.leaf ? '&sheet=' + nav.leaf : ''),
    };
  });
  const count = info.length;
  const step = single ? 1 : 2;
  const first = Math.floor(page / step) * step;
  const last = Math.min(first + step - 1, count - 1);
  const scale = zooms[zoomIndex];
  const link = info[page].link;
  const key = `dm-reader-${book.id}`;

  // A bookmark belongs to this history entry. Returning from the instrument
  // restores the spread without pushing unwanted "back" steps while paging.
  useEffect(() => {
    const pos = Number(new URLSearchParams(location.search).get('paper'));
    const saved: unknown = history.state?.[key] ?? (Number.isSafeInteger(pos) && pos >= 1 ? pos - 1 : 0);
    if (typeof saved === 'number' && Number.isInteger(saved)) setPage(clamp(saved, count - 1));
    function onChange() {
      setFullscreen(document.fullscreenElement === root.current ? 'native' : null);
      setTurn(null);
    }
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, [key, count]);

  useLayoutEffect(() => {
    if (fullscreen === 'dialog') {
      if (!dialog.current?.open) dialog.current?.showModal();
      fullscreenButton.current?.focus({ preventScroll: true });
    } else if (returnScroll.current !== null) {
      // WebKit can clamp scrollY while the dialog and its placeholder swap.
      window.scrollTo({ top: returnScroll.current, behavior: 'instant' });
      returnScroll.current = null;
      fullscreenButton.current?.focus({ preventScroll: true });
    }
    const frame = fullscreen === 'dialog' ? dialog.current : root.current;
    if (!frame) return;
    const landscapePhone = matchMedia('(pointer: coarse) and (max-height: 540px)');
    const measure = () => {
      setTurn(null);
      setNarrow(frame.clientWidth < 720 || landscapePhone.matches);
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(frame);
    landscapePhone.addEventListener('change', measure);
    return () => {
      resize.disconnect();
      landscapePhone.removeEventListener('change', measure);
    };
  }, [fullscreen]);

  // Keep the same passage in view when changing magnification or moving
  // the pages into the fullscreen dialog. Use fractions of the entire paper.
  function rememberPosition() {
    const frame = surface.current;
    if (!frame) return;
    focalPoint.current = {
      x: (frame.scrollLeft + frame.clientWidth / 2) / frame.scrollWidth,
      y: (frame.scrollTop + frame.clientHeight / 2) / frame.scrollHeight,
    };
  }
  useLayoutEffect(() => {
    const frame = surface.current;
    const point = focalPoint.current;
    if (!frame || !point) return;
    frame.scrollLeft = point.x * frame.scrollWidth - frame.clientWidth / 2;
    frame.scrollTop = point.y * frame.scrollHeight - frame.clientHeight / 2;
    focalPoint.current = null;
  }, [scale, fullscreen]);

  function changePage(dest: number) {
    const to = clamp(dest, count - 1);
    if (to === page) return;
    const animate =
      (to < first || to > last) && scale === 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTurn(animate ? { previous: first, forward: to > first, id: performance.now() } : null);
    setPage(to);
    surface.current?.scrollTo(0, 0);
    try {
      history.replaceState({ ...history.state, [key]: to }, '');
    } catch {
      /* optional bookmark */
    }
  }
  function zoom(n: number) {
    const next = clamp(n, zooms.length - 1);
    if (next === zoomIndex) return;
    rememberPosition();
    setTurn(null);
    setZoomIndex(next);
  }
  function closeDialog() {
    rememberPosition();
    returnScroll.current = window.scrollY;
    dialog.current?.close();
    setFullscreen(null);
  }
  async function toggleScreen() {
    setTurn(null);
    if (fullscreen === 'dialog') return closeDialog();
    rememberPosition();
    if (document.fullscreenElement && document.fullscreenElement === root.current)
      return document.exitFullscreen();
    if (document.fullscreenEnabled && root.current?.requestFullscreen) {
      try {
        await root.current.requestFullscreen();
        return;
      } catch {
        /* Embedded views and iPhone Safari can reject element fullscreen. */
      }
    }
    // Keep the scrolled document in place while the reader lives in the top layer.
    setDialogHeight(root.current?.offsetHeight ?? 0);
    setFullscreen('dialog');
  }
  function keyDown(e: KeyboardEvent) {
    if (e.metaKey || e.altKey || e.ctrlKey || e.target instanceof HTMLSelectElement) return;
    if (e.key === '0') zoom(0);
    else if (e.key === '+' || e.key === '=') zoom(zoomIndex + 1);
    else if (e.key === '-') zoom(zoomIndex - 1);
    else if (e.key === 'PageDown') changePage(first + step);
    else if (e.key === 'PageUp') changePage(first - step);
    else if (e.key === 'Home') changePage(0);
    else if (e.key === 'End') changePage(count - 1);
    else if (e.key.startsWith('Arrow') && scale > 1) {
      const arrows: Record<string, [number, number]> = {
        ArrowLeft: [-75, 0],
        ArrowRight: [75, 0],
        ArrowUp: [0, -75],
        ArrowDown: [0, 75],
      };
      surface.current?.scrollBy(...arrows[e.key]);
    } else if (e.key === 'ArrowRight') changePage(first + step);
    else if (e.key === 'ArrowLeft') changePage(first - step);
    else return;
    e.preventDefault();
  }
  function swipe(dx: number, dy: number) {
    if (scale === 1 && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      changePage(first + (dx > 0 ? -step : step));
    }
  }
  // Keep the finger gesture on the sheet. A second touch or a vertical
  // scroll belongs to Safari. No passive listener can block either gesture.
  useEffect(() => {
    const sheet = surface.current;
    if (!sheet || scale !== 1) return;
    let finger: Touch | undefined;
    const start = (e: TouchEvent) => {
      finger = e.touches.length === 1 ? e.touches[0] : undefined;
    };
    const move = (e: TouchEvent) => {
      const tip = e.touches[0];
      if (
        !finger ||
        e.touches.length !== 1 ||
        tip.identifier !== finger.identifier ||
        Math.abs(tip.clientY - finger.clientY) > Math.max(16, Math.abs(tip.clientX - finger.clientX))
      )
        finger = undefined;
    };
    const end = (e: TouchEvent) => {
      const tip = e.changedTouches[0];
      if (finger && !e.touches.length && tip?.identifier === finger.identifier) {
        swipe(tip.clientX - finger.clientX, tip.clientY - finger.clientY);
      }
      finger = undefined;
    };
    const cancel = () => {
      finger = undefined;
    };
    const options = { passive: true, capture: true };
    sheet.addEventListener('touchstart', start, options);
    sheet.addEventListener('touchmove', move, options);
    sheet.addEventListener('touchend', end, options);
    sheet.addEventListener('touchcancel', cancel, options);
    return () => {
      sheet.removeEventListener('touchstart', start, options);
      sheet.removeEventListener('touchmove', move, options);
      sheet.removeEventListener('touchend', end, options);
      sheet.removeEventListener('touchcancel', cancel, options);
    };
  }, [first, step, scale, fullscreen]);

  function pointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'touch') return;
    if (!e.isPrimary || e.button !== 0) {
      gesture.current = null;
      return;
    }
    const drag = e.pointerType === 'mouse' && scale !== 1;
    if (!drag && (e.pointerType === 'mouse' || scale !== 1)) return;
    const target = e.currentTarget;
    gesture.current = { x: e.clientX, y: e.clientY, top: target.scrollTop, left: target.scrollLeft, drag };
    target.setPointerCapture(e.pointerId);
  }
  function pointerMove(e: PointerEvent<HTMLDivElement>) {
    const start = gesture.current;
    if (!start?.drag) return;
    e.currentTarget.scrollTo(start.left + start.x - e.clientX, start.top + start.y - e.clientY);
  }
  function pointerUp(e: PointerEvent<HTMLDivElement>) {
    const start = gesture.current;
    gesture.current = null;
    if (!start || start.drag) return;
    swipe(e.clientX - start.x, e.clientY - start.y);
  }

  const content = (
    <div
      className="dm-reader"
      role="region"
      aria-label={`Просмотр издания ${book.title}`}
      data-full={!!fullscreen}
      data-single={narrow}
    >
      <div className="dm-reader-layout">
        <div className="dm-reader-paper">
          <div
            ref={surface}
            tabIndex={0}
            role="group"
            data-zoomed={scale > 1}
            aria-label={
              scale > 1
                ? 'Перетащите лист или используйте стрелки для перемещения'
                : 'Листайте стрелками влево и вправо'
            }
            className="dm-reader-view"

            onPointerDown={pointerDown}
            onPointerMove={pointerMove}
            onPointerUp={pointerUp}
            onPointerCancel={() => {
              gesture.current = null;
            }}
          >
            <div className="dm-spread" style={{ width: `${scale * 100}%` }}>
              <Spread
                book={{ id: book.id, pages: info }}
                first={first}
                single={single}
                turn={turn}
                onTurnEnd={() => setTurn(null)}
              />
            </div>
          </div>
          {scale > 1 && (
            <span className="dm-reader-pan" aria-hidden="true">
              Перемещайте лист мышью или стрелками
            </span>
          )}
        </div>
        <div
          className="dm-reader-toolbar"
          onClickCapture={(e) => {
            // Safari leaves pointer-activated buttons unfocused. Keep the arrow
            // keys scoped to this reader after a zoom or a page change.
            if (e.target instanceof Element) e.target.closest('button')?.focus({ preventScroll: true });
          }}
        >
          <span className="sr-only" role="status">
            {first === last ? 'Страница' : 'Страницы'}{' '}
            {first === last ? pad(first + 1) : pad(first + 1) + '–' + pad(last + 1)} из {count}.{' '}
            {info[first].title}
            {first === last ? '' : `. ${info[last].title}`}. Масштаб {Math.round(scale * 100)}%.
          </span>
          <div className="dm-reader-steps">
            <button
              type="button"
              aria-label="Назад по изданию"
              title="Предыдущая страница"
              disabled={!first}
              onClick={() => changePage(first - step)}
            >
              <Icon name="previous" />
            </button>
            <label className="dm-reader-index">
              <span aria-hidden="true">
                {pad(first + 1)}
                {first !== last && <span className="dm-reader-pair">–{pad(last + 1)}</span>}{' '}
                <span>/ {pad(count)}</span>
              </span>
              <Icon name="drop" size={16} />
              <select
                aria-label="Перейти к странице"
                value={page}
                onChange={(e) => changePage(Number(e.target.value))}
              >
                {info.map((s, i) => (
                  <option key={i} value={i}>
                    {pad(i + 1)} · {s.title}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              aria-label="Вперёд по изданию"
              title="Следующая страница"
              disabled={last === count - 1}
              onClick={() => changePage(first + step)}
            >
              <Icon name="next" />
            </button>
          </div>
          <div className="dm-reader-zoom">
            <button
              type="button"
              aria-label="Уменьшить"
              title="Уменьшить"
              disabled={zoomIndex === 0}
              onClick={() => zoom(zoomIndex - 1)}
            >
              <Icon name="out" />
            </button>
            <button
              type="button"
              aria-label={Math.round(scale * 100) + '% — сбросить масштаб'}
              title="Сбросить масштаб"
              disabled={zoomIndex === 0}
              onClick={() => zoom(0)}
            >
              {Math.round(scale * 100)}%
            </button>
            <button
              type="button"
              aria-label="Увеличить"
              title="Увеличить"
              disabled={zoomIndex === zooms.length - 1}
              onClick={() => zoom(zoomIndex + 1)}
            >
              <Icon name="in" />
            </button>
            <button
              type="button"
              ref={fullscreenButton}
              aria-label={fullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран'}
              title={fullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран'}
              onClick={toggleScreen}
            >
              <Icon name={fullscreen ? 'close' : 'open'} />
            </button>
          </div>
          <a href={link} className="dm-reader-lesson">
            Открыть в уроке{!single && <> · стр. {page + 1}</>} <Icon name="link" size={18} />
          </a>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="dm-reader-host"
      ref={root}
      onKeyDown={keyDown}
      style={{ minHeight: fullscreen === 'dialog' ? dialogHeight : undefined }}
    >
      {fullscreen === 'dialog'
        ? createPortal(
            <dialog
              ref={dialog}
              aria-label="Полноэкранное чтение"
              className="dm-reader-dialog"
              onCancel={(e) => {
                e.preventDefault();
                closeDialog();
              }}
            >
              {content}
            </dialog>,
            document.body,
          )
        : content}
    </div>
  );
}
