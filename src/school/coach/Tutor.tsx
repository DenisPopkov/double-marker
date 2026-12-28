import { useState, useEffect, useRef } from 'react';
import { playTermNotes } from '../Notebook';
import { note } from '../../academy/model';
import { earRound, hintFor, levels, normalizeRecall, parts, scramble } from './drills';
import type { Guide } from './types';

type Input = { guide: Guide; level: number };
export function Explanation({ guide, level }: Input) {
  const { before, word, after } = parts(guide.marked);
  return (
    <div className="co-simple" aria-live="polite">
      <p className="dm-tag">
        {levels[level]} · {guide.name}
      </p>
      <p>
        {before}
        <mark>{word}</mark>
        {after}
      </p>
      {level > 0 && (
        <p>
          <b>Как это работает. </b>
          {guide.detail}
        </p>
      )}
      {level === 2 && (
        <p>
          <b>Из разбора в книге. </b>
          {guide.example}
        </p>
      )}
    </div>
  );
}
function Recall({ guide }: Pick<Input, 'guide'>) {
  const { before, word, after } = parts(guide.marked);
  const [draft, type] = useState('');
  const [submitted, check] = useState(false);
  const [hint, show] = useState(false);
  const [revealed, see] = useState(false);
  const ok = submitted && normalizeRecall(draft) === normalizeRecall(word);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        check(true);
      }}
      className="co-activity"
    >
      <h3>Вспомните пропуск</h3>
      <p className="dm-caption">
        Впишите слово или выражение из краткого разбора. Проверьте себя без подсказки.
      </p>
      <p>
        {before}
        <mark>{revealed || ok ? word : <span aria-label="пропуск">_____</span>}</mark>
        {after}
      </p>
      {!revealed && !ok && (
        <>
          <label>
            Пропущенные слова
            <input
              autoComplete="off"
              value={draft}
              maxLength={90}
              onChange={(e) => {
                type(e.currentTarget.value);
                check(false);
              }}
            />
          </label>
          <div className="dm-options">
            <button type="submit" disabled={!draft.trim()}>
              Проверить слово
            </button>
            <button type="button" onClick={() => show(true)}>
              Дать подсказку
            </button>
            <button type="button" onClick={() => see(true)}>
              Сверить с текстом
            </button>
          </div>
        </>
      )}
      <div role="status">
        {ok ? (
          <p>Верно. Попробуйте объяснить эту мысль на своём примере.</p>
        ) : revealed ? (
          <p>
            В разборе написано «{word}». {draft && 'Ваш вариант — «' + draft + '».'}
          </p>
        ) : (
          <>
            {submitted && (
              <p>Формулировка в разборе другая. Проверьте форму слова или сравните два варианта по смыслу.</p>
            )}
            {hint && <p>{hintFor(word)}</p>}
          </>
        )}
      </div>
      {(revealed || ok) && (
        <button
          type="button"
          className="dm-under"
          onClick={() => {
            check(false);
            type('');
            show(false);
            see(false);
          }}
        >
          Ещё раз без подсказки
        </button>
      )}
    </form>
  );
}
function Sentence({ guide }: Pick<Input, 'guide'>) {
  const [round, next] = useState(0);
  const [chosen, choose] = useState<number[]>([]);
  const [help, show] = useState(false);
  const { target, pool, sentence } = scramble(guide.marked, round);
  const ready = chosen.length === target.length;
  const line = chosen.map((i) => target[i]);
  const first = line.findIndex((s, i) => s !== target[i]);
  const ok = ready && first === -1;
  function reset() {
    choose([]);
    show(false);
  }
  return (
    <div className="co-activity">
      <h3>Соберите фразу</h3>
      <p className="dm-caption">
        Нажимайте фрагменты в порядке, который запомнили. Можно отменить последний шаг.
      </p>
      <p className="co-puzzle" aria-live="polite">
        {line.join(' ') || 'Здесь появится фраза'}
      </p>
      <div className="dm-options">
        {pool.map((x) => (
          <button key={x.id} disabled={chosen.includes(x.id)} onClick={() => choose([...chosen, x.id])}>
            {x.label}
          </button>
        ))}
      </div>
      <p role="status">
        {ok
          ? 'Верно, фраза собрана.'
          : ready
            ? 'Сверьтесь с разбором начиная с фрагмента № ' + (first + 1) + '.'
            : chosen.length + ' из ' + target.length + ' фрагментов'}
      </p>
      {help && <p>{sentence}</p>}
      <div className="dm-options">
        {!ok && (
          <button disabled={!chosen.length} onClick={() => choose(chosen.slice(0, -1))}>
            Шаг назад
          </button>
        )}
        {!ok && <button onClick={() => show(!help)}>{help ? 'Скрыть фразу' : 'Показать фразу'}</button>}
        <button onClick={reset}>Собрать заново</button>
        <button
          onClick={() => {
            reset();
            next(round + 1);
          }}
        >
          Новое задание
        </button>
      </div>
    </div>
  );
}
function Ear({ guide, level }: Input) {
  const [round, next] = useState(0);
  const [choice, choose] = useState('');
  const [fault, fail] = useState(false);
  const [seen, reveal] = useState(false);
  const [played, heard] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const { question, points, choices, answer, explanation } = earRound(guide, level, round);
  function stop() {
    const ctx = audio.current;
    audio.current = null;
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {});
  }
  useEffect(() => () => stop(), []);
  async function play() {
    stop();
    try {
      const ctx = new AudioContext();
      audio.current = ctx;
      await ctx.resume();
      if (audio.current !== ctx || ctx.state !== 'running') return;
      playTermNotes({ notes: points, name: guide.name }, ctx);
      heard(true);
      fail(false);
    } catch {
      fail(true);
    }
  }
  return (
    <div className="co-activity">
      <h3>Два звука на слух</h3>
      <p className="dm-caption">
        Первая нота взята из примеров главы. Вторую подбирает тренажёр. Можно открыть названия и решить задание
        без звука.
      </p>
      <p>
        <b>{question}</b>
      </p>
      <div className="dm-options">
        <button onClick={play}>▶ {played ? 'Повторить пару' : 'Слушать пару'}</button>
        <button aria-pressed={seen} onClick={() => reveal(!seen)}>
          {seen ? 'Скрыть ноты' : 'Показать ноты'}
        </button>
      </div>
      {fault && <p role="alert">Звук не запустился. Откройте названия нот или попробуйте ещё раз.</p>}
      {seen && <p className="co-puzzle">{points.map((n) => note(n)).join(' → ')}</p>}
      <div className="dm-options" role="group" aria-label="Ответ по звукам">
        {choices.map((label) => (
          <button
            disabled={!played && !seen}
            key={label}
            aria-pressed={choice === label}
            onClick={() => choose(label)}
          >
            {label}
          </button>
        ))}
      </div>
      <p role="status">
        {choice && (choice === answer ? 'Верно. ' + explanation : 'Сравните ещё раз. ' + explanation)}
      </p>
      <button
        className="dm-under"
        onClick={() => {
          stop();
          choose('');
          heard(false);
          fail(false);
          reveal(false);
          next(round + 1);
        }}
      >
        Другая пара →
      </button>
    </div>
  );
}
export function Drills({ guide, level }: Input) {
  const [mode, set] = useState(0);
  return (
    <div className="co-drills">
      <div className="dm-options" role="group" aria-label="Вид упражнения">
        {['Пропуск', 'Порядок слов', 'На слух'].map(
          (label, n) =>
            (n !== 2 || guide.pitches.length > 0) && (
              <button key={label} onClick={() => set(n)} aria-pressed={mode === n}>
                {label}
              </button>
            ),
        )}
      </div>
      {mode === 0 ? (
        <Recall guide={guide} />
      ) : mode === 1 ? (
        <Sentence guide={guide} />
      ) : (
        <Ear key={level} guide={guide} level={level} />
      )}
    </div>
  );
}
