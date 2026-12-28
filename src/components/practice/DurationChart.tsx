import { useLayoutEffect, useState, useRef } from 'react';
import {
  bar,
  beatCount,
  capacity,
  describeLength,
  meters,
  seconds,
  ticks,
  values,
  rhythmFromQuery,
  type Meter,
} from '../../music/rhythm';
import { integer, oneOf, practicePath } from '../../music/practice';
import { SymbolKey, durationText } from '../tools/Score';
import { revealPanel } from './reveal';
import ShareLink from './ShareLink';
import './charts.css';

const ids = Object.keys(values);
export default function DurationChart() {
  const panel = useRef<HTMLDivElement>(null);
  const [meter, setMeter] = useState<Meter>(meters[2]);
  const [bpm, setBpm] = useState(60);
  const [id, setId] = useState('quarter');
  useLayoutEffect(() => {
    const params = new URLSearchParams(location.search);
    setMeter(rhythmFromQuery(params).meter);
    setId(oneOf(params.get('value'), ids, 'quarter'));
    setBpm(integer(params.get('bpm'), 40, 200, 60));
  }, []);
  const length = ticks(id, meter);
  const total = capacity(meter);
  const fits = length <= total;
  const event = bar([id], fits ? meter : meters[2]).events[0];
  const path = practicePath('/tools/rhythm/', { value: id, meter: fits ? meter.name : '4/4', bpm });
  const percent = Math.min(100, (length / total) * 100).toFixed(5) + '%';
  const time = (duration: number) => durationText(seconds(duration, meter, bpm));
  return (
    <div className="mt dm-chart dm-lengths">
      <div className="chart-config">
        <label className="mt-field">
          Размер
          <select value={meter.name} onChange={(e) => setMeter(meters.find((m) => m.name === e.target.value)!)}>
            {meters.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label className="chart-tempo">
          Темп · {bpm} BPM
          <input
            aria-label="Темп"
            type="range"
            min="40"
            max="200"
            step="1"
            value={bpm}
            onChange={(e) => setBpm(+e.target.value)}
          />
        </label>
        <label className="mt-field">
          Длительность
          <select value={id} onChange={(e) => setId(e.target.value)}>
            {ids.map((key) => (
              <option key={key} value={key}>
                {values[key].title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="chart-table" id="chart-table">
        <table className="rf-table">
          <caption>Длительности в размере {meter.name}</caption>
          <thead>
            <tr>
              <th scope="col">Знак и название</th>
              <th scope="col">Долей</th>
              <th scope="col">Время</th>
            </tr>
          </thead>
          <tbody>
            {ids.map((key) => {
              const n = ticks(key, meter);
              return (
                <tr key={key} data-active={id === key || undefined}>
                  <td>
                    <button
                      type="button"
                      aria-pressed={id === key}
                      onClick={() => {
                        setId(key);
                        revealPanel(panel.current);
                      }}
                    >
                      <SymbolKey id={key} staffLines />
                      <span>{values[key].title}</span>
                    </button>
                  </td>
                  <td>{beatCount(n, meter)}</td>
                  <td>{time(n)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-hint">
          Выберите название, чтобы разобрать знак. Для триоли время дано на группу из трёх нот. Доли указаны
          точно, секунды округлены до тысячных.
        </p>
      </div>
      <div className="chart-focus" ref={panel} tabIndex={-1}>
        <div className="mt-result">
          <div role="status" aria-atomic="true">
            <p className="label">Длительность · {values[id].title}</p>
            <h2 className="mt-big">{time(length)}</h2>
            <p className="mt-type">Долей · {beatCount(length, meter)}</p>
            {values[id].triplet && <p>Одна нота триоли · {time(length / 3)}</p>}
          </div>
          <div>
            <div className="chart-length" aria-hidden="true" data-fits={fits}>
              <span style={{ width: percent }} />
              {Array.from({ length: meter.beats }, (_, i) => (
                <b key={i}>{i + 1}</b>
              ))}
            </div>
            <p className="mt-hint">
              {fits
                ? 'Весь такт ' + meter.name + ' · ' + time(total)
                : 'Одна такая нота длиннее такта ' + meter.name + '. Для примера откроется 4/4.'}
            </p>
          </div>
          <p>{describeLength(event, meter)}</p>
          <a className="mt-link" href={path}>
            Разобрать такт →
          </a>
          <ShareLink
            path={practicePath('/theory/note-duration/', { meter: meter.name, value: id, bpm })}
            label="Ссылка на расчёт"
          />
        </div>
        <a className="mt-link chart-back" href="#chart-table">
          Вернуться к таблице ↓
        </a>
        <div className="chart-position">
          <p className="eyebrow">Единица пульса</p>
          <p>
            {meter.name === '6/8'
              ? 'В 6/8 здесь два удара на такт. Каждый равен четверти с точкой, то есть трём восьмым.'
              : 'В размере ' + meter.name + ' метроном отсчитывает четверти.'}
          </p>
          <p>
            При {bpm} BPM доля длится {time(meter.beatTicks)}.
          </p>
          <a className="mt-link" href={practicePath('/tools/metronome/', { meter: meter.name, bpm })}>
            К метроному →
          </a>
        </div>
      </div>
    </div>
  );
}
