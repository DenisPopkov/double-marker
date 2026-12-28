import { useMemo, type ReactNode } from 'react';
import type { Channel } from './mixer';
import { controls, master, settings, stems } from './mixer';
import { download, envelope, type Wave } from '../practice/recording';

function Shape({ wave }: { wave: Wave }) {
  const d = useMemo(() => {
    const values = envelope(wave, 180);
    const scale = 13 / Math.max(0.05, ...values);
    return Array.from(
      values,
      (v, i) => 'M' + i + ' ' + (14 - v * scale).toFixed(1) + 'v' + (v * scale * 2).toFixed(1),
    ).join('');
  }, [wave]);
  return (
    <svg viewBox="0 0 180 28" preserveAspectRatio="none" className="bn-shape" aria-hidden="true">
      <path stroke="currentColor" strokeWidth=".84" d={d} />
    </svg>
  );
}
export function Desk({
  labels,
  rows,
  change,
  waves,
  extra,
}: {
  labels: string[];
  rows: Channel[];
  change: (v: Channel[]) => void;
  waves?: Wave[];
  extra?: (i: number) => ReactNode;
}) {
  const selected = rows.some((r) => r.solo);
  function alter(i: number, delta: Partial<Channel>) {
    change(rows.map((r, k) => (k === i ? { ...r, ...delta } : r)));
  }
  return (
    <section className="bn-desk" aria-label="Микшер">
      <div className="bn-strip">
        <h3>Микшер</h3>
        <button type="button" onClick={() => change(controls(labels.length))}>
          Сбросить микшер
        </button>
      </div>
      {labels.map((label, i) => {
        const ch = rows[i];
        if (!ch) return null;
        return (
          <div className="bn-strip" key={i} data-down={ch.mute || (selected && !ch.solo) || !ch.gain}>
            <div className="bn-label">
              <b>{label}</b>
              {waves?.[i] && <Shape wave={waves[i]} />}
            </div>
            <div className="bn-switch">
              <button
                type="button"
                aria-pressed={ch.mute}
                aria-label={'Отключить · ' + label}
                title="Без этой дорожки"
                onClick={() => alter(i, { mute: !ch.mute, solo: false })}
              >
                M
              </button>
              <button
                type="button"
                aria-pressed={ch.solo}
                aria-label={'Слушать отдельно · ' + label}
                title="Слушать только выбранные дорожки"
                onClick={() => alter(i, { solo: !ch.solo, mute: false })}
              >
                S
              </button>
            </div>
            <label>
              Уровень <output>{Math.round(ch.gain * 100)}%</output>
              <input
                type="range"
                aria-label={'Громкость · ' + label}
                min="0"
                max="100"
                step="1"
                value={Math.round(ch.gain * 100)}
                onChange={(e) => alter(i, { gain: +e.target.value / 100 })}
              />
            </label>
            <label>
              Панорама{' '}
              <output>
                {ch.pan === 0 ? 'Ц' : (ch.pan < 0 ? 'Л ' : 'П ') + Math.abs(Math.round(ch.pan * 100))}
              </output>
              <input
                type="range"
                aria-label={'Панорама · ' + label}
                min="-100"
                max="100"
                step="1"
                value={Math.round(ch.pan * 100)}
                onChange={(e) => alter(i, { pan: +e.target.value / 100 })}
              />
            </label>
            {extra?.(i)}
          </div>
        );
      })}
      <small>
        M отключает партию. S оставляет только выбранные дорожки. Панорама сдвигает звук влево или вправо.
      </small>
    </section>
  );
}
export function Export({
  source,
  base,
  labels,
  rows,
  volume,
  info,
  disabled,
  notify,
  minus,
}: {
  source: () => Wave[];
  base: string;
  labels: string[];
  rows: Channel[];
  volume: number;
  info: string;
  disabled: boolean;
  notify: (s: string) => void;
  minus?: number;
}) {
  async function save(kind: 'mix' | 'minus' | 'parts') {
    try {
      const waves = source();
      if (kind === 'parts') {
        download(await stems(waves, labels, info), base + '-stems.zip');
        notify(
          'В архиве есть описание сессии и дорожки WAV с одной точкой старта. Число дорожек — ' +
            waves.length +
            '.',
        );
      } else {
        const mix = settings(kind === 'minus' ? controls(waves.length) : rows, volume);
        if (kind === 'minus' && minus !== undefined) mix.tracks[minus] = 0;
        download(master(waves, mix), base + '-' + kind + '.wav');
        notify('Стерео WAV готов. Отсчёт и клик остались в плеере.');
      }
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Не получилось собрать файл. Сократите проект.');
    }
  }
  return (
    <div className="bn-export">
      <div className="dm-options">
        <button type="button" disabled={disabled} onClick={() => void save('mix')}>
          Мой микс · WAV
        </button>
        {minus !== undefined && (
          <button type="button" disabled={disabled} onClick={() => void save('minus')}>
            Минус · WAV
          </button>
        )}
        <button type="button" disabled={disabled} onClick={() => void save('parts')}>
          Дорожки · ZIP
        </button>
      </div>
      <p>
        Микс учитывает положения регуляторов.{' '}
        {minus !== undefined && <>В минусе звучат остальные три партии с исходным балансом. </>}В ZIP каждая
        партия отдельно, с общего старта.
      </p>
    </div>
  );
}
