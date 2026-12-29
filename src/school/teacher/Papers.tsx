import {useWording} from '../orientation/useLeft';
import { useRef, useState } from 'react';
import { Plate } from '../../academy/Figure';
import {
  canonical,
  due,
  number,
  period,
  recordAt,
  titleOf,
  urlFor,
  type Syllabus,
  type Step,
  type Volume,
} from './model';
import { useContent, type Content } from './data';
import { savePages } from './exports';
import { QR } from './QR';
import '../../academy/figure.css';
import './paper.css';

const modes = {
  learner: 'План и задания',
  exercises: 'Только задания',
  overview: 'Только план',
  key: 'Ответы для преподавателя',
};
type Mode = keyof typeof modes;
type Props = { plan: Syllabus; books: Volume[]; only?: number };
type PageProps = { books: Volume[]; plan: Syllabus; name: string; start: number };
const taskLine = (s: Step) => s.sessions + ' × ' + s.minutes + ' мин' + (s.due ? ' · до ' + due(s.due) : '');
function Head({ title, index, name }: { title: string; index: string; name: string }) {
  return (
    <div className="tc-sign">
      <strong>● ● &nbsp; Двойная метка</strong>
      <span>
        {title} · {index}
      </span>
      {name && <b>{name}</b>}
    </div>
  );
}
export function PlanPages({ plan, books, name, start, steps }: PageProps & { steps: Step[] }) {
  const pages = Math.ceil(steps.length / 6);
  const stop = (i: number) => Math.ceil((i * steps.length) / pages);
  return Array.from({ length: pages }, (_, i) => (
    <Overview
      key={'plan' + i}
      name={name}
      plan={plan}
      books={books}
      start={start + stop(i)}
      position={i}
      total={pages}
      steps={steps.slice(stop(i), stop(i + 1))}
    />
  ));
}
function Lines({ how = 2 }: { how?: number }) {
  return (
    <div className="tc-write" aria-hidden="true">
      {Array.from({ length: how }, (_, i) => (
        <div key={i} />
      ))}
    </div>
  );
}
function Overview({
  books,
  plan,
  name,
  start,
  steps,
  position,
  total,
}: PageProps & { steps: Step[]; position: number; total: number }) {
  const word=useWording();
  return (
    <article className="tc-page tc-map">
      <Head title="План занятий" index={number(position + 1) + ' / ' + number(total)} name={name} />
      <h3>{titleOf(plan)}</h3>
      {!!plan.goal.trim() && <p className="tc-aim">{plan.goal}</p>}
      <ol>
        {steps.map((s, k) => {
          const entry = recordAt(books, s)!;
          return (
            <li key={k}>
              <b>{number(start + k + 1)}</b>
              <div>
                <small>
                  {period(s, start + k)} · {taskLine(s)}
                </small>
                <a href={canonical + entry.url} target="_blank" rel="noreferrer">
                  {word(entry.title)}
                </a>
                <p>
                  {s.book.toUpperCase()} · {entry.book.title} · Глава {s.chapter} · С. {entry.page}
                </p>
              </div>
              <span aria-hidden="true">□</span>
            </li>
          );
        })}
      </ol>
      <strong>Что получилось и что повторить на следующем занятии</strong>
      <Lines how={3} />
    </article>
  );
}
function Page({
  books,
  plan,
  name,
  start: i,
  s,
  content,
  teacher,
}: PageProps & { s: Step; content: Content; teacher: boolean }) {
  const word=useWording();
  const entry = recordAt(books, s)!,
    unit = content.chapter.unit,
    question = s.quiz ? unit.tasks[s.quiz - 1] : undefined;
  const answer = content.answer;
  const task = s.task.trim() || word(unit.tryIt);
  const check = s.pass.trim();
  const title = teacher ? 'Проверка' : 'Домашнее задание';
  const ask = question && question.ask.length + question.choices.join('').length;
  const dense = task.length + check.length + titleOf(plan).length + (ask || 0) > 600;
  return (
    <article className={'tc-page' + (dense ? ' tc-dense' : '')} data-worksheet={s.book + '.' + s.chapter}>
      <Head title={title} index={number(i + 1)} name={name} />
      <div className="tc-sheet-head">
        <div>
          <small>
            {titleOf(plan)} · {period(s, i)}
          </small>
          <h3>{word(entry.title)}</h3>
          <a href={canonical + entry.url} target="_blank" rel="noreferrer">
            {s.book.toUpperCase()} · {entry.book.title} · Глава {s.chapter} · С. {entry.page}
          </a>
          <p>{taskLine(s)}</p>
        </div>
        <QR url={urlFor(books, s)} label={s.quiz ? (question?.ear ? 'Слушать' : 'К вопросу') : 'К главе'} />
      </div>
      <div className="tc-job">
        <h4>Что сделать</h4>
        <p>{task}</p>
      </div>
      {teacher ? (
        <div className="tc-job">
          <h4>Разбор из книги</h4>
          <p>{word(unit.example)}</p>
        </div>
      ) : (
        <Plate fig={unit.figure} staticNotes />
      )}
      {!!check && (
        <div className="tc-job">
          <h4>Критерий выполнения</h4>
          <p>{check}</p>
        </div>
      )}
      {question && (
        <div className="tc-question">
          <h4>{question.ear ? 'Включите запись по QR-коду и ответьте' : 'Контрольный вопрос'}</h4>
          <p>{word(question.ask)}</p>
          {teacher && answer ? (
            <div className="tc-key">
              <strong>{word(answer.correct)}</strong>
              <p>{word(answer.why)}</p>
            </div>
          ) : (
            <ol>
              {question.choices.map((v, k) => (
                <li key={k}>
                  <b>{'АБВГДЕЖЗ'[k] ?? k + 1}.</b> {word(v)}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
      {teacher && !question && <p>Контрольный вопрос для этого занятия не выбран.</p>}
      <div className="tc-remarks">
        <b>{teacher ? 'Что обсудить с учеником' : 'Что получилось и где возник вопрос'}</b>
        <Lines how={teacher ? 4 : 2} />
      </div>
      <div className="tc-report">
        {teacher ? 'Дата проверки __________________' : 'Дата __________________'}
        <span>{teacher ? 'Вернуться к теме □' : 'Выполнено □'}</span>
      </div>
    </article>
  );
}

export function Papers({ plan, books, only }: Props) {
  const word=useWording();
  const [mode, select] = useState<Mode>(only === undefined ? 'learner' : 'exercises');
  const [start, from] = useState(only ?? 0);
  const [end, to] = useState(only ?? Math.min(plan.steps.length - 1, 49));
  const [name, showName] = useState(false);
  const [message, tell] = useState('');
  const [busy, wait] = useState(false);
  const preview = useRef<HTMLDivElement>(null);
  const selected = plan.steps.slice(start, end + 1);
  const teacher = mode === 'key';
  const overview = mode === 'overview';
  const { data, pending, message: problem, reload } = useContent(overview ? [] : selected, teacher);

  const label = name ? plan.group : '';
  const common = { books, plan, name: label };
  const exportable = !pending && !problem && !busy;
  const choose = plan.steps.map((s, i) => (
    <option value={i} key={i}>
      {number(i + 1)} · {word(recordAt(books, s)!.title)}
    </option>
  ));
  async function output(html: boolean) {
    if (!exportable || !preview.current) return;
    wait(true);
    tell('');
    try {
      if (html) {
        savePages(preview.current, teacher);
        tell('Комплект сохранён. Откройте HTML в браузере. Для переходов к книгам и звуку потребуется сеть.');
      } else {
        await document.fonts.ready;
        window.print();
      }
    } catch {
      tell('Не удалось подготовить комплект. Проверьте загрузку и доступ к печати.');
    } finally {
      wait(false);
    }
  }
  return (
    <section className="tc-papers">
      <div className="tc-print-tools">
        <p className="dm-tag">Печатная мастерская · A4</p>
        <h2>Комплект занятий</h2>
        <div className="tc-choices">
          <label>
            Что включить
            <select
              value={mode}
              onChange={(e) => {
                select(e.target.value as Mode);
                tell('');
              }}
            >
              {Object.entries(modes).map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            С занятия
            <select
              value={start}
              onChange={(e) => {
                const n = +e.target.value;
                from(n);
                to(Math.min(Math.max(n, end), n + 49));
                tell('');
              }}
            >
              {choose}
            </select>
          </label>
          <label>
            По занятие
            <select
              value={end}
              onChange={(e) => {
                const n = +e.target.value;
                to(n);
                from(Math.max(Math.min(start, n), n - 49));
                tell('');
              }}
            >
              {choose}
            </select>
          </label>
        </div>
        {plan.steps.length > 50 && (
          <p>
            Для больших программ печатайте по 50 занятий за раз. Смена границы сдвинет вторую, если в диапазон
            попало больше 50 занятий.
          </p>
        )}
        {plan.group.trim() && (
          <label className="tc-check">
            <input type="checkbox" checked={name} onChange={(e) => showName(e.target.checked)} /> Указать «
            {plan.group}» на листах
          </label>
        )}
        <p>
          {teacher
            ? 'Здесь показаны разборы и ответы. Используйте эту копию для проверки.'
            : 'Ответы и ваши личные записи в комплект ученика не входят.'}{' '}
          QR-коды ведут на сайт школы и содержат только ссылку на главу или вопрос. Для PDF выберите «Сохранить
          как PDF» в окне печати.
        </p>
        <div className="tc-actions">
          <button className="btn ink" disabled={!exportable} onClick={() => output(false)}>
            Печать / PDF
          </button>
          <button className="tc-line" disabled={!exportable} onClick={() => output(true)}>
            Скачать HTML ↓
          </button>
          <span role="status">
            {message ||
              (pending
                ? 'Готовим задания · ' + (selected.length - pending) + ' из ' + selected.length
                : 'Выбрано занятий · ' + selected.length + ' из ' + plan.steps.length)}
          </span>
        </div>
        {problem && (
          <p role="alert">
            {problem}{' '}
            <button className="tc-line" onClick={reload}>
              Повторить
            </button>
          </p>
        )}
      </div>
      {!pending && !problem && (
        <div ref={preview} className="tc-paper js-lens-skip" data-format={mode}>
          {(mode === 'learner' || overview) && <PlanPages {...common} start={start} steps={selected} />}
          {!overview &&
            selected.map((s, i) => (
              <Page
                {...common}
                start={start + i}
                key={'sheet' + i}
                s={s}
                content={data[i]!}
                teacher={teacher}
              />
            ))}
        </div>
      )}
    </section>
  );
}
