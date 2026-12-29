import { EarBreakdown, Further } from '../school/reader/SecondPass';
import { useWording } from '../school/orientation/useLeft';
import { useEffect, useState } from 'react';
import { SavePractice } from '../school/SavePractice';
import type { Chapter, Answer } from './model';
import type { Player } from './usePlayer';
import { AudioButton } from './Recordings';
import { GridInput, useDraft } from './Ear';
import { api, problem } from '../lib/api';

type Props = {
  chapter: Chapter;
  k: number;
  player: Player;
  saved?: number;
  checked: boolean;
  save: (v: number, done: boolean) => void;
  go: () => void;
  back: () => void;
};
export function Questions({ chapter, k, player, saved, checked, save, go, back }: Props) {
  const [choice, pick] = useState(saved ?? -1);
  const [feedback, show] = useState<Answer | null>(null);
  const [busy, wait] = useState(false);
  const [error, fail] = useState('');
  const [hints, add] = useState<string[]>([]);
  const question = chapter.unit.tasks[k - 1];
  const draft = useDraft(chapter.id + '.' + chapter.index + '.' + k);
  const path = ('/api/editions/' +
    chapter.id +
    '/chapters/' +
    chapter.index +
    '/answers/' +
    k) as `/api/${string}`;
  const position = (chapter.index - 1) * 2 + k;
  const last = chapter.index === chapter.count && k === chapter.unit.tasks.length;

  const word = useWording();
  async function request(action: 'check' | 'reveal' | 'hint', signal?: AbortSignal) {
    if (busy || (action === 'check' && choice < 0)) return;
    fail('');
    wait(true);
    try {
      if (action === 'hint') {
        const r = await api<{ text: string }>(path, { hint: hints.length + 1 }, signal);
        add((prev) => [...prev, r.text]);
      } else {
        const r = await api<Answer>(
          path,
          action === 'check' ? { choice: question.choices[choice] } : { reveal: true },
          signal,
        );
        if (signal?.aborted) return;
        show(r);
        if (!signal && action === 'check') {
          save(choice, r.right);
        }
      }
    } catch (e) {
      if (!signal?.aborted) fail(problem(e));
    } finally {
      if (!signal?.aborted) wait(false);
    }
  }
  useEffect(() => {
    if (!checked || saved === undefined) return;
    const signal = new AbortController();
    void request('check', signal.signal);
    return () => signal.abort();
  }, []);
  return (
    <div data-quiz={k} className="ac-quiz">
      <p className="eyebrow">
        {last ? 'Финальная проверка' : 'Задание ' + position + ' из ' + chapter.count * 2}
      </p>
      <h3 tabIndex={-1}>{word(question.ask)}</h3>
      <SavePractice item={chapter.id + '.' + chapter.index + '.q' + k} />
      {question.ear && (
        <div className="by-ear">
          <AudioButton player={player} id={'q' + k} label="Сначала послушать" />
          <small>Можно повторять</small>
        </div>
      )}
      {question.ear && question.steps > 0 && chapter.id === 'p15' && (
        <details className="ear-details">
          <summary>Записать диктант по восьмым</summary>
          <GridInput draft={draft} />
        </details>
      )}
      <fieldset disabled={busy} className="ac-choices">
        <legend className="sr-only">Выберите один ответ</legend>
        {question.choices.map((value, i) => (
          <label
            key={value}
            className={
              (choice === i ? 'picked ' : '') +
              (feedback?.correct === value ? 'valid' : feedback && choice === i ? 'incorrect' : '')
            }
          >
            <input
              type="radio"
              name={'quiz-' + position}
              value={value}
              checked={choice === i}
              onChange={() => {
                show(null);
                pick(i);
                save(i, false);
              }}
            />
            <span>{word(value)}</span>
          </label>
        ))}
      </fieldset>
      {hints.length > 0 && (
        <ol className="ac-hints">
          {hints.map((h) => (
            <li key={h}>{word(h)}</li>
          ))}
        </ol>
      )}
      {feedback && (
        <div className={'ac-eval ' + (feedback.right ? 'good' : 'retry')} role="status">
          <strong>{feedback.right ? 'Верно!' : 'Ответ — ' + word(feedback.correct)}</strong>
          <p>{word(feedback.why)}</p>
        </div>
      )}
      {feedback?.trace && <EarBreakdown trace={feedback.trace} sound={'q' + k} player={player} />}
      {feedback?.extra && <Further extra={feedback.extra} />}
      {error && <p role="alert">{error}</p>}
      <div className="quiz-actions">
        {!feedback ? (
          <>
            <button
              className="btn ink"
              type="button"
              disabled={choice < 0 || busy}
              onClick={() => void request('check')}
            >
              {busy ? 'Проверяем…' : 'Проверить ответ'}
            </button>
            {question.steps > hints.length && (
              <button className="ac-text" type="button" disabled={busy} onClick={() => void request('hint')}>
                Подсказка {hints.length + 1} из {question.steps}
              </button>
            )}
            <button className="ac-text" type="button" disabled={busy} onClick={() => void request('reveal')}>
              Показать ответ
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn ink" onClick={go}>
              {last ? 'Подвести итог' : k === 1 ? 'Второе задание' : 'Следующий раздел'}{' '}
              <span aria-hidden="true">→</span>
            </button>
            <button
              type="button"
              className="ac-text"
              onClick={() => {
                pick(-1);
                show(null);
                save(-1, false);
                add([]);
              }}
            >
              Попробовать ещё
            </button>
          </>
        )}
      </div>
      <button type="button" className="quiz-back ac-text" onClick={back}>
        ← {k === 1 ? 'Вернуться к разбору' : 'Первое задание'}
      </button>
    </div>
  );
}
