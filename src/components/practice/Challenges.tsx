import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import {
  challengeModes,
  challengeRound,
  freshSeed,
  levelText,
  readChallenge,
  readShared,
  roundPath,
  topics,
  percent,
  type RoundConfig,
  type Score,
  type Attempt,
  type Prompt,
} from '../../music/challenge';
import { loadHistory, eraseHistory, practiceHistoryKey, remember } from '../../music/history';
import { values } from '../../music/rhythm';
import ShareLink from './ShareLink';
import ResultCard from './ResultCard';
import HistoryPanel from './HistoryPanel';
import ChallengeStimulus from './ChallengeStimulus';
import './challenges.css';

const two = (n: number) => String(n).padStart(2, '0');
type Screen = 'setup' | 'active' | 'result';
const letters = 'АБВГ';
function streak(rows: Prompt[], answers: string[]) {
  let n = 0;
  for (let i = answers.length - 1; i >= 0 && answers[i] === rows[i].answer; i--) n++;
  return n;
}

export default function Challenges({ site }: { site: string }) {
  const [ready, setReady] = useState(false);
  const [config, setConfig] = useState<RoundConfig>(() => readChallenge(new URLSearchParams(), 1));
  const [screen, setScreen] = useState<Screen>('setup');
  const [history, setHistory] = useState<Attempt[]>([]);
  const [available, setAvailable] = useState(true);
  const [shared, setShared] = useState<Score>();
  const [rows, setRows] = useState<Prompt[]>([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const locked = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const focus = useRef<'head' | 'answer' | undefined>(undefined);
  const { mode, count, level } = config;
  const info = topics[mode];
  const question = rows[index];
  const choice = answers[index];
  const hit = choice === question?.answer;
  const points = answers.filter((value, i) => value === rows[i]?.answer).length;
  const score = { mode, points, total: count, level };
  const active = screen === 'active';
  const ending = index === count - 1;
  function restore() {
    const data = loadHistory();
    setAvailable(!!data);
    setHistory(data ?? []);
  }
  useLayoutEffect(() => {
    const params = new URLSearchParams(location.search);
    setConfig(readChallenge(params, freshSeed()));
    setReady(true);
    setShared(readShared(params, location.hash));
    restore();
  }, []);
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (!e.key || e.key === practiceHistoryKey) restore();
    }
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', restore);
    };
  }, []);
  useLayoutEffect(() => {
    if (!focus.current) return;
    const response = focus.current === 'answer';
    focus.current = undefined;
    const el = response ? feedback.current : heading.current;
    el?.focus({ preventScroll: true });
    const view = response ? el : box.current;
    const rect = view?.getBoundingClientRect();
    if (rect && (rect.top < 100 || rect.bottom > window.innerHeight - 10))
      view?.scrollIntoView({ block: response ? 'nearest' : 'start', behavior: 'instant' });
  }, [index, screen, choice]);
  function configure(part: Partial<RoundConfig>) {
    setConfig({ ...config, ...part });
    setShared(undefined);
  }
  function start(newSet = false) {
    if (active || locked.current) return;
    locked.current = true;
    const current = newSet ? { ...config, seed: freshSeed() } : config;
    setConfig(current);
    setRows(challengeRound(current));
    setIndex(0);
    setAnswers([]);
    setShared(undefined);
    focus.current = 'head';
    setScreen('active');
  }
  function setup() {
    locked.current = false;
    setAnswers([]);
    setRows([]);
    setIndex(0);
    setScreen('setup');
    setShared(undefined);
    focus.current = 'head';
  }
  function answer(value: string) {
    if (choice !== undefined || !active) return;
    setAnswers([...answers, value]);
    focus.current = 'answer';
  }
  function next() {
    if (!active || !choice) return;
    focus.current = 'head';
    if (!ending) {
      setIndex(index + 1);
      return;
    }
    if (!locked.current) return;
    locked.current = false;
    const updated = remember(score);
    if (updated) setHistory(updated);
    setAvailable(!!updated);
    setScreen('result');
  }
  function clear() {
    if (eraseHistory()) {
      setHistory([]);
      setAvailable(true);
    } else setAvailable(false);
  }
  return (
    <div className="mt cg" style={{ '--cg': info.accent } as CSSProperties}>
      <div ref={box} className="cg-board">
        {screen === 'setup' && (
          <>
            {shared && (
              <div className="cg-shared">
                <div>
                  <p className="eyebrow">Результат по ссылке</p>
                  <h2>{topics[shared.mode].title}</h2>
                  <p>Этот счёт можно изменить в адресе. Он не учитывается в вашей статистике.</p>
                </div>
                <strong>
                  {shared.points} / {shared.total}
                </strong>
                {shared.mode === 'diagnostic' ? (
                  <a href="/diagnostic/" className="btn ink">
                    Пройти тест →
                  </a>
                ) : (
                  <button type="button" className="btn ink" disabled={!ready} onClick={() => start()}>
                    Те же вопросы →
                  </button>
                )}
              </div>
            )}
            <div className="cg-modes" role="group" aria-label="Вид тренировки">
              {challengeModes.map((item, i) => (
                <button
                  type="button"
                  key={item}
                  aria-pressed={item === mode}
                  onClick={() => configure({ mode: item })}
                >
                  <small>{two(i + 1)}</small>
                  <span>{topics[item].title}</span>
                </button>
              ))}
            </div>
            <div className="cg-intro">
              <div className="cg-poster">
                <div>
                  <span className="label">
                    {levelText[level]} · {count} вопросов
                  </span>
                  <h2 tabIndex={-1} ref={heading}>
                    {info.title}
                  </h2>
                </div>
                <img src={'/assets/etch-' + info.art + '.webp'} width={460} height={460} alt="" />
              </div>
              <div className="cg-options">
                <p className="cg-desc" aria-live="polite">
                  {info[level]}
                </p>
                <div className="cg-fields">
                  <div>
                    <p className="label">Уровень</p>
                    <div className="rf-choice" role="group" aria-label="Уровень">
                      {(['basic', 'plus'] as const).map((value) => (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={level === value}
                          onClick={() => configure({ level: value })}
                        >
                          {levelText[value]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="label">Вопросов</p>
                    <div className="rf-choice" role="group" aria-label="Число вопросов">
                      {([5, 10] as const).map((value) => (
                        <button
                          type="button"
                          key={value}
                          aria-pressed={count === value}
                          onClick={() => configure({ count: value })}
                        >
                          {value}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="mt-actions">
                  <button type="button" className="btn ink" disabled={!ready} onClick={() => start()}>
                    Начать тренировку →
                  </button>
                  <a className="mt-link" href="#history">
                    Моя статистика ↓
                  </a>
                </div>
                <ShareLink path={roundPath(config)} label="Ссылка на эти задания" />
              </div>
            </div>
          </>
        )}
        {active && question && (
          <>
            <div className="cg-running">
              <div className="cg-bar">
                <p className="label">
                  {info.title} · {levelText[level]}
                </p>
                <div className="cg-cells" aria-hidden="true">
                  {rows.map((row, i) => (
                    <i
                      key={row.id}
                      data-state={
                        answers[i]
                          ? answers[i] === row.answer
                            ? 'hit'
                            : 'miss'
                          : i === index
                            ? 'now'
                            : undefined
                      }
                    />
                  ))}
                </div>
                <span>
                  Верно {points} из {count} · Подряд {streak(rows, answers)}
                </span>
                <button className="mt-link" type="button" onClick={setup}>
                  Выйти
                </button>
              </div>
              <div className="cg-question">
                <ChallengeStimulus key={question.id} prompt={question} />
                <div>
                  <p className="label">
                    Вопрос {two(index + 1)} / {two(count)}
                  </p>
                  <h2 tabIndex={-1} ref={heading}>
                    {question.ask}
                  </h2>
                  <p className="cg-question-label">{question.caption}</p>
                  <div className="cg-answers" role="group" aria-label={question.ask}>
                    {question.choices.map((option, i) => (
                      <button
                        type="button"
                        key={option}
                        aria-disabled={!!choice}
                        aria-pressed={choice === option}
                        onClick={() => answer(option)}
                        data-judgement={
                          choice
                            ? option === question.answer
                              ? 'right'
                              : choice === option
                                ? 'wrong'
                                : undefined
                            : undefined
                        }
                      >
                        <small>{letters[i]}</small>
                        {option}
                      </button>
                    ))}
                  </div>
                  {choice && (
                    <div className="cg-feedback" ref={feedback} tabIndex={-1}>
                      <div role="status" aria-atomic="true">
                        <h3>{hit ? 'Верно!' : 'Верный ответ — ' + question.answer}</h3>
                        <p>{question.explain}</p>
                      </div>
                      <button type="button" className="btn ink" onClick={next}>
                        {ending ? 'Показать результат' : 'Дальше'} →
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
        {screen === 'result' && (
          <>
            <div className="cg-finish">
              <div className="cg-finish-score">
                <p className="label">
                  {info.title} · {levelText[level]}
                </p>
                <strong>{percent(score)}%</strong>
                <h2 ref={heading} tabIndex={-1}>
                  Верно {points} из {count}
                </h2>
              </div>
              <div>
                <h3>{points === count ? 'Все ответы верны' : 'Разберите свои ответы'}</h3>
                <p>
                  {points === count
                    ? 'Сохраните результат или попробуйте новые задания на том же уровне.'
                    : 'Под карточкой есть разбор каждого вопроса. Откройте сложный пример и проверьте его на схеме.'}
                </p>
                <div className="mt-actions">
                  <button type="button" className="btn ink" onClick={() => start(true)}>
                    Новые вопросы →
                  </button>
                  <button type="button" className="mt-link" onClick={() => start()}>
                    Повторить те же
                  </button>
                </div>
                <div className="mt-actions">
                  <button type="button" className="mt-link" onClick={setup}>
                    Сменить тему или уровень
                  </button>
                  <a className="mt-link" href="#history">
                    К статистике ↓
                  </a>
                </div>
                {!available && <p role="status">Браузер не сохранил попытку. Вы можете скачать карточку.</p>}
              </div>
            </div>
            <ResultCard score={score} config={config} site={site} />
            <section className="cg-review">
              <h2>Разбор попытки</h2>
              {rows.map((row, i) => (
                <details key={row.id}>
                  <summary>
                    <span>{two(i + 1)}</span>
                    <strong>
                      {row.point
                        ? row.caption
                        : row.pair
                          ? row.pair.join(' → ')
                          : row.symbol
                            ? values[row.symbol].title + ' · ' + row.caption
                            : row.shape && row.shape.map((f) => f ?? '×').join(' ')}
                    </strong>
                    <b>{answers[i] === row.answer ? 'Верно' : 'Ошибка'}</b>
                  </summary>
                  <p>
                    Ваш ответ — {answers[i]}. {answers[i] !== row.answer && 'Правильно — ' + row.answer + '. '}
                    {row.explain}
                  </p>
                  <a className="mt-link" href={row.link}>
                    Проверить на схеме →
                  </a>
                </details>
              ))}
              <a className="mt-link" href={info.related}>
                {info.action} →
              </a>
            </section>
          </>
        )}
      </div>
      {!active && (
        <a className="cg-diagnostic" href="/diagnostic/">
          <div>
            <span className="label">Тест · 16 вопросов</span>
            <h2>«Насколько хорошо ты знаешь гитару?»</h2>
          </div>
          <p>Восемь тем, разбор ответов и личный план занятий.</p>
          <b>Пройти тест →</b>
        </a>
      )}
      <HistoryPanel history={history} available={available} clear={clear} />
    </div>
  );
}
