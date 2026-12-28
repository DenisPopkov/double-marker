import { useState } from 'react';
import { accentsFor } from '../../music/metronome';
import { meters, type Meter as Signature } from '../../music/rhythm';
import { countLabel } from './questions';
import { renderCycle } from './pulse';
import type { Player } from './audio';
import type { Navigate } from './progress';

const parts = ['По долям', 'Пополам', 'На три', 'На четыре'];
const fill = (n: number) => Array.from({ length: n }, (_, i) => i);
export function Meter({ bpm, audio, go }: { bpm: number; audio: Player; go: Navigate }) {
  const [meter, setMeter] = useState<Signature>(meters[2]);
  const [division, setDivision] = useState(2);
  const [accents, setAccents] = useState(() => accentsFor(meter));
  const [bars, setBars] = useState([true, true, true, false]);
  const [tick, setTick] = useState(-1);
  const playing = audio.playing === 'metro';
  const steps = meter.beats * division;
  const bar = playing && tick >= 0 ? Math.floor(tick / steps) : -1;
  const silent = bar >= 0 && !bars[bar];
  const start = () => {
    setTick(-1);
    void audio.play({
      label: 'metro',
      loop: true,
      render: (rate) => renderCycle({ meter, accents, parts: division, bars, bpm, volume: 95 }, rate),
      frame: (ms, duration) => setTick(Math.floor((ms / duration) * bars.length * steps)),
    });
  };
  const select = (m: Signature) => {
    if (m === meter) return;
    setMeter(m);
    setAccents(accentsFor(m));
    setDivision(m.name === '6/8' ? 3 : 2);
  };
  const length = (n: number) => {
    const next = fill(n).map((i) => bars[i] ?? true);
    if (!next.some(Boolean)) next[0] = true;
    setBars(next);
  };
  const last = bars.filter(Boolean).length === 1;
  return (
    <div className="dr-stack">
      <h2>Метроном с паузами</h2>
      <p>
        Начните играть вместе с кликом. В тихом такте держите темп сами. На следующей сильной доле проверьте,
        совпал ли ваш удар со щелчком.
      </p>
      <section className="dr-screen" aria-label="Пульс">
        <div className="dm-row">
          <b>
            {meter.name} · {bpm} уд/мин
          </b>
          <span className="dm-tag">
            {bar < 0 ? 'Готов' : silent ? 'Тишина' : 'Такт ' + (bar + 1) + ' из ' + bars.length}
          </span>
        </div>
        <div
          className="dr-pulses"
          aria-hidden="true"
          style={{ gridTemplateColumns: 'repeat(' + meter.beats + ',1fr)' }}
        >
          {fill(meter.beats).map((i) => (
            <div key={i} data-accent={accents[i]}>
              {fill(division).map((part) => {
                const index = i * division + part;
                return (
                  <i key={part} data-on={!silent && bar >= 0 && tick % steps === index}>
                    {part === 0 ? i + 1 : countLabel(index, division).split('-')[1]}
                  </i>
                );
              })}
            </div>
          ))}
        </div>
        <div className="dm-row">
          <button type="button" className="btn orange" onClick={playing ? audio.stop : start}>
            {playing ? 'Остановить' : 'Включить метроном'}
          </button>
          <span className="dr-small">
            {meter.name === '6/8' ? 'Доля = четверть с точкой' : 'Доля = четверть'}
          </span>
        </div>
      </section>
      <div className="dr-meter-settings">
        <div className="dr-group" role="group" aria-label="Размер">
          <b>Размер</b>
          <div className="dm-options">
            {meters.map((m) => (
              <button key={m.name} disabled={playing} aria-pressed={m === meter} onClick={() => select(m)}>
                {m.name}
              </button>
            ))}
          </div>
        </div>
        <div className="dr-group" role="group" aria-label="Деление доли">
          <b>Деление доли</b>
          <div className="dm-options">
            {(meter.name === '6/8' ? [1, 3] : [1, 2, 3, 4]).map((n) => (
              <button key={n} disabled={playing} aria-pressed={division === n} onClick={() => setDivision(n)}>
                {parts[n - 1]}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="dr-group" role="group" aria-label="Акценты">
        <b>Акценты</b>
        <div className="dm-options">
          {accents.map((a, i) => (
            <button
              key={i}
              aria-label={'Акцент на доле ' + (i + 1)}
              aria-pressed={a}
              disabled={playing}
              onClick={() => setAccents(accents.map((x, k) => (i === k ? !x : x)))}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <p className="dm-caption">
          {meter.name === '6/8'
            ? 'Две крупные доли. С делением на три вы услышите все шесть восьмых.'
            : 'Каждую выбранную долю слышно громче и выше.'}
        </p>
      </div>
      <div className="dr-group">
        <div className="dm-row">
          <label htmlFor="dr-bars">
            <b>Тактов в цикле</b>
          </label>
          <select id="dr-bars" disabled={playing} value={bars.length} onChange={(e) => length(+e.target.value)}>
            {fill(8).map((i) => (
              <option key={i} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </div>
        <div className="dm-options dr-bars" role="group" aria-label="Такт с кликом">
          {bars.map((on, i) => (
            <button
              key={i}
              disabled={playing || (on && last)}
              aria-pressed={on}
              data-active={i === bar && !silent}
              onClick={() => setBars(bars.map((x, k) => (i === k ? !x : x)))}
            >
              <b>{i + 1}</b> {on ? 'клик' : 'тихо'}
            </button>
          ))}
        </div>
        <p className="dm-caption">
          {playing
            ? 'Для изменения ритма и темпа остановите воспроизведение.'
            : 'Нажмите на такт, чтобы убрать клик или вернуть его. Оставьте хотя бы один звучащий такт.'}
        </p>
      </div>
      <p>
        <button className="dm-under" onClick={() => go('tap', 1)}>
          Проверить точность ударов и настроить задержку →
        </button>
      </p>
    </div>
  );
}
