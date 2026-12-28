import { useLayoutEffect, useEffect, useRef, useState } from 'react';
import {
  areas,
  questions,
  assessment,
  completed,
  freshQuiz,
  readQuiz,
  type Progress,
} from '../../music/diagnostic';
import { trainerInfo } from '../../data/tools';
import { remember } from '../../music/history';
import ResultCard from '../practice/ResultCard';
import './diagnostic.css';

type Link = { title: string; href: string };
type Props = {
  site: string;
  lessons: Record<string, Link & { minutes: number }>;
  books: Record<string, Link & { length: string }>;
};
const storageKey = 'dm.diagnostic.v1';
const count = questions.length;
const letters = 'АБВГ';
const number = (i: number) => String(i + 1).padStart(2, '0');

export default function Diagnostic({ lessons, books, site }: Props) {
  const [recorded, setRecorded] = useState<boolean>();
  const [quiz, setQuiz] = useState<Progress>(freshQuiz);
  const [loaded, setLoaded] = useState(false);
  const [saved, setSaved] = useState(true);
  const focus = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { answers, index, done } = quiz;
  const question = questions[index];
  const current = answers[index];
  const answered = answers.filter((v) => v !== null).length;
  const last = index === count - 1;
  useLayoutEffect(() => {
    try {
      setQuiz(readQuiz(sessionStorage.getItem(storageKey)));
    } catch {
      setSaved(false);
    }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      if (answered) sessionStorage.setItem(storageKey, JSON.stringify(quiz));
      else sessionStorage.removeItem(storageKey);
    } catch {
      setSaved(false);
    }
  }, [loaded, quiz, answered]);
  useLayoutEffect(() => {
    if (!focus.current) return;
    focus.current = false;
    heading.current?.focus({ preventScroll: true });
    const rect = heading.current?.getBoundingClientRect();
    if (rect && (rect.top < 100 || rect.top > window.innerHeight * 0.45))
      heading.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [index, done]);
  function answer(i: number) {
    const next = answers.slice();
    next[index] = i;
    setQuiz({ ...quiz, answers: next });
  }
  function turn(step: number) {
    focus.current = true;
    setQuiz({ ...quiz, index: step });
  }
  function advance() {
    if (current === null) return;
    if (!last) {
      turn(index + 1);
      return;
    }
    if (!completed(answers) || done) return;
    const result = assessment(answers);
    focus.current = true;
    setQuiz({ ...quiz, done: true });
    setRecorded(!!remember({ mode: 'diagnostic', level: 'basic', points: result.points, total: count }));
  }
  function retry() {
    focus.current = true;
    setRecorded(undefined);
    setQuiz(freshQuiz());
  }
  if (!done)
    return (
      <div className="mt mt-test">
        <div className="mt-question">
          <aside className="mt-progress" aria-label="Ход теста">
            <span className="eyebrow">{areas[question.area].title}</span>
            <div className="mt-count">
              <span className="label">Вопрос</span>
              <strong>{number(index)}</strong>
              <span className="label">из {count}</span>
            </div>
            <img src="/assets/etch-notes.webp" width={450} height={450} alt="" />
            <div
              className="mt-meter"
              role="progressbar"
              aria-label="Вопросов с ответом"
              aria-valuenow={answered}
              aria-valuemax={count}
              aria-valuemin={0}
            >
              {answers.map((value, i) => (
                <span key={i} data-answered={value !== null || undefined} data-now={index === i || undefined} />
              ))}
            </div>
          </aside>
          <form
            className="mt-form"
            onSubmit={(e) => {
              e.preventDefault();
              advance();
            }}
          >
            <h2 ref={heading} tabIndex={-1} id="mt-ask">
              {question.ask}
            </h2>
            <div className="mt-options" role="radiogroup" aria-labelledby="mt-ask" key={index}>
              {question.options.map((text, i) => (
                <label key={i}>
                  <input
                    type="radio"
                    name="choice"
                    value={i}
                    checked={current === i}
                    onChange={() => answer(i)}
                  />
                  <span aria-hidden="true">{letters[i]}</span>
                  <b>{text}</b>
                </label>
              ))}
            </div>
            <div className="mt-step">
              <button type="button" className="mt-link" onClick={() => turn(index - 1)} disabled={!index}>
                ← Назад
              </button>
              <button type="submit" className="btn ink" disabled={current === null}>
                {last ? 'Узнать результат' : 'Дальше'} →
              </button>
            </div>
          </form>
        </div>
        <div className="mt-explained">
          <p>У каждого вопроса один верный ответ. До конца теста вы можете вернуться и изменить свой выбор.</p>
          <p>
            {saved
              ? 'Ваши ответы хранятся только в этой вкладке. Если обновить страницу, тест продолжится с текущего вопроса.'
              : 'Хранилище вкладки недоступно. Завершите тест без перезагрузки страницы.'}
          </p>
        </div>
        <p className="mt-hint">
          После завершения итог попадёт в личную статистику этого браузера.{' '}
          <a className="mt-link" href="/challenges/#history">
            Как очистить историю →
          </a>
        </p>
      </div>
    );
  const result = assessment(answers);
  const perfect = result.points === count;
  return (
    <div className="mt mt-test">
      <div className="mt-summary">
        <div className="mt-result">
          <h2 ref={heading} tabIndex={-1}>
            Ваш результат
          </h2>
          <strong className="mt-percent">{result.percent}%</strong>
          <p className="mt-type">
            Верно {result.points} из {count} · {result.level}
          </p>
          <p>
            Каждый верный ответ даёт один балл. Тест проверяет знание теории. Технику игры и слух лучше
            оценивать за инструментом.
          </p>
        </div>
        <section className="mt-breakdown">
          <h2>По темам</h2>
          <ul>
            {result.summary.map((row) => (
              <li key={row.key}>
                <span>{row.title}</span>
                <b>
                  {row.points} / {row.total}
                </b>
                <div aria-hidden="true">
                  {Array.from({ length: row.total }, (_, i) => (
                    <i key={i} data-hit={row.points > i || undefined} />
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <p>
            <b>Сильные стороны. </b>
            {result.strengths.length
              ? result.strengths.map((row) => row.title).join(', ') + '.'
              : result.points
                ? 'Посмотрите, где вы ответили верно на один вопрос из двух. Начните повторение с разобранных примеров.'
                : 'Начните с базовых уроков и попробуйте пройти тест снова после занятий.'}
          </p>
          <p>
            <b>Что повторить. </b>
            {perfect
              ? 'Все вопросы решены верно. Можно переходить к новым задачам.'
              : result.revisit.map((row) => row.title).join(', ') + '.'}
          </p>
        </section>
      </div>
      <div className="mt-actions">
        {recorded === false && (
          <p>Не получилось сохранить итог в этом браузере. Карточка по-прежнему доступна.</p>
        )}
        <a className="mt-link" href="/challenges/#history">
          Моя статистика →
        </a>
        <a className="mt-link" href="/challenges/">
          Другие челленджи →
        </a>
      </div>
      <ResultCard
        score={{ mode: 'diagnostic', level: 'basic', points: result.points, total: count }}
        site={site}
      />
      <section className="mt-program">
        <p className="eyebrow">План занятий</p>
        <h2>{perfect ? 'Как развить навыки' : 'В каком порядке заниматься'}</h2>
        <p>
          {perfect
            ? 'Для следующего шага попробуйте перенести интервалы, аккорды и ступени на гриф.'
            : 'В начале плана темы с наибольшим числом ошибок. Сначала пройдите урок, затем закрепите его в тренажёре. Книга пригодится для углублённого разбора.'}
        </p>
        <ol>
          {result.next.map((entry, i) => {
            const lesson = lessons[entry.lesson];
            const tool = trainerInfo(entry.tool);
            const book = books[entry.book];
            return (
              <li key={entry.title}>
                <h3>
                  <span>{number(i)}</span>
                  {entry.title}
                </h3>
                <a href={lesson.href}>
                  <small>Урок · {lesson.minutes} мин</small>
                  {lesson.title} →
                </a>
                <a href={tool.href + entry.query}>
                  <small>Практика</small>
                  {tool.title} →
                </a>
                <a href={book.href} data-edition={entry.book.toLowerCase()}>
                  <small>Книга · {book.length}</small>
                  {book.title} →
                </a>
              </li>
            );
          })}
        </ol>
        <div className="mt-actions">
          <a className="mt-link" href="/tools/">
            Все инструменты →
          </a>
          <a className="mt-link" href="/lessons/">
            Все уроки →
          </a>
        </div>
      </section>
      <section className="mt-review">
        <h2>Разбор ответов</h2>
        <div>
          {questions.map((q, i) => {
            const selected = answers[i]!;
            const hit = selected === q.correct;
            return (
              <details key={i}>
                <summary>
                  <span className="label">
                    {number(i)} · {areas[q.area].title}
                  </span>
                  <b>{q.ask}</b>
                  <small data-hit={hit || undefined}>{hit ? 'Верно' : 'Ошибка'}</small>
                </summary>
                {!hit && <p>Ваш ответ — {q.options[selected]}.</p>}
                <p>
                  <b>Верный ответ — {q.options[q.correct]}.</b> {q.explain}
                </p>
              </details>
            );
          })}
        </div>
      </section>
      <div className="mt-step">
        <button type="button" className="btn ink" onClick={retry}>
          Пройти ещё раз →
        </button>
        <a className="mt-link" href="#top">
          Наверх ↑
        </a>
      </div>
    </div>
  );
}
