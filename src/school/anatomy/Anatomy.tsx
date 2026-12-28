import { useEffect, useState, useRef } from 'react';
import { profile, setHand } from '../profile';
import { Flat } from './Flat';
import type { mountModel } from './scene';
import {
  catalog,
  pieces,
  classes,
  demo,
  reveal,
  isPart,
  remove,
  restore,
  whole,
  type Perspective,
  type Part,
} from './instrument';
import '../school.css';
import './parts.css';

type Props = {
  model: Perspective;
  choose: (p: Part) => void;
  update: (p: Partial<Perspective>) => void;
  challenge: boolean;
};
const number = (id: Part) => String(pieces.indexOf(id) + 1).padStart(2, '0');
function Desk(props: Props) {
  const latest = useRef(props);
  latest.current = props;
  const { model, choose, update, challenge } = props;
  const [engine, status] = useState<'loading' | '3d' | 'flat'>('loading');
  const [plain, prefer] = useState(false);
  const node = useRef<HTMLCanvasElement>(null),
    pin = useRef<HTMLSpanElement>(null);
  const tool = useRef<ReturnType<typeof mountModel> | null>(null);
  useEffect(() => {
    const canvas = node.current!;
    let active = true;
    const fallback = () => {
      if (active) {
        tool.current?.dispose();
        tool.current = null;
        status('flat');
      }
    };
    canvas.addEventListener('webglcontextlost', fallback);
    if (
      !canvas.getContext('webgl2', {
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'low-power',
      })
    )
      fallback();
    else
      import('./scene')
        .then(({ mountModel }) => {
          if (!active) return;
          const display = mountModel(canvas, {
            choose: (p) => latest.current.choose(p),
            turn: (yaw, tilt) => latest.current.update({ yaw, tilt }),
            mark: (x, y, hide) => {
              if (pin.current) {
                pin.current.style.left = x + '%';
                pin.current.style.top = y + '%';
                pin.current.style.visibility = hide ? 'hidden' : 'visible';
              }
            },
          });
          tool.current = display;
          display.update(latest.current.model);
          status('3d');
        })
        .catch(fallback);
    return () => {
      active = false;
      canvas.removeEventListener('webglcontextlost', fallback);
      tool.current?.dispose();
      tool.current = null;
    };
  }, []);
  const flat = plain || engine === 'flat';
  useEffect(() => {
    if (!flat) tool.current?.update(model);
  }, [model, flat]);
  const { view, part, distance, tilt, yaw } = model;
  return (
    <div className="ax-table" data-mode={flat ? 'flat' : engine}>
      <div className="ax-top">
        <div role="group" aria-label="Масштаб">
          {(['whole', 'near', 'alone'] as const).map((value, i) => (
            <button
              key={value}
              type="button"
              disabled={challenge && value !== 'whole'}
              aria-pressed={view === value}
              onClick={() => (value === 'near' ? update(reveal(model, part)) : update({ view: value }))}
            >
              {['Целиком', 'Крупно', 'Отдельно'][i]}
            </button>
          ))}
        </div>
        {engine === '3d' && (
          <button type="button" className="ax-dimensions" onClick={() => prefer(!plain)} aria-pressed={plain}>
            {plain ? 'Включить 3D' : 'Схема 2D'}
          </button>
        )}
      </div>
      <div className="ax-canvas">
        <canvas ref={node} aria-hidden="true" hidden={flat} />
        {flat && <Flat model={model} choose={choose} challenge={challenge} />}
        {engine === 'loading' && (
          <span className="ax-loading" role="status">
            Готовим модель…
          </span>
        )}
        <span className="ax-pin" ref={pin} hidden={flat || challenge || engine !== '3d'} aria-hidden="true">
          {number(part)}
        </span>
      </div>
      <div className="ax-deck">
        <div className="ax-lever">
          <button
            type="button"
            className="ax-primary"
            onClick={() =>
              update(
                distance > 0 && view !== 'alone'
                  ? whole(model.left)
                  : { view: 'whole', distance: 100, yaw: -45, tilt: -17 },
              )
            }
          >
            {distance > 0 && view !== 'alone' ? 'Собрать' : 'Разобрать'}
          </button>
          <label>
            <span>
              Раздвинуть детали <b>{distance}%</b>
            </span>
            <input
              type="range"
              min="0"
              max="100"
              aria-label="Раздвинуть детали"
              value={distance}
              onChange={(e) => {
                const v = +e.currentTarget.value;
                update({ distance: v, view: 'whole', ...(distance === 0 && v > 0 ? { yaw: -45 } : {}) });
              }}
            />
          </label>
        </div>
        {!flat ? (
          <div className="ax-turn">
            <label>
              <span>Поворот</span>
              <input
                type="range"
                min="-180"
                max="180"
                aria-label="Поворот"
                value={yaw}
                onChange={(e) => update({ yaw: +e.currentTarget.value })}
              />
            </label>
            <label>
              <span>Наклон</span>
              <input
                type="range"
                min="-55"
                max="55"
                aria-label="Наклон"
                value={tilt}
                onChange={(e) => update({ tilt: +e.currentTarget.value })}
              />
            </label>
            <button type="button" onClick={() => update({ yaw: Math.abs(yaw) > 90 ? 0 : 180, tilt: 0 })}>
              {Math.abs(yaw) > 90 ? 'Спереди' : 'Со спинки'}
            </button>
          </div>
        ) : (
          <p className="ax-muted">
            {plain ? 'Плоская схема.' : 'WebGL недоступен. Открыта схема.'} Нажмите на деталь или выберите её в
            списке.
          </p>
        )}
      </div>
    </div>
  );
}

