import { useLayoutEffect, useState } from 'react';
import { formatNote, type Position } from '../../music/guitar';
import { scales, scaleTones, scalePosition } from '../../music/scales';
import { positionText, samePosition, writtenPitch, russian, spell } from '../../music/theory';
import { Neck } from './Neck';
import { Practice, KeySelect, Listen, Spelling, Tones } from './Practice';

import {
  readAtlas,
  customTones,
  chromaticDegrees,
  initialSteps,
  cellCode,
  practicePath,
} from '../../music/practice';
import ShareLink from '../practice/ShareLink';
import './custom.css';
export default function Atlas() {
  const [root, setRoot] = useState('A');
  const [id, setId] = useState('minor');
  const [first, setFirst] = useState(5);
  const [down, setDown] = useState(false);
  const [degrees, setDegrees] = useState(false);
  const [chosen, setChosen] = useState<Position>();
  const [offsets, setOffsets] = useState(initialSteps);
  useLayoutEffect(() => {
    const state = readAtlas(new URLSearchParams(location.search));
    setRoot(state.root);
    setId(state.id);
    setFirst(state.first);
    setDegrees(state.degrees);
    setDown(state.down);
    setOffsets(state.offsets);
    setChosen(state.chosen);
  }, []);
  const isCustom = id === 'custom';
  const scale = scales.find((s) => s.id === id) ?? {
    title: 'Своя гамма',
    note: 'В этом наборе интервалы отсчитаны от тоники. У звуков с двумя именами показано одно из возможных написаний.',
  };
  const tones = isCustom ? customTones(root, offsets, down) : scaleTones(root, id, down);
  const positions = scalePosition(root, isCustom ? 'major' : id, first, first + 4, down);
  function toggle(n: number) {
    if (!n || (offsets.length === 2 && offsets.includes(n))) return;
    setChosen(undefined);
    setOffsets(
      offsets.includes(n) ? offsets.filter((step) => step !== n) : [...offsets, n].sort((a, b) => a - b),
    );
  }
  const active = chosen ?? positions.filter(({ tone }) => tone.number === 1).at(-1)?.p;
  const selected = tones.find((t) => t.pc === active?.pitchClass);
  const highlighted = selected?.pc;
  const pick = (p: Position) => setChosen(p);
  return (
    <Practice id="scales">
      <div className="mt-config mt-scale-config">
        <KeySelect
          title="Тоника"
          value={root}
          set={(v) => {
            setRoot(v);
            setChosen(undefined);
          }}
        />
        <label className="mt-field mt-grow">
          Гамма или лад
          <select
            value={id}
            onChange={(e) => {
              setId(e.target.value);
              setChosen(undefined);
            }}
          >
            {scales.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
            <option value="custom">Своя гамма</option>
          </select>
        </label>
        <label className="mt-field">
          Направление
          <select
            value={down ? 'down' : 'up'}
            onChange={(e) => {
              setDown(e.target.value === 'down');
              setChosen(undefined);
            }}
          >
            <option value="up">Вверх ↑</option>
            <option value="down">Вниз ↓</option>
          </select>
        </label>
        <label className="mt-field">
          Метки на грифе
          <select
            value={degrees ? 'degrees' : 'names'}
            onChange={(e) => setDegrees(e.target.value === 'degrees')}
          >
            <option value="names">Ноты</option>
            <option value="degrees">Ступени</option>
          </select>
        </label>
      </div>
      {isCustom ? (
        <div className="mt-custom">
          <p>Соберите гамму по полутонам от тоники. Оставьте хотя бы один звук помимо первого.</p>
          <div role="group" aria-label="Полутоны от тоники">
            {chromaticDegrees.map((degree, n) => {
              const tone = spell(root, degree);
              const active = offsets.includes(n);
              return (
                <button
                  type="button"
                  key={degree}
                  disabled={!n || (active && offsets.length === 2)}
                  aria-pressed={active}
                  onClick={() => toggle(n)}
                >
                  <small>+{n}</small>
                  <b>{tone.note}</b>
                  <span>{tone.degree}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="mt-link mt-to-custom"
          onClick={() => {
            setOffsets(tones.map((t) => t.steps).sort((a, b) => a - b));
            setId('custom');
          }}
        >
          Собрать свою гамму из этих нот →
        </button>
      )}
      <div className="mt-split">
        <div>
          <Neck
            readout={
              active
                ? selected
                  ? writtenPitch(active, selected.note) + ' · Ступень ' + selected.degree
                  : formatNote(active.midi) + ' · Вне гаммы'
                : root + ' · ' + scale.title
            }
            first={first}
            setFirst={(n) => {
              setChosen(undefined);
              setFirst(n);
            }}
            pick={pick}
            mark={(p) => {
              const t = tones.find((t) => t.pc === p.pitchClass);
              const on = active && samePosition(active, p);
              if (!t && !on) return;
              return {
                text: t ? (degrees ? t.degree : t.note) : formatNote(p.midi, 'latin', 'sharp', false),
                label: t ? writtenPitch(p, t.note) + ', ступень ' + t.degree : undefined,
                kind: t ? (t.number === 1 ? 'root' : 'note') : 'chosen',
                active: on,
              };
            }}
          />
          <div className="mt-legend">
            <span>
              <i data-tone="root" />
              Тоника
            </span>
            <span>
              <i />
              Другие ступени
            </span>
            <span>
              <i data-tone="selected" />
              Выбранный звук
            </span>
          </div>
          <p className="mt-hint">
            Выберите любую точку на струне, чтобы проверить звук. Знаки ♭ и ♯ у ступеней показывают сдвиг
            относительно мажора на полутон вниз и вверх.
          </p>
        </div>
        <div className="mt-result" id="mt-result">
          <div role="status">
            <p className="label">{down ? 'Вниз от тоники' : 'Вверх от тоники'}</p>
            <h2>
              {scale.title} · {root}
            </h2>
          </div>
          <Tones tones={tones} highlight={highlighted} />
          <p>{scale.note}</p>
          {active && (
            <div className="mt-note">
              <div role="status" aria-atomic="true">
                <small>{positionText(active)}</small>
                <p>
                  {selected ? (
                    <>
                      <b>{writtenPitch(active, selected.note)}</b> · {russian(selected.note)} · Ступень{' '}
                      {selected.degree}
                    </>
                  ) : (
                    <>
                      <b>{formatNote(active.midi)}</b> · Вне гаммы
                    </>
                  )}
                </p>
              </div>
              <Listen pitches={[active.midi]} label="Послушать" />
            </div>
          )}
          <Spelling tones={tones} down={down} />
          <ShareLink
            label="Ссылка на гамму"
            path={practicePath('/tools/scales/', {
              root,
              scale: id,
              position: first,
              labels: degrees ? 'degrees' : 'names',
              direction: down ? 'down' : 'up',
              steps: isCustom ? offsets.join('.') : undefined,
              pick: chosen ? cellCode(chosen) : undefined,
            })}
          />
        </div>
      </div>
    </Practice>
  );
}
