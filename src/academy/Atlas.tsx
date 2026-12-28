import { useEffect, useState } from 'react';
import { api, problem } from '../lib/api';
import { note, type AtlasCard } from './model';
type Results = { count: number; items: AtlasCard[] };
const names = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
function ToneFilter({ label, value, change }: { label: string; value: string; change: (s: string) => void }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        <option value="">Любая нота</option>
        {names.map((s, i) => (
          <option key={s} value={i}>
            {s}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Atlas({ go }: { go: (entry: AtlasCard) => void }) {
  const [active, set] = useState(false),
    [query, edit] = useState(''),
    [bass, base] = useState(''),
    [top, up] = useState(''),
    [position, choose] = useState(''),
    [from, page] = useState(0);
  const [res, results] = useState<Results | null>(null),
    [error, fail] = useState('');
  useEffect(() => {
    if (!active) return;
    const params = new URLSearchParams({ query, from: String(from) });
    if (bass !== '') params.set('bass', bass);
    if (top !== '') params.set('top', top);
    if (position !== '') params.set('position', position);
    fail('');
    results(null);
    const ctrl = new AbortController();
    const timer = setTimeout(
      () =>
        void api<Results>(`/api/editions/p20/lookup?${params}`, undefined, ctrl.signal)
          .then((v) => {
            if (!ctrl.signal.aborted) results(v);
          })
          .catch((e) => {
            if (!ctrl.signal.aborted) fail(problem(e));
          }),
      160,
    );
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [active, query, bass, top, position, from]);
  const reset = (change: (s: string) => void) => (s: string) => {
    page(0);
    change(s);
  };
  return (
    <div className="ac-atlas">
      <button type="button" className="ac-text" aria-expanded={active} onClick={() => set(!active)}>
        {active ? 'Закрыть указатель ×' : 'Найти аккорд по названию, басу или ладу ↓'}
      </button>
      {active && (
        <div className="atlas-panel">
          <div className="atlas-search">
            <label>
              Символ
              <input
                type="search"
                maxLength={24}
                placeholder="Am, F#7, C/E"
                value={query}
                onChange={(e) => reset(edit)(e.target.value)}
              />
            </label>
            <ToneFilter label="Бас" value={bass} change={reset(base)} />
            <ToneFilter label="Верх" value={top} change={reset(up)} />
            <label>
              Младший лад
              <select value={position} onChange={(e) => reset(choose)(e.target.value)}>
                <option value="">Любой</option>
                {names.map((_, i) => (
                  <option key={i} value={i}>
                    {i || 'Открытые'}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="atlas-tools">
            <span aria-live="polite">
              {error ||
                (!res
                  ? 'Поиск…'
                  : res.count
                    ? 'Найдено форм — ' + res.count
                    : 'Такой формы нет. Измените одно из условий.')}
            </span>
            <button
              type="button"
              className="ac-text"
              onClick={() => {
                page(0);
                base('');
                up('');
                choose('');
                edit('');
              }}
            >
              Сбросить
            </button>
          </div>
          <div className="atlas-hits">
            {res?.items.map((c) => (
              <button
                key={c.page + '-' + c.item}
                type="button"
                onClick={() => {
                  set(false);
                  go(c);
                }}
              >
                <b>
                  {c.symbol} · {'АБВ'[c.item]}
                </b>
                <code>{c.shape}</code>
                <span>
                  Бас {note(c.bass, c.root.includes('♭'))} · верх {note(c.melody, c.root.includes('♭'))}
                </span>
                <small>Стр. {c.page} →</small>
              </button>
            ))}
          </div>
          {res && res.count > 15 && (
            <div className="atlas-tools">
              <button type="button" className="ac-text" disabled={!from} onClick={() => page(from - 15)}>
                ← Назад
              </button>
              <span>
                {from + 1}–{Math.min(from + 15, res.count)}
              </span>
              <button
                type="button"
                disabled={from + 15 >= res.count}
                className="ac-text"
                onClick={() => page(from + 15)}
              >
                Ещё →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
