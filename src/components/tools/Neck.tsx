import {useLeft} from '../../school/orientation/useLeft';
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type CSSProperties } from 'react';
import { noteAt, formatNote, inlaysAt, MAX_FRET, STRINGS, type Position } from '../../music/guitar';
import { positionText, windowAt } from '../../music/theory';
import type { Shape } from '../../music/chords';

export type Mark = {
  text: string;
  kind: 'root' | 'note' | 'chosen' | 'plain' | 'ghost';
  active?: boolean;
  label?: string;
};
type Props = {
  first: number;
  readout: string;
  setFirst: (n: number) => void;
  shape?: Shape;
  mark: (p: Position) => Mark | undefined;
  pick?: (p: Position) => void;
  mute?: (string: number) => void;
};
const windows = Array.from({ length: MAX_FRET - 4 }, (_, i) => i + 1);

export function Neck({ first, setFirst, shape, mark, pick, mute, readout }: Props) {
  const left=useLeft();
  const board = useRef<HTMLDivElement>(null);
  const [cursor, setCursor] = useState([1, 0]);
  const moveFocus = useRef(false);
  const last = first + 4;
  const frets = Array.from({ length: 5 }, (_, i) => i + first);
  const focused = cursor[1] <= 0 || frets.includes(cursor[1]) ? cursor[1] : first;
  useLayoutEffect(() => {
    if (moveFocus.current) {
      moveFocus.current = false;
      board.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus();
    }
  });
  function arrow(event: KeyboardEvent<HTMLButtonElement>, string: number, fret: number) {
    let f = fret,
      s = string;
    switch (event.key) {
      case left ? 'ArrowLeft' : 'ArrowRight':
        f = f === 0 ? first : f + 1;
        break;
      case left ? 'ArrowRight' : 'ArrowLeft':
        f--;
        break;
      case 'ArrowUp':
        s--;
        break;
      case 'ArrowDown':
        s++;
        break;
      case 'Home':
        f = 0;
        break;
      case 'End':
        f = MAX_FRET;
        break;
      default:
        return;
    }
    event.preventDefault();
    if (s < 1 || s > 6 || f < (mute ? -1 : 0) || f > MAX_FRET) return;
    if (f > last) setFirst(windowAt(f - 4));
    else if (f > 0 && f < first) setFirst(windowAt(f));
    moveFocus.current = true;
    setCursor([s, f]);
  }
  function cell(string: number, fret: number) {
    const p = fret < 0 ? undefined : noteAt(string, fret);
    const selected = shape?.[6 - string] === null;
    const skipped = !pick && selected && fret === 0;
    const marker: Mark | undefined = skipped
      ? { text: '×', kind: 'chosen' }
      : p
        ? mark(p)
        : { text: '×', kind: selected ? 'chosen' : 'plain', active: selected };
    const ghost = p ? formatNote(p.midi, 'latin', 'sharp', false) : '×';
    const label = skipped
      ? string + '-я струна, пропуск'
      : p
        ? positionText(p) + ', ' + (marker?.label ?? formatNote(p.midi))
        : string + '-я струна, заглушить';
    const dot = (
      <span
        className="mt-pin"
        data-kind={marker?.kind}
        data-selected={marker?.active || undefined}
        data-wide={(marker?.text ?? ghost).length > 2 || undefined}
      >
        {marker?.text ?? ghost}
      </span>
    );
    return (
      <div key={fret} className="mt-cell" data-slot={fret < 0 ? 'mute' : fret === 0 ? 'open' : 'fret'}>
        {pick ? (
          <button
            data-string={string}
            data-fret={fret}
            type="button"
            aria-label={label}
            aria-pressed={!!marker?.active}
            onClick={() => {
              setCursor([string, fret]);
              if (p) pick(p);
              else mute?.(string);
            }}
            tabIndex={cursor[0] === string && focused === fret ? 0 : -1}
            onKeyDown={(event) => arrow(event, string, fret)}
          >
            {dot}
          </button>
        ) : marker ? (
          <span role="img" aria-label={label}>
            {dot}
          </span>
        ) : null}
      </div>
    );
  }
  return (
    <div className="mt-map">
      <div className="mt-visor">
        <span className="label">Лады</span>
        <button
          type="button"
          aria-label="На пять ладов ниже"
          disabled={first === 1}
          onClick={() => setFirst(windowAt(first - 5))}
        >
          {left?'→':'←'}
        </button>
        <select aria-label="Диапазон ладов" value={first} onChange={(e) => setFirst(+e.target.value)}>
          {windows.map((n) => (
            <option key={n} value={n}>
              {n}–{n + 4}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-label="На пять ладов выше"
          disabled={last === MAX_FRET}
          onClick={() => setFirst(windowAt(first + 5))}
        >
          {left?'←':'→'}
        </button>
        <span className="mt-tuning">E₂ A₂ D₃ G₃ B₃ E₄</span>
      </div>
      <div
        className="mt-grid"
        role="group"
        aria-label="Шесть струн гитары"
        ref={board}
        data-mutes={!!mute || undefined}
      >
        <div className="mt-line mt-numbers" aria-hidden="true">
          <span>№</span>
          {mute && <span>×</span>}
          <span>0</span>
          {frets.map((f) => (
            <span key={f}>{f}</span>
          ))}
        </div>
        {STRINGS.map((s) => (
          <div key={s} className="mt-line mt-string" style={{ '--wire': 1 + s * 0.36 + 'px' } as CSSProperties}>
            <span className="mt-order">{s}</span>
            {mute && cell(s, -1)}
            {cell(s, 0)}
            {frets.map((f) => cell(s, f))}
          </div>
        ))}
        <div className="mt-line mt-guides" aria-hidden="true">
          <span />
          {mute && <span />}
          <span />
          {frets.map((f) => (
            <span key={f}>{'●'.repeat(inlaysAt(f))}</span>
          ))}
        </div>
      </div>
      <a className="mt-readout" href="#mt-result">
        <strong>{readout}</strong>
        <span>Разбор ↓</span>
      </a>
      <p className="mt-hint">
        Сверху первая струна. 0 — открытая.{(mute || shape?.includes(null)) && ' × — пропустить.'}
        {pick && <span className="mt-key-hint"> Стрелки для перехода, Enter для выбора.</span>}
      </p>
    </div>
  );
}
