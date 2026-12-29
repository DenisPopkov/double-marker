import {useWording} from '../orientation/useLeft';
import { useState } from 'react';
import { useContent } from './data';
import { due, number, period, recordAt, titleOf, type Volume, type Syllabus } from './model';
type Props = { books: Volume[]; plan: Syllabus; mark: (i: number) => void; print: (i: number) => void };
export function Pupil({ books, plan, mark, print }: Props) {
  const word=useWording();
  const done = plan.steps.filter((s) => s.done).length;
  const [active, pick] = useState(() =>
    Math.max(
      0,
      plan.steps.findIndex((s) => !s.done),
    ),
  );
  const item = plan.steps[active];
  const { data, message, reload } = useContent([item], false);
  const lesson = data[0]?.chapter.unit;
  const info = recordAt(books, item)!;
  const question = lesson?.tasks[item.quiz - 1];
  return (
    <section className="tc-student">
      <div className="tc-between">
        <p className="dm-tag">Лист ученика</p>
        <strong role="status">
          Выполнено {done} из {plan.steps.length}
        </strong>
      </div>
      <h2>{titleOf(plan)}</h2>
      {plan.goal.trim() && <p className="tc-break">{plan.goal}</p>}
      <progress value={done} max={plan.steps.length} aria-label="Выполнено занятий" />
      <div className="tc-columns">
        <ol className="tc-rail">
          {plan.steps.map((s, i) => (
            <li key={i}>
              <button aria-current={i === active ? 'step' : undefined} onClick={() => pick(i)}>
                <b>{s.done ? '✓' : number(i + 1)}</b>
                <span>{word(recordAt(books, s)!.title)}</span>
              </button>
            </li>
          ))}
        </ol>
        <article className="tc-sheet">
          <p className="dm-tag">
            {period(item, active)}
            {item.due ? ' · до ' + due(item.due) : ''}
          </p>
          <h3>{word(info.title)}</h3>
          <a className="tc-line" href={info.url}>
            {item.book.toUpperCase()} · {info.book.title} · Глава {item.chapter} · С. {info.page} ↗
          </a>
          <p>
            <b>Нагрузка</b> · {item.sessions} × {item.minutes} мин
          </p>
          {message && (
            <p role="alert">
              {message}{' '}
              <button className="tc-line" onClick={reload}>
                Повторить
              </button>
            </p>
          )}
          {!message && !lesson && <p role="status">Открываем главу…</p>}
          <h4>Домашнее задание</h4>
          <p className="tc-break">{item.task.trim() || (lesson&&word(lesson.tryIt))}</p>
          <div className="tc-actions">
            <a href={info.url + '&listen=1#audiobook'} className="tc-line">
              Слушать главу ↗
            </a>
            <a href={info.url + '&practice=1'} className="tc-line">
              К упражнению ↗
            </a>
          </div>
          {item.pass.trim() && (
            <>
              <h4>Как проверить себя</h4>
              <p className="tc-break">{item.pass}</p>
            </>
          )}
          {question && (
            <div className="tc-source">
              <strong>{question.ear ? 'Вопрос на слух' : 'Проверьте себя'}</strong>
              <p>{word(question.ask)}</p>
              <a className="tc-line" href={info.url + '&task=' + item.quiz}>
                Ответить в книге ↗
              </a>
            </div>
          )}
          <div className="tc-actions">
            <button aria-pressed={item.done} className="btn ink" onClick={() => mark(active)}>
              {item.done ? 'Снять отметку' : 'Занятие выполнено'}
            </button>
            {active + 1 < plan.steps.length && (
              <button className="tc-line" onClick={() => pick(active + 1)}>
                Дальше →
              </button>
            )}
            <button className="tc-line" onClick={() => print(active)}>
              Печатный лист
            </button>
          </div>
          {done === plan.steps.length && (
            <p role="status">
              <b>План выполнен.</b> Сохраните личную копию через «Файлы программы», чтобы перенести свои
              отметки.
            </p>
          )}
        </article>
      </div>
    </section>
  );
}
