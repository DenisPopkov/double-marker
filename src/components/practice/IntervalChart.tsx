import { useLayoutEffect, useState, useRef } from 'react';
import { noteAt } from '../../music/guitar';
import { alternatives, measureInterval } from '../../music/intervals';
import { intervalName, positionText, writtenPitch } from '../../music/theory';
import { cellCode, integer, intervalsFor, oneOf, practicePath } from '../../music/practice';
import { Listen, VoiceGroup } from '../tools/Practice';
import { revealPanel } from './reveal';
import ShareLink from './ShareLink';
import './charts.css';

export default function IntervalChart() {
  const panel = useRef<HTMLDivElement>(null);
  const [root, setRoot] = useState('C');
  const [index, setIndex] = useState(8);
  useLayoutEffect(() => {
    const params = new URLSearchParams(location.search);
    setRoot(oneOf(params.get('root'), ['C', 'A'], 'C'));
    setIndex(integer(params.get('row'), 1, 14, 9) - 1);
  }, []);
  const options = intervalsFor(root);
  const tone = options[index];
  const a = root === 'C' ? noteAt(5, 3) : noteAt(3, 2);
  const b = noteAt(a.string, a.fret + tone.steps);
  const interval = measureInterval(a, b, root, tone.note);
  const other = alternatives(a, b).find((c) => !c.separate);
  const from = other?.first ?? a;
  const to = other?.second ?? b;
  const path = practicePath('/tools/intervals/', {
    from: cellCode(from),
    to: cellCode(to),
    first: root,
    second: tone.note,
  });
  return (
    <VoiceGroup>
      <div className="mt dm-chart">
        <div className="chart-config">
          <div className="rf-choice" role="group" aria-label="Нижняя нота">
            <button type="button" aria-pressed={root === 'C'} onClick={() => setRoot('C')}>
              От до · C
            </button>
            <button type="button" aria-pressed={root === 'A'} onClick={() => setRoot('A')}>
              От ля · A
            </button>
          </div>
          <label className="mt-field">
            Интервал
            <select value={index} onChange={(e) => setIndex(+e.target.value)}>
              {options.map((t, i) => (
                <option key={i} value={i}>
                  {intervalName(t.number, t.steps)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="chart-table" id="chart-table">
          <table className="rf-table">
            <caption>Интервалы от ноты {root}</caption>
            <thead>
              <tr>
                <th scope="col">Название</th>
                <th scope="col">Ступень</th>
                <th scope="col">Ноты</th>
                <th scope="col">Полутоны</th>
              </tr>
            </thead>
            <tbody>
              {options.map((t, i) => (
                <tr key={i} data-active={index === i || undefined}>
                  <td>
                    <button
                      type="button"
                      aria-pressed={index === i}
                      onClick={() => {
                        setIndex(i);
                        revealPanel(panel.current);
                      }}
                    >
                      {intervalName(t.number, t.steps)}
                    </button>
                  </td>
                  <td>{t.degree}</td>
                  <td>
                    {root}–{t.note}
                  </td>
                  <td>{t.steps}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-hint">
            Нажмите на название для разбора. Ступени подписаны относительно мажора. Обе строки с шестью
            полутонами дают тритон.
          </p>
        </div>
        <div className="chart-focus" ref={panel} tabIndex={-1}>
          <div className="mt-result">
            <div role="status" aria-atomic="true">
              <p className="label">{interval.name}</p>
              <h2 className="mt-big">
                {writtenPitch(a, root)} – {writtenPitch(b, tone.note)}
              </h2>
              <p className="mt-type">
                Ступеней {interval.number} · Полутонов {tone.steps}
              </p>
            </div>
            <div className="mt-actions">
              <Listen pitches={[a.midi]} label={'1 · ' + root} />
              <Listen pitches={[b.midi]} label={'2 · ' + tone.note} />
              <Listen pitches={[a.midi, b.midi]} label="Вместе" />
            </div>
            <p>{interval.chordUse}</p>
            <ShareLink
              path={practicePath('/theory/intervals/', { root, row: index + 1 })}
              label="Ссылка на пример"
            />
          </div>
          <a className="mt-link chart-back" href="#chart-table">
            Вернуться к таблице ↓
          </a>
          <div className="chart-position">
            <p className="eyebrow">На одной струне</p>
            <p>
              {a.string}-я струна · от {a.fret}-го до {b.fret}-го лада.
            </p>
            {other && (
              <>
                <p className="eyebrow">На двух струнах</p>
                <p>
                  <b>{root}</b> · {positionText(from)}
                  <br />
                  <b>{tone.note}</b> · {positionText(to)}
                </p>
              </>
            )}
            <a className="mt-link" href={path}>
              Посмотреть на грифе →
            </a>
          </div>
        </div>
      </div>
    </VoiceGroup>
  );
}
