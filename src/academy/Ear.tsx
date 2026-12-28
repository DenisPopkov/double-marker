import { useState } from 'react';
import { AudioButton } from './Recordings';
import { Plate } from './Figure';
import { api, problem } from '../lib/api';
import { earPalette as palette, type ListeningResult, type Chapter, type Figure } from './model';
import type { Player } from './usePlayer';

export function pulseFigure(chapter: Chapter, track: number) {
  const { figure, audio } = chapter.unit,
    grouping = audio[track]?.grouping;
  return figure.kind === 'bar' && grouping
    ? { ...figure, ...grouping, name: grouping.meter + ' · ' + audio[track].label }
    : figure;
}

// Keep recordings anonymous until both the metre and the accents are chosen.
export function PulseChallenge({
  chapter,
  player,
  reveal,
  initial,
}: {
  chapter: Chapter;
  player: Player;
  reveal?: (selected: number) => void;
  initial?: number;
}) {
  const [active, pick] = useState(() => initial ?? Math.floor(Math.random() * 2));
  const [meter, choose] = useState('');
  const [marked, mark] = useState<number[]>([]);
  const [checked, submit] = useState(false);
  const [show, expose] = useState(false);
  const fig = pulseFigure(chapter, active) as Extract<Figure, { kind: 'bar' }>;
  const success =
    meter === fig.meter && marked.length === fig.accents.length && marked.every((n) => fig.accents.includes(n));
  function another() {
    player.stop();
    pick(1 - active);
    submit(false);
    choose('');
    mark([]);
    expose(false);
  }
  return (
    <section className="ear-pulse">
      <h3>Сколько опор в такте?</h3>
      <p>Слышны шесть ровных восьмых. Покачайте рукой в такт самым громким звукам и выберите размер.</p>
      <AudioButton player={player} id={String(active + 1)} label="Сначала послушать" />
      <div className="ac-pills" role="group" aria-label="Размер по слуху">
        {['3/4', '6/8'].map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={value === meter}
            onClick={() => {
              choose(value);
              submit(false);
              expose(false);
            }}
          >
            {value}
          </button>
        ))}
      </div>
      {meter && (
        <>
          <p>Теперь отметьте акценты.</p>
          <div className="six" role="group" aria-label="Акценты">
            {fig.beats.map((_, i) => (
              <button
                type="button"
                key={i}
                aria-pressed={marked.includes(i)}
                onClick={() => {
                  submit(false);
                  expose(false);
                  mark(marked.includes(i) ? marked.filter((n) => n !== i) : [...marked, i]);
                }}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn ink mini"
            disabled={!marked.length}
            onClick={() => {
              submit(true);
              if (success) expose(true);
            }}
          >
            Проверить акценты
          </button>
        </>
      )}
      <div role="status">
        {checked && (
          <p>
            {success
              ? 'Верно. Сравните этот пульс со второй записью.'
              : meter !== fig.meter
                ? 'Послушайте, сколько равных групп помещается в такте.'
                : 'Размер определён верно. Проверьте, через сколько восьмых повторяется громкий щипок.'}
          </p>
        )}
        {show && (
          <>
            <p>
              {fig.meter} · {chapter.unit.audio[active].label}. Номера акцентов —{' '}
              {fig.accents.map((n) => n + 1).join(', ')}.
            </p>
            <Plate fig={fig} />
          </>
        )}
      </div>
      <div className="ear-actions">
        <button
          className="ac-text"
          type="button"
          onClick={() => {
            player.stop();
            if (reveal) reveal(active);
            else expose(!show);
          }}
        >
          {reveal || !show ? 'Показать ответ' : 'Скрыть ответ'}
        </button>
        <button type="button" className="ear-next" onClick={another}>
          Другая запись ↻
        </button>
      </div>
    </section>
  );
}

const ands = ['1', 'и', '2', 'и', '3', 'и', '4', 'и'];
type Draft = { cells: string[]; text: string };
export function useDraft(id: string, length: 8 | 16 = 8) {
  const key = 'dm.hearing.v1.' + id;
  const [value, update] = useState<Draft>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (
        saved &&
        typeof saved.text === 'string' &&
        Array.isArray(saved.cells) &&
        saved.cells.length === length &&
        saved.cells.every((s: unknown) => typeof s === 'string' && (!s || palette.includes(s)))
      )
        return { text: saved.text.slice(0, 500), cells: saved.cells };
    } catch {
      /* Private mode. */
    }
    return { text: '', cells: Array<string>(length).fill('') };
  });
  function put(patch: Partial<Draft>) {
    const data = { ...value, ...patch };
    update(data);
    // Only the learner's own notes, never the score, answer or sound.
    try {
      sessionStorage.setItem(key, JSON.stringify(data));
    } catch {
      /* Keep the draft in the current reader. */
    }
  }
  return { value, put };
}
type DraftProps = { draft: ReturnType<typeof useDraft> };
export function GridInput({ draft, check }: DraftProps & { check?: `/api/${string}` }) {
  const { value, put } = draft;
  const [busy, setBusy] = useState(false),
    [error, fail] = useState(''),
    [reply, show] = useState<{ result: ListeningResult; cells: string[] } | null>(null);
  const state = reply?.cells === value.cells ? reply.result : null;
  async function verify() {
    if (!check) return;
    setBusy(true);
    fail('');
    show(null);
    try {
      const result = await api<ListeningResult>(check, { cells: value.cells });
      show({ result, cells: value.cells });
    } catch (e) {
      fail(problem(e));
    } finally {
      setBusy(false);
    }
  }
  const words = ['атака без высоты', 'продление', 'пауза'];
  return (
    <div className={check ? 'ear-sheet ear-dictation' : 'ear-sheet'}>
      <p>Одна клетка на восьмую. Выберите ноту или ● для атаки. Знак — тянет звук, ○ оставляет паузу.</p>
      <div className="ear-cells" role="group" aria-label="Диктант по восьмым">
        {value.cells.map((_, i) => (
          <label key={i}>
            {i === 8 ? '2 · ' : ''}
            {ands[i % 8]}
            <select
              aria-label={(check ? 'Диктант · восьмая ' : 'Восьмая ') + (i + 1)}
              aria-invalid={state ? state.rhythm.includes(i + 1) || state.pitch.includes(i + 1) : undefined}
              value={value.cells[i]}
              onChange={(e) => {
                const cells = value.cells.slice();
                cells[i] = e.target.value;
                put({ cells });
              }}
            >
              <option value="">·</option>
              {palette.map((s, n) => (
                <option key={s} value={s} aria-label={words[n] || s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {check && (
        <>
          <button
            type="button"
            className="ac-text"
            data-check-listening
            onClick={verify}
            disabled={busy || !value.cells.some(Boolean)}
          >
            {busy ? 'Сверяем…' : 'Проверить диктант'}
          </button>
          <div role="status" data-listening-result>
            {state && (
              <>
                {state.rhythm.length ? (
                  <p>Проверьте ритм в клетках {state.rhythm.join(', ')}.</p>
                ) : (
                  <p>Ритм записан верно.</p>
                )}
                {!!state.pitch.length && <p>Сравните высоту в клетках {state.pitch.join(', ')}.</p>}
                {!!state.unnamed.length && <p>Назовите ноты в клетках {state.unnamed.join(', ')}.</p>}
                {!state.rhythm.length && !state.pitch.length && !state.unnamed.length && (
                  <p>Все высоты совпали. Попробуйте вторую аппликатуру.</p>
                )}
              </>
            )}
            {error && <p>{error}</p>}
          </div>
        </>
      )}
      <label>
        Черновик
        <textarea
          value={value.text}
          onChange={(e) => put({ text: e.target.value })}
          placeholder="Направление мелодии или лады"
          maxLength={500}
        />
      </label>
    </div>
  );
}
export function GridCopy({ draft: { value } }: DraftProps) {
  if (!value.text && !value.cells.some(Boolean)) return null;
  return (
    <div className="ac-draft">
      <b>Ваш черновик</b>
      {value.cells.some(Boolean) && (
        <ol className="ear-copy">
          {value.cells.map((cell, i) => (
            <li key={i}>{cell || '·'}</li>
          ))}
        </ol>
      )}
      {value.text && <p>{value.text}</p>}
    </div>
  );
}
