import { useLayoutEffect, useState } from 'react';
import { frequency, MAX_FRET, noteAt, STRINGS, type Position } from '../../music/guitar';
import { alternatives, measureInterval, intervalSpellings } from '../../music/intervals';
import {
  cellFromQuery,
  russian,
  samePosition,
  windowAt,
  windowFor,
  positionText,
  writtenPitch,
} from '../../music/theory';
import { Neck } from './Neck';
import { Practice, Listen } from './Practice';

import ShareLink from '../practice/ShareLink';
import { cellCode, integer, practicePath } from '../../music/practice';
type Voice = { p: Position; name: string };
function voice(p: Position, label?: string | null): Voice {
  const names = intervalSpellings(p.pitchClass);
  const selected = label?.replace('#', '♯').replace('b', '♭');
  return { p, name: selected && names.includes(selected) ? selected : names[0] };
}
const frets = Array.from({ length: MAX_FRET + 1 }, (_, i) => i);
const defaults = [voice(noteAt(3, 2)), voice(noteAt(2, 5))];
function distance(steps: number) {
  const last = steps % 10;
  const word =
    steps >= 11 && steps <= 14
      ? 'полутонов'
      : last === 1
        ? 'полутон'
        : last >= 2 && last <= 4
          ? 'полутона'
          : 'полутонов';
  return steps + ' ' + word;
}
const hz = (p: Position) => frequency(p.midi).toFixed(2).replace('.', ',') + '\u00a0Гц';

