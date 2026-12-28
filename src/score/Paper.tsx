import { bodyHit, bodyNames } from '../music/body';
import { tabPoint, harmonic, explainTouch } from '../music/partials';
import { useEffect, useRef, useState } from 'react';
import { note } from '../academy/model';
import { array, describe, covering, size, type Chart } from './model';
export function Paper({ chart, track, measure }: { chart: Chart; track: number | null; measure?: number }) {
  const main = useRef<HTMLDivElement>(null),
    [error, set] = useState('');
  useEffect(() => {
    let live = true;
    const start = window.setTimeout(async () => {
      try {
        const [{ notation }, { default: purify }] = await Promise.all([import('./alpha'), import('dompurify')]);
        if (!live || !main.current) return;
        const html = notation(chart, track, measure);
        const result = document.createDocumentFragment();
        for (const page of html) {
          const svg = purify
            .sanitize(page, {
              USE_PROFILES: { svg: true },
              FORBID_TAGS: ['script', 'foreignObject', 'image', 'a', 'style', 'use', 'animate', 'set'],
              RETURN_DOM_FRAGMENT: true,
            })
            ?.querySelector('svg');
          if (!svg) continue;
          const w = parseInt(svg.getAttribute('width') || '0'),
            h = parseInt(svg.getAttribute('height') || '0');
          if (!w || !h) continue;
          svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
          svg.setAttribute('aria-hidden', 'true');
          result.append(svg);
        }
        main.current.replaceChildren(result);
        set('');
      } catch {
        if (live) set('Партитура не отрисована. Сохраните исходник и проверьте длительности.');
      }
    }, 80);
    return () => {
      live = false;
      clearTimeout(start);
    };
  }, [chart, track, measure]);
  return (
    <div className="sc-paper">
      <div
        ref={main}
        className="sc-pages"
        role="img"
        tabIndex={0}
        aria-label={
          measure === undefined
            ? 'Партитура и табулатура. Далее доступна расшифровка.'
            : 'Ноты и табулатура, такт ' + (measure + 1)
        }
      />
      {error && <p role="alert">{error}</p>}
      <details>
        <summary>Ноты и длительности словами</summary>
        {chart.tracks.map((t, i) =>
          track !== null && track !== i ? null : (
            <div key={i}>
              <b>{t.name}</b>
              {t.bars.map((b, j) =>
                measure !== undefined && measure !== j ? null : (
                  <p key={j}>
                    {j + 1}.{' '}
                    {b.length
                      ? b.map((x) => x.at + 1 + '-я шестнадцатая · ' + describe(x, t)).join(' / ')
                      : 'Такт паузы'}
                  </p>
                ),
              )}
            </div>
          ),
        )}
      </details>
    </div>
  );
}
export type EditPosition = { k: number; wire: number; at: number };
export function Grid({
  c,
  index,
  pos,
  jump,
  write,
  busy,
}: {
  c: Chart;
  index: number;
  pos: EditPosition;
  jump: (at: number, wire: number) => void;
  write: (f: number | null) => void;
  busy: boolean;
}) {
  const { at, wire, k } = pos,
    t = c.tracks[index],
    row = t.bars[k],
    grid = useRef<HTMLDivElement>(null);
  const pressed = useRef({ key: '', time: 0, value: 0 });
  const total = size(c),
    cols = array(total);
  useEffect(() => {
    const e = grid.current?.querySelector<HTMLButtonElement>('button[aria-pressed=true]');
    if (!e || !grid.current) return;
    const panel = grid.current;
    if (e.offsetLeft < panel.scrollLeft + 50 || e.offsetLeft > panel.scrollLeft + panel.clientWidth - 46)
      panel.scrollLeft = e.offsetLeft - panel.clientWidth * 0.42;
  }, [at, k, wire]);
  return (
    <div className="sc-grid-scroll" ref={grid}>
      <div
        className="sc-grid"
        role="group"
        aria-label={'Табулатура, такт ' + (k + 1)}
        style={{ gridTemplateColumns: '50px repeat(' + total + ',minmax(36px,1fr))' }}
      >
        <b>№{k + 1}</b>
        {cols.map((i) => (
          <span key={i} className={i === at ? 'sc-here' : ''}>
            {c.meter.endsWith('/8')
              ? i % 2
                ? 'и'
                : 1 + i / 2
              : i % 4
                ? ['', 'е', 'и', 'а'][i % 4]
                : 1 + Math.floor(i / 4)}
          </span>
        ))}
        {array(6).map((j) => {
          const n = j + 1;
          return [
            <b key={'wire' + n}>
              {n} <small>{note(t.tuning[5 - j])}</small>
            </b>,
            ...cols.map((i) => {
              const cell = covering(row, i),
                f = cell?.fingers.find((p) => p[0] === n)?.[1],
                current = i === at && wire === n,
                head = i === cell?.at;
              const action =
                f === undefined || !cell
                  ? 'пусто'
                  : bodyHit(cell.fx)
                    ? (head ? '' : 'продолжение, ') + bodyNames[cell.fx]
                    : cell.fx === 'dead'
                      ? head
                        ? 'глухой удар'
                        : 'после глухого удара'
                      : harmonic(cell.fx)
                        ? (head ? '' : 'продолжение, ') + explainTouch(f, cell.fx)
                        : (head ? 'лад ' : 'держать лад ') + f;
              const label = 'Струна ' + n + ', шаг ' + (i + 1) + ', ' + action;
              return (
                <button
                  key={n + '-' + i}
                  type="button"
                  aria-label={label}
                  aria-pressed={current}
                  tabIndex={current ? 0 : -1}
                  data-wire={n}
                  data-at={i}
                  className={
                    (i === at ? 'sc-here ' : '') +
                    (i % (c.meter.endsWith('/8') ? 2 : 4) === 0 ? 'strong ' : '') +
                    (f !== undefined && head ? 'has ' : '') +
                    (f !== undefined && !head ? 'hold' : '')
                  }
                  disabled={busy}
                  onClick={() => jump(i, n)}
                  onKeyDown={(e) => {
                    if (e.metaKey || e.ctrlKey || e.altKey) return;
                    if (/^[0-9]$/.test(e.key)) {
                      e.preventDefault();
                      const old = pressed.current,
                        key = [index, k, i, n].join('-'),
                        time = performance.now();
                      const num =
                        key === old.key && time - old.time < 650 && old.value * 10 + Number(e.key) <= 24
                          ? old.value * 10 + Number(e.key)
                          : +e.key;
                      pressed.current = { key, time, value: num };
                      write(num);
                      return;
                    }
                    if (e.key === 'Delete' || e.key === 'Backspace') {
                      e.preventDefault();
                      write(null);
                      return;
                    }
                    if (!e.key.startsWith('Arrow')) return;
                    e.preventDefault();
                    const x = Math.min(
                        total - 1,
                        Math.max(0, i + (e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0)),
                      ),
                      s = Math.min(
                        6,
                        Math.max(1, n + (e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0)),
                      );
                    jump(x, s);
                    grid.current
                      ?.querySelector<HTMLButtonElement>('button[data-wire="' + s + '"][data-at="' + x + '"]')
                      ?.focus({ preventScroll: true });
                  }}
                >
                  {f !== undefined ? (
                    <i>
                      {head
                        ? bodyHit(cell?.fx)
                          ? cell?.fx
                          : cell?.fx === 'dead'
                            ? '×'
                            : tabPoint(f, cell?.fx)
                        : '━'}
                    </i>
                  ) : null}
                </button>
              );
            }),
          ];
        })}
      </div>
    </div>
  );
}
