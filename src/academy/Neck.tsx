import {useLeft} from '../school/orientation/useLeft';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { note, pitch, standard, dropD, dadgad, type Point, type Lab, type Figure } from './model';
import { createPluck } from '../music/strings';
import type { Player } from './usePlayer';
import { Recordings } from './Recordings';

const tunings = [standard, dropD, dadgad];
const names = ['Стандартный', 'Drop D', 'DADGAD'];
export function Neck({
  lab,
  fig,
  player,
  retune = false,
}: {
  lab: Lab;
  fig: Extract<Figure, { kind: 'map' }>;
  player: Player;
  retune?: boolean;
}) {
  const left=useLeft();
  const refTone = lab.reference;
  const compare = refTone ? pitch(...refTone) : 0;
  const [tune, change] = useState(0);
  const [hint, toggle] = useState(!refTone);
  const [fixed, preserve] = useState(true);
  const [choice, choose] = useState<Point | null>(null);
  const [keyboard, move] = useState<Point>(refTone || fig.points[0]);
  const [found, mark] = useState<string[]>([]);
  const [reply, say] = useState('');
  const [right, result] = useState(false);
  const tuning = retune ? tunings[tune] : fig.tuning;
  const possible = refTone
    ? tuning
        .map((base, i) => [6 - i, compare - base] as Point)
        .filter(([s, n]) => s !== refTone[0] && n >= 0 && n <= fig.max)
    : [];
  const phrase: Point[] = fig.points.map(([s, f]) => [s, f + (fixed ? fig.tuning[6 - s] - tuning[6 - s] : 0)]);
  const board = useRef<HTMLDivElement>(null);
  const [edges, edge] = useState([false, false]);
  useEffect(() => {
    const area = board.current!;
    const refresh = () =>
      edge([Math.abs(area.scrollLeft) > 1, Math.abs(area.scrollLeft) + area.clientWidth < area.scrollWidth - 1]);
    const observer = new ResizeObserver(refresh);
    observer.observe(area);
    area.scrollLeft=0;
    area.addEventListener('scroll', refresh);
    refresh();
    return () => {
      observer.disconnect();
      area.removeEventListener('scroll', refresh);
    };
  }, [left]);
  const plucker = useRef<ReturnType<typeof createPluck> | null>(null);
  useEffect(() => () => plucker.current?.release(), []);
  useEffect(() => {
    if (player.cursor.key) plucker.current?.silence();
  }, [player.cursor.key]);
  function select(s: number, f: number) {
    const n = pitch(s, f, tuning),
      name = note(n);
    choose([s, f]);
    move([s, f]);
    player.stop();
    const voice = (plucker.current ??= createPluck());
    void voice.play({ label: name, midi: n, colour: 'plain' }, () => {}).catch(() => {});
    if (!refTone) {
      result(true);
      say('Струна ' + s + ', лад ' + f + ' — ' + name + '.');
      return;
    }
    const difference = n - compare;
    result(!difference && s !== refTone[0]);
    if (!difference && s === refTone[0]) say('Это исходная точка. Найдите ту же высоту на другой струне.');
    else if (!difference) {
      const k = s + '/' + f;
      mark((prev) => (prev.includes(k) ? prev : [...prev, k]));
      say('Верно! Струна ' + s + ', лад ' + f + ' тоже даёт ' + name + '. Это унисон.');
    } else if (Math.abs(difference) === 12)
      say(
        'Это ' +
          name +
          '. Имя совпало, но нота на октаву ' +
          (difference < 0 ? 'ниже' : 'выше') +
          '. Ищите ' +
          note(compare) +
          '.',
      );
    else
      say(
        'Звучит ' +
          name +
          '. Попробуйте взять звук ' +
          (difference < 0 ? 'выше' : 'ниже') +
          '. Цель — ' +
          note(compare) +
          '.',
      );
  }
  function keys(event: KeyboardEvent, s: number, f: number) {
    const [ds, df] = (
      {
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0],
        ArrowRight: [0, left?-1:1],
        ArrowLeft: [0, left?1:-1],
        Home: [0, -f],
        End: [0, fig.max - f],
      } as Record<string, [number, number]>
    )[event.key] ?? [0, 0];
    if (!ds && !df) return;
    event.preventDefault();
    const a = Math.min(6, Math.max(1, s + ds)),
      b = Math.min(fig.max, Math.max(0, f + df));
    move([a, b]);
    board.current?.querySelector<HTMLButtonElement>('[data-point="' + a + '-' + b + '"]')?.focus();
  }
  const active = player.cursor.key === 'lab1' ? phrase[player.cursor.event] : undefined;
  return (
    <div className="ac-neck">
      {refTone ? (
        <>
          <h4>Найдите другой {note(compare)}</h4>
          <p>
            Струна {refTone[0]}, лад {refTone[1]} — точка отсчёта. Выберите это же звучание на другой струне от
            0 до {fig.max} лада.
          </p>
        </>
      ) : (
        <h4>{fig.name}</h4>
      )}
      {retune && (
        <div className="tune">
          <label>
            Строй{' '}
            <select
              value={tune}
              onChange={(e) => {
                change(Number(e.target.value));
                choose(null);
                say('');
                player.stop();
              }}
            >
              {names.map((name, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={fixed}
              onChange={(e) => {
                preserve(e.target.checked);
                choose(null);
                say('');
                player.stop();
              }}
            />
            Сохранять высоту
          </label>
          <p>{phrase.map(([s, f]) => s + ' / ' + f + ' = ' + note(pitch(s, f, tuning))).join(' · ')}</p>
        </div>
      )}
      {edges.some(Boolean) && (
        <div className="neck-jump">
          <button disabled={!edges[0]} onClick={() => board.current?.scrollTo({ left: 0 })}>
            {left?'К порожку →':'← К порожку'}
          </button>
          <button
            disabled={!edges[1]}
            onClick={() => board.current?.scrollTo({ left: (left?-1:1)*board.current.scrollWidth })}
          >
            {left?'← ':''}К ладу {fig.max}{left?'':' →'}
          </button>
        </div>
      )}
      <div
        className="neck-viewport"
        ref={board}
        tabIndex={0}
        role="region"
        aria-label="Гриф. Стрелки меняют струну и лад"
      >
        <div
          className="neck-grid"
          style={{ gridTemplateColumns: '44px repeat(' + (fig.max + 1) + ',minmax(39px,1fr))' }}
        >
          <small>Лад</small>
          {Array.from({ length: fig.max + 1 }, (_, i) => (
            <b key={i}>{i}</b>
          ))}
          {[1, 2, 3, 4, 5, 6].map((s) => (
            <div className="neck-line" key={s}>
              <b>{s}</b>
              {Array.from({ length: fig.max + 1 }, (_, f) => {
                const initial = refTone && s === refTone[0] && f === refTone[1];
                const selected = choice && s === choice[0] && f === choice[1];
                const seen = found.includes(s + '/' + f);
                const shown = hint && [...phrase, ...possible].some(([a, b]) => a === s && b === f);
                const playing = active && s === active[0] && f === active[1];
                const marked = initial || seen || selected || shown || playing;
                return (
                  <button
                    type="button"
                    key={f}
                    data-point={s + '-' + f}
                    aria-label={
                      (marked ? note(pitch(s, f, tuning)) + '. ' : '') +
                      'Струна ' +
                      s +
                      ', лад ' +
                      f +
                      (initial ? ', исходная нота' : '')
                    }
                    tabIndex={s === keyboard[0] && f === keyboard[1] ? 0 : -1}
                    className={
                      playing
                        ? 'playing'
                        : initial
                          ? 'initial'
                          : seen || (selected && right)
                            ? 'hit'
                            : selected
                              ? 'miss'
                              : shown
                                ? 'shown'
                                : ''
                    }
                    onKeyDown={(e) => keys(e, s, f)}
                    onFocus={() => move([s, f])}
                    onClick={() => select(s, f)}
                  >
                    <span>{marked ? note(pitch(s, f, tuning)) : ''}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="neck-actions">
        <button className="ac-text" onClick={() => toggle(!hint)}>
          {hint ? 'Спрятать подсказки' : 'Показать подсказки'}
        </button>
        {refTone && (
          <span>
            Найдено {found.length} из {possible.length}
          </span>
        )}
        {choice && (
          <button
            className="ac-text"
            onClick={() => {
              choose(null);
              mark([]);
              say('');
              toggle(false);
            }}
          >
            Сбросить
          </button>
        )}
      </div>
      <p role="status" className={reply ? 'grid-reply ' + (right ? 'good' : 'retry') : ''}>
        {reply}
      </p>
      <small>
        Первая струна сверху. На узком экране сдвигайте гриф вбок. Проверяется выбранная точка, звучание своей
        гитары оцените на слух.
      </small>
      {(!retune || fixed || !tune) && <Recordings tracks={lab.audio} player={player} prefix="lab" />}
    </div>
  );
}
