import { useEffect, useRef, useState } from 'react';
import { Plate } from '../../academy/Figure';
import { api, problem } from '../../lib/api';
import { studyFetch } from '../../lib/host';
import { useWording } from '../orientation/useLeft';
import type { Prompt, Solution } from './model';
import type { Round } from './clock';
import type { Topic } from './queue';
import '../../academy/figure.css';

function Listen({ url, title }: { url: string; title: string }) {
  const [src, change] = useState(''),
    [loading, busy] = useState(false),
    [error, fail] = useState('');
  const abort = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      abort.current?.abort();
      if (src) URL.revokeObjectURL(src);
    },
    [src],
  );
  async function request() {
    busy(true);
    fail('');
    const c = new AbortController();
    abort.current = c;
    const timer = window.setTimeout(() => c.abort('timeout'), 25000);
    try {
      const res = await studyFetch(url, { signal: c.signal });
      if (!res.ok) throw Error();
      const blob = await res.blob();
      if (!c.signal.aborted) change(URL.createObjectURL(blob));
    } catch {
      if (!c.signal.aborted || c.signal.reason === 'timeout') fail('Звук недоступен. Попробуйте ещё раз.');
    } finally {
      clearTimeout(timer);
      if (!c.signal.aborted || c.signal.reason === 'timeout') busy(false);
    }
  }
  return (
    <div className="rc-listen">
      {src ? (
        <>
          <span>{title}</span>
          <audio
            controls
            autoPlay
            src={src}
            aria-label={title}
            onPlay={(e) => {
              for (const a of document.querySelectorAll('audio')) if (a !== e.currentTarget) a.pause();
            }}
            onError={() => {
              change('');
              fail('Не удалось воспроизвести. Попробуйте ещё раз.');
            }}
          />
        </>
      ) : (
        <button className="rc-link" type="button" onClick={request} disabled={loading}>
          {loading ? 'Готовим звук…' : '▶ ' + title}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
function Sample({ data }: { data: Prompt | Solution }) {
  if (!data.figure && !data.examples?.length) return null;
  return (
    <details className="rc-example">
      <summary>Схема и примеры к заданию</summary>
      {data.figure && <Plate fig={data.figure} />}
      {data.examples?.map((url, i) => (
        <Listen key={url} url={url} title={'Пример A' + String(i + 1).padStart(2, '0')} />
      ))}
    </details>
  );
}
type Props = {
  item: Topic;
  round: Round;
  practice: boolean;
  finish: (know: boolean, did: boolean) => void;
  close: () => void;
};
export function Quiz({ item, round, practice, finish, close }: Props) {
  const [question, show] = useState<Prompt>(),
    [answer, reveal] = useState<Solution>();
  const [pick, choose] = useState(''),
    [knew, rate] = useState<boolean>(),
    [help, error] = useState(''),
    [busy, wait] = useState(false),
    [num, retry] = useState(0);
  const controller = useRef<AbortController | null>(null),
    header = useRef<HTMLHeadingElement>(null),
    comment = useRef<HTMLHeadingElement>(null),
    task = useRef<HTMLHeadingElement>(null);
  const path = `/api/school/review/${item.ref.replace('.', '_')}/${round}` as const;
  const word = useWording();
  useEffect(() => {
    header.current?.focus();
    const c = new AbortController();
    controller.current = c;
    error('');
    void api<Prompt>(`${path}/prompt`, undefined, c.signal)
      .then((v) => {
        if (!c.signal.aborted) show(v);
      })
      .catch((e) => {
        if (!c.signal.aborted) error(problem(e));
      });
    return () => c.abort();
  }, [path, num]);
  useEffect(() => {
    if (answer) comment.current?.focus();
  }, [answer]);
  useEffect(() => {
    if (knew !== undefined && !question?.choices) task.current?.focus();
  }, [knew]);
  async function check() {
    const c = controller.current;
    if (busy || !question || answer || !c || c.signal.aborted) return;
    wait(true);
    error('');
    try {
      const v = await api<Solution>(`${path}/solution`, undefined, c.signal);
      if (c.signal.aborted) return;
      if (question.choices) rate(pick === v.correct);
      reveal(v);
    } catch (e) {
      if (!c.signal.aborted) error(problem(e));
    } finally {
      if (!c.signal.aborted) wait(false);
    }
  }
  return (
    <section className="rc-quiz" aria-labelledby="rc-question">
      <div className="rc-line">
        <p className="dm-tag">
          {practice ? 'Тренировка · без зачёта' : 'Проверка'} · {round === 'week' ? '7 дней' : '30 дней'}
        </p>
        <button type="button" className="rc-link" onClick={close}>
          К списку
        </button>
      </div>
      <p>{item.about}</p>
      <h2 tabIndex={-1} ref={header} id="rc-question">
        {word(item.title)}
      </h2>
      {!question && !help && <p role="status">Открываем задание…</p>}
      {question && (
        <div className="rc-part">
          <p className="dm-tag">01 / По памяти</p>
          {question.context && <p>{word(question.context)}</p>}
          <h3 id="rc-ask">{word(question.ask)}</h3>
          {question.audio && <Listen url={question.audio} title="Прослушать задание" />}
          {!answer && <Sample data={question} />}
          {question.choices ? (
            <fieldset aria-labelledby="rc-ask" disabled={!!answer || busy}>
              {question.choices.map((option) => (
                <label key={option}>
                  <input
                    type="radio"
                    name="choice"
                    value={option}
                    checked={pick === option}
                    onChange={() => choose(option)}
                  />
                  <span>{word(option)}</span>
                </label>
              ))}
            </fieldset>
          ) : (
            <label className="rc-answer">
              Скажите вслух или запишите ответ здесь. Текст не сохраняется.
              <textarea
                rows={3}
                readOnly={!!answer || busy}
                maxLength={2000}
                value={pick}
                onChange={(e) => choose(e.target.value)}
              />
            </label>
          )}
          {!answer && (
            <button
              className="btn ink"
              type="button"
              disabled={busy || (!!question.choices && !pick)}
              onClick={check}
            >
              {busy ? 'Сверяем…' : question.choices ? 'Проверить ответ' : 'Показать ответ'}
            </button>
          )}
        </div>
      )}
      {help && (
        <div role="alert">
          {help}
          {!question && (
            <button type="button" className="rc-link" onClick={() => retry((n) => n + 1)}>
              Загрузить заново
            </button>
          )}
        </div>
      )}
      {answer && (
        <div className="rc-answer-key">
          <h3 tabIndex={-1} ref={comment}>
            {knew === undefined ? 'Сверьте ответ' : knew ? 'Верно' : 'Что стоит повторить'}
          </h3>
          <p>
            <strong>{word(answer.correct)}</strong>
          </p>
          {answer.why && <p>{word(answer.why)}</p>}
          {knew === undefined && (
            <div className="rc-actions">
              <button className="btn ink" type="button" onClick={() => rate(true)}>
                Смысл совпал
              </button>
              <button className="rc-link" type="button" onClick={() => rate(false)}>
                Нужна подсказка
              </button>
            </div>
          )}
        </div>
      )}
      {answer && knew !== undefined && (
        <div className="rc-part">
          <p className="dm-tag">02 / На практике</p>
          <h3 ref={task} tabIndex={-1}>
            Попробуйте самостоятельно
          </h3>
          <ol>
            {answer.practice.map((step, i) => (
              <li key={i}>{word(step)}</li>
            ))}
          </ol>
          <Sample data={answer} />
          <p>
            <strong>Проверьте результат</strong>
          </p>
          {answer.criteria.map((s, i) => (
            <p key={i}>{word(s)}</p>
          ))}
          <p className="rc-muted">
            Исполнение оцениваете вы.{' '}
            {practice ? 'Тренировка не меняет календарь.' : 'Для зачёта нужно справиться с обеими частями.'}
          </p>
          <div className="rc-actions">
            <button type="button" className="btn ink" onClick={() => finish(knew, true)}>
              Получилось без подсказки
            </button>
            <button type="button" className="rc-link" onClick={() => finish(knew, false)}>
              Нужно потренироваться
            </button>
          </div>
        </div>
      )}
      <a className="rc-link" href={item.href} target="_blank" rel="noopener">
        Открыть материал в другой вкладке ↗
      </a>
    </section>
  );
}