export default function Intervals() {
  const [pair, setPair] = useState(defaults);
  const [index, setIndex] = useState(0);
  const [start, setStart] = useState(1);
  const [all, setAll] = useState(false);
  const [a, b] = pair;
  const interval = measureInterval(a.p, b.p, a.name, b.name);
  const more = alternatives(a.p, b.p);
  const same = samePosition(a.p, b.p);
  const far = a.p.fret !== 0 && b.p.fret !== 0 && Math.abs(a.p.fret - b.p.fret) > 4;
  const together = a.p.string !== b.p.string && !far;
  useLayoutEffect(() => {
    const params = new URLSearchParams(location.search);
    if (!params.has('from') && !params.has('to')) return;
    const first = voice(cellFromQuery(params.get('from'), defaults[0].p), params.get('first'));
    const second = voice(cellFromQuery(params.get('to'), defaults[1].p), params.get('second'));
    setPair([first, second]);
    setStart(windowAt(integer(params.get('position'), 1, 22, windowFor(first.p.fret, second.p.fret))));
    setIndex(integer(params.get('edit'), 0, 1, 0));
  }, []);
  function go(i: number) {
    setIndex(i);
    const f = pair[i].p.fret;
    if (f && (f < start || f > start + 4)) setStart(windowAt(f - 2));
  }
  function change(which: number, next: Voice, automatic = false) {
    const values = pair.slice();
    values[which] = next;
    setPair(values);
    setAll(false);
    const f = next.p.fret;
    if (f && (f < start || f > start + 4)) {
      const opposite = pair[1 - which].p.fret;
      setStart(windowFor(f, Math.abs(f - opposite) > 4 ? 0 : opposite));
    }
    setIndex(automatic ? 1 - which : which);
  }
  function alternative(x: Position, y: Position) {
    setPair([voice(x, a.name), voice(y, b.name)]);
    setStart(windowFor(x.fret, y.fret));
    setIndex(0);
    setAll(false);
  }
  return (
    <Practice id="intervals">
      <div className="mt-pair">
        {pair.map(({ p, name }, i) => {
          const names = intervalSpellings(p.pitchClass);
          const chooseName = (str: string) => change(i, voice(p, str));
          return (
            <div key={i} className="mt-voice" role="group" aria-label={'Звук ' + (i + 1)}>
              <button type="button" className="mt-target" aria-pressed={index === i} onClick={() => go(i)}>
                <span>{i + 1}</span> <strong>{writtenPitch(p, name)}</strong>
                <small>{hz(p)}</small>
              </button>
              <label className="mt-field">
                Струна
                <select value={p.string} onChange={(e) => change(i, voice(noteAt(+e.target.value, p.fret)))}>
                  {STRINGS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label className="mt-field">
                Лад
                <select value={p.fret} onChange={(e) => change(i, voice(noteAt(p.string, +e.target.value)))}>
                  {frets.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>
              <label className="mt-field">
                Написание
                <select value={name} disabled={names.length === 1} onChange={(e) => chooseName(e.target.value)}>
                  {names.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          );
        })}
      </div>
      <div className="mt-split">
        <div>
          <Neck
            readout={interval.name + ' · ' + distance(interval.semitones)}
            first={start}
            setFirst={setStart}
            pick={(p) => change(index, voice(p), true)}
            mark={(p) => {
              const one = samePosition(a.p, p);
              const two = samePosition(b.p, p);
              if (!one && !two) return;
              const current = one ? a : b;
              return {
                text: current.name,
                label: writtenPitch(p, current.name) + ', звук ' + (one && two ? '1 и 2' : one ? 1 : 2),
                kind: one ? 'root' : 'note',
                active: true,
              };
            }}
          />
          <p className="mt-hint" role="status">
            Следующее нажатие задаст <b>{index === 0 ? 'первый' : 'второй'} звук</b>. Для перехода к нужной ноте
            нажмите её название над грифом.
          </p>
          {same && (
            <p className="mt-attention">
              Оба звука на одном ладу одной струны. Найдите ту же высоту на другой струне для унисона.
            </p>
          )}
          {!same && !together && (
            <p className="mt-attention">
              {far ? 'Лады далеко друг от друга. Меняйте диапазон на схеме.' : 'Оба звука на одной струне.'} На
              гитаре сыграйте их по очереди.
            </p>
          )}
        </div>
        <div className="mt-result" id="mt-result">
          <div role="status" aria-atomic="true">
            <p className="label">{interval.direction}</p>
            <h2 className="mt-interval-title">{interval.name}</h2>
            <div className="mt-pitches">
              <div>
                <b>{writtenPitch(a.p, a.name)}</b>
                <small>
                  {russian(a.name)} · {hz(a.p)}
                </small>
              </div>
              <div>
                <b>{writtenPitch(b.p, b.name)}</b>
                <small>
                  {russian(b.name)} · {hz(b.p)}
                </small>
              </div>
            </div>
            <p className="mt-type">
              Полутонов <b>{interval.semitones}</b> · Ступеней <b>{interval.number}</b>
            </p>
          </div>
          <p>{interval.chordUse}</p>
          <div className="mt-actions">
            <Listen pitches={[a.p.midi]} label={'1 · ' + writtenPitch(a.p, a.name)} />
            <Listen pitches={[b.p.midi]} label={'2 · ' + writtenPitch(b.p, b.name)} />
            <Listen pitches={[a.p.midi, b.p.midi]} label="Вместе" />
          </div>
          <p className="mt-hint">
            Ступени считаем по буквенным именам, включая обе крайние ноты. Если у ноты есть два привычных
            названия, выберите диез или бемоль в поле «Написание».
          </p>
          <ShareLink
            label="Ссылка на интервал"
            path={practicePath('/tools/intervals/', {
              from: cellCode(a.p),
              to: cellCode(b.p),
              first: a.name,
              second: b.name,
              position: start,
              edit: index,
            })}
          />
        </div>
      </div>
      <div className="mt-shapes">
        <h2>Те же высоты на других струнах</h2>
        <p className="mt-hint">
          {more.length
            ? 'Выберите пару. Имена и октавы сохранятся. У длинных растяжек и на одной струне удобнее играть по очереди.'
            : 'В пределах 22 ладов других сочетаний с этими высотами нет. Попробуйте ноты ближе к середине диапазона.'}
        </p>
        <div className="mt-alternatives">
          {more.slice(0, all ? more.length : 6).map(({ first, second, separate }) => (
            <button
              type="button"
              key={first.string + '-' + second.string}
              onClick={() => alternative(first, second)}
            >
              <span>
                <b>{writtenPitch(first, a.name)}</b> {positionText(first)}
              </span>
              <span>
                <b>{writtenPitch(second, b.name)}</b> {positionText(second)}
              </span>
              <small>{separate ? 'По очереди' : 'Можно вместе'} →</small>
            </button>
          ))}
        </div>
        {more.length > 6 && (
          <button type="button" className="mt-link" onClick={() => setAll(!all)}>
            {all ? 'Свернуть ↑' : 'Все варианты (' + more.length + ') ↓'}
          </button>
        )}
      </div>
    </Practice>
  );
}