type Quiz = { deck: Part[]; at: number; misses: Part[]; solved: boolean; score: number };
const makeQuiz = (): Quiz => {
  const deck = [...pieces];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return { deck: deck.slice(0, 5), at: 0, misses: [], solved: false, score: 0 };
};
export function Anatomy() {
  const [model, set] = useState<Perspective>(demo);
  const [quiz, ask] = useState<Quiz>();
  const [message, say] = useState('');
  const [learned, read] = useState<Part[]>([]);
  const [ready, enable] = useState(false);
  const { part, hidden, left } = model;
  const item = catalog[part];
  const current = pieces.indexOf(part);
  const challenge = !!quiz && !quiz.solved;
  useEffect(() => {
    const p = new URL(location.href).searchParams;
    const part = p.get('part'),
      start = whole(profile().hand === 'left');
    const first = isPart(part) ? reveal(start, part) : start;
    if (p.get('split') === '1') Object.assign(first, { distance: 100, yaw: -45, view: 'whole' });
    set(first);
    enable(true);
    const sync = () => update({ left: profile().hand === 'left' });
    const events = ['dm:hand', 'dm:sync', 'dm:intro', 'storage'];
    events.forEach((e) => window.addEventListener(e, sync));
    return () => events.forEach((e) => window.removeEventListener(e, sync));
  }, []);
  useEffect(() => {
    if (!ready || quiz) return;
    const url = new URL(location.href);
    if (part === 'body') url.searchParams.delete('part');
    else url.searchParams.set('part', part);
    if (model.distance === 100 && model.view === 'whole') url.searchParams.set('split', '1');
    else url.searchParams.delete('split');
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }, [ready, quiz, part, model.distance, model.view]);
  function update(p: Partial<Perspective>) {
    set((prev) => ({ ...prev, ...p }));
  }
  function check(p: Part) {
    if (!quiz || quiz.solved) return;
    if (quiz.deck[quiz.at] === p) {
      ask({ ...quiz, solved: true, score: quiz.score + Number(!quiz.misses.length) });
      set(reveal(whole(left), p));
      say('');
    } else {
      ask({ ...quiz, misses: [...new Set([...quiz.misses, p])] });
      say(catalog[p].title + '. ' + catalog[p].what + ' Попробуйте ещё раз.');
    }
  }
  function choose(p: Part, near = false) {
    if (challenge) {
      check(p);
      return;
    }
    if (quiz) return;
    set(reveal(model, p, near));
    say('');
    read((prev) => (prev.includes(p) ? prev : [...prev, p]));
  }
  const scroll = () => {
    document.getElementById('anatomy')?.scrollIntoView({ behavior: 'instant', block: 'start' });
  };
  const start = () => {
    set(whole(left));
    ask(makeQuiz());
    say('');
    scroll();
  };
  const end = () => {
    set(whole(left));
    ask(undefined);
    say('');
  };
  function next() {
    if (!quiz) return;
    set(whole(left));
    ask({ ...quiz, misses: [], solved: false, at: quiz.at + 1 });
    say('');
    scroll();
  }
  return (
    <div className="dm-school ax" data-own-controls="">
      <div className="wrap ax-head">
        <div>
          <p className="ax-tag">Мастерская · 20 узлов</p>
          <h1>
            Устройство <em>гитары</em>
          </h1>
          <p>Поверните гитару и выберите деталь. Загляните под накладку и проследите путь сигнала.</p>
        </div>
        <div className="ax-head-actions">
          <label>
            <input
              type="checkbox"
              checked={left}
              onChange={(e) => {
                const left = e.currentTarget.checked;
                update({ left });
                setHand(left);
              }}
            />{' '}
            Для левши
          </label>
          <button type="button" onClick={quiz ? end : start} className="ax-primary">
            {quiz ? 'Выйти из проверки' : 'Найти 5 деталей ↗'}
          </button>
        </div>
      </div>
      <div id="anatomy" className="wrap">
        {challenge && (
          <div className="ax-clue" aria-live="polite">
            <b>
              Задание {quiz.at + 1} из {quiz.deck.length}
            </b>{' '}
            {catalog[quiz.deck[quiz.at]].clue}
          </div>
        )}
        <div className="ax-center">
          <Desk model={model} update={update} choose={choose} challenge={challenge} />
          <section className="ax-card" aria-label={challenge ? 'Выбор ответа' : 'Карточка детали'}>
            {challenge ? (
              <div>
                <p className="ax-tag">
                  Проверка · {quiz.at + 1} / {quiz.deck.length}
                </p>
                <h2>Покажите деталь</h2>
                <p>Выберите её прямо на гитаре или в списке внизу. Для скрытых частей раздвиньте модель.</p>
                <p role="status" className="ax-hint">
                  {message ||
                    'За каждый ответ с первой попытки вы получите один балл. Можно пробовать сколько угодно раз.'}
                </p>
                <div className="ax-line">
                  <button
                    type="button"
                    onClick={() => {
                      ask({ ...quiz, solved: true, misses: pieces });
                      set(reveal(whole(left), quiz.deck[quiz.at]));
                      say('');
                    }}
                  >
                    Показать ответ
                  </button>
                  <a href="#details-list">К списку ↓</a>
                </div>
              </div>
            ) : (
              <>
                <div className="ax-pager">
                  <span className="ax-tag">
                    {quiz
                      ? quiz.misses.length === pieces.length
                        ? 'Разбор ответа'
                        : 'Нашли!'
                      : classes[item.group]}{' '}
                    · {number(part)}
                  </span>
                  {!quiz && (
                    <div>
                      {[-1, 1].map((d) => (
                        <button
                          type="button"
                          key={d}
                          aria-label={d === 1 ? 'Следующая деталь' : 'Предыдущая деталь'}
                          onClick={() => choose(pieces[(current + d + pieces.length) % pieces.length], true)}
                        >
                          {d === 1 ? '→' : '←'}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div aria-live="polite" aria-atomic="true">
                  <h2>{item.title}</h2>
                  <p>{item.what}</p>
                  <div className="ax-practice">
                    <h3>Проверьте на модели</h3>
                    <p>{item.check}</p>
                  </div>
                </div>
                {quiz ? (
                  <div className="ax-results">
                    <p role="status">
                      С первой попытки — {quiz.score} из {quiz.at + 1}.
                    </p>
                    <div className="ax-line">
                      {quiz.at + 1 < quiz.deck.length ? (
                        <button type="button" className="ax-ink" onClick={next}>
                          Дальше →
                        </button>
                      ) : (
                        <button type="button" className="ax-ink" onClick={start}>
                          Ещё 5 деталей
                        </button>
                      )}
                      <button type="button" onClick={end}>
                        К модели
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="ax-line">
                      <button
                        className="ax-ink"
                        type="button"
                        disabled={hidden.length === pieces.length - 1}
                        onClick={() => {
                          set(remove(model));
                          say('Снято · ' + item.title);
                        }}
                      >
                        Снять
                      </button>
                      <button
                        type="button"
                        disabled={!hidden.length}
                        onClick={() => {
                          set(restore(model));
                          say('Вернули · ' + catalog[hidden.at(-1)!].title);
                        }}
                      >
                        Вернуть {hidden.length ? '(' + hidden.length + ')' : ''}
                      </button>
                      <button
                        type="button"
                        className="ax-clear"
                        onClick={() => {
                          set(whole(left));
                          say('Все детали на месте.');
                        }}
                      >
                        Сначала
                      </button>
                    </div>
                    <div className="ax-caption" role="status">
                      {message || 'Это учебная схема. Для занятия разбирать настоящую гитару не нужно.'}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
        <section className="ax-details" id="details-list" aria-labelledby="ax-detail-title">
          <div className="ax-between">
            <h2 id="ax-detail-title">{challenge ? 'Выберите ответ' : 'Все детали'}</h2>
            <p>
              {!quiz
                ? 'Выбрано за занятие · ' + learned.length + ' из ' + pieces.length
                : quiz.solved
                  ? 'Задание завершено.'
                  : 'Выберите один узел из двадцати.'}
            </p>
          </div>
          <div className="ax-categories">
            {classes.map((title, g) => (
              <div key={g}>
                <h3>{title}</h3>
                {pieces
                  .filter((k) => catalog[k].group === g)
                  .map((k) => (
                    <button
                      type="button"
                      key={k}
                      data-unit={k}
                      aria-pressed={!challenge && k === part}
                      disabled={!!quiz?.solved}
                      onClick={() => {
                        choose(k, true);
                        scroll();
                      }}
                    >
                      <span>{number(k)}</span>
                      {catalog[k].title}
                      {(challenge ? quiz.misses.includes(k) : hidden.includes(k) || learned.includes(k)) && (
                        <small>{challenge ? '×' : hidden.includes(k) ? 'снято' : '✓'}</small>
                      )}
                    </button>
                  ))}
              </div>
            ))}
          </div>
        </section>
        <aside className="ax-end">
          <h2>От щипка к звуку</h2>
          <p>
            У этой учебной электрогитары мензура 648 мм, 22 лада и неподвижный бридж. Увеличены толщина тонких
            струн и мелкие крепления. В вашей гитаре детали могут отличаться.
          </p>
          <div className="ax-line">
            <a href="/school/strings/">Как колеблется струна ↗</a>
            <a href="/school/rig/?room=1">Собрать цепь эффектов ↗</a>
            <a href="/school/chain/">Подключить гитару ↗</a>
          </div>
        </aside>
      </div>
    </div>
  );
}
