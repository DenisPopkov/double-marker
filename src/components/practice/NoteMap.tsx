import { useLayoutEffect, useState } from 'react';
import {
  frequency,
  formatNote,
  formatPitchClass,
  octavesFor,
  positionsFor,
  PITCH_CLASSES,
  type Position,
} from '../../music/guitar';
import { samePosition, positionText, windowAt } from '../../music/theory';
import { cellCode, readNoteMap, mapPath, type NoteMap as Configuration } from '../../music/practice';
import { Neck } from '../tools/Neck';
import { Listen } from '../tools/Practice';
import ShareLink from './ShareLink';
import './note-map.css';

export default function NoteMap() {
  const [state, setState] = useState(() => readNoteMap(new URLSearchParams()));
  useLayoutEffect(() => setState(readNoteMap(new URLSearchParams(location.search))), []);
  const { first, flat, russian, onlyOctave, point } = state;
  const { pitchClass, octave, midi } = point;
  const sign = flat ? 'flat' : 'sharp';
  const lang = russian ? 'ru' : 'latin';
  const display = (p: Position, show = true) => formatNote(p.midi, lang, sign, show);
  const options = octavesFor(pitchClass);
  const positions = positionsFor(pitchClass, onlyOctave ? octave : undefined);
  const visible = (p: Position) => !p.fret || (p.fret >= first && p.fret <= first + 4);
  const frequencyText = frequency(midi).toFixed(2).replace('.', ',') + ' Гц';
  function change(values: Partial<Configuration>) {
    setState({ ...state, ...values });
  }
  function pick(p: Position) {
    change({ point: p, first: visible(p) ? first : windowAt(p.fret - 2) });
  }
  function find(pc: number, oct?: number) {
    const all = positionsFor(pc, oct);
    const score = (p: Position) =>
      Math.abs(point.midi - p.midi) + (visible(p) ? 0 : 5) + Math.abs(point.string - p.string) / 10;
    pick(all.sort((a, b) => score(a) - score(b))[0]);
  }
  return (
    <div className="mt dm-note-map">
      <div className="mt-config">
        <label className="mt-field">
          Нота
          <select value={pitchClass} onChange={(e) => find(+e.target.value)}>
            {PITCH_CLASSES.map((pc) => (
              <option value={pc} key={pc}>
                {formatPitchClass(pc, 'latin', sign)} · {formatPitchClass(pc, 'ru', sign)}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-field">
          Октава
          <select value={octave} onChange={(e) => find(pitchClass, +e.target.value)}>
            {options.map((o) => (
              <option key={o} value={o}>
                {formatPitchClass(pitchClass, lang, sign) + o}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-field">
          Искать
          <select
            value={onlyOctave ? 'exact' : 'all'}
            onChange={(e) => change({ onlyOctave: e.target.value === 'exact' })}
          >
            <option value="all">Все октавы</option>
            <option value="exact">Эту высоту</option>
          </select>
        </label>
        <label className="mt-field">
          Подписи
          <select value={lang} onChange={(e) => change({ russian: e.target.value === 'ru' })}>
            <option value="latin">C, D, E</option>
            <option value="ru">До, ре, ми</option>
          </select>
        </label>
        <label className="mt-field">
          Знаки
          <select value={sign} onChange={(e) => change({ flat: e.target.value === 'flat' })}>
            <option value="sharp">Диезы ♯</option>
            <option value="flat">Бемоли ♭</option>
          </select>
        </label>
      </div>
      <div className="mt-split">
        <div>
          <Neck
            readout={display(point) + ' · ' + frequencyText}
            first={first}
            setFirst={(n) => change({ first: n })}
            pick={pick}
            mark={(p) => {
              const selected = samePosition(point, p);
              const match = onlyOctave ? p.midi === midi : p.pitchClass === pitchClass;
              return {
                text: display(p, false),
                label: display(p),
                kind: selected ? 'root' : match ? 'note' : 'plain',
                active: selected,
              };
            }}
          />
          <div className="mt-legend">
            <span>
              <i data-tone="root" />
              Ваш выбор
            </span>
            <span>
              <i />
              {onlyOctave ? 'Та же высота' : 'Та же нота в любой октаве'}
            </span>
          </div>
          {!visible(point) && (
            <button type="button" className="mt-link" onClick={() => pick(point)}>
              Вернуться к {display(point)} на {point.string}-й струне →
            </button>
          )}
        </div>
        <div className="mt-result" id="mt-result">
          <div role="status" aria-atomic="true">
            <p className="label">{positionText(point)}</p>
            <h2 className="mt-big">{formatNote(midi, 'latin', sign)}</h2>
            <p className="mt-type">
              {formatNote(midi, 'ru', sign)} · {frequencyText}
            </p>
          </div>
          <Listen label={'Слушать ' + display(point)} pitches={[midi]} />
          <div>
            <p className="label">
              {onlyOctave ? 'Унисоны' : 'Все октавы'} · {positions.length} поз.
            </p>
            <div className="nm-points" role="group" aria-label="Показать ноту на грифе">
              {positions.map((p) => (
                <button
                  key={cellCode(p)}
                  type="button"
                  aria-pressed={samePosition(point, p)}
                  onClick={() => pick(p)}
                  aria-description={positionText(p)}
                >
                  <b>{display(p)}</b>
                  <small>
                    {p.string} / {p.fret}
                  </small>
                </button>
              ))}
            </div>
            <p className="mt-hint">Под нотой указаны струна и лад. Нажмите на пару чисел для перехода.</p>
          </div>
          <ShareLink label="Ссылка на положение на грифе" path={mapPath(state)} />
        </div>
      </div>
    </div>
  );
}
