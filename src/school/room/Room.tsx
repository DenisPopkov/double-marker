import { useState, useEffect, useRef, type CSSProperties } from 'react';
import {
  add,
  change,
  preamp,
  chain,
  ampTypes,
  cabinets,
  mics,
  maxPedals,
  effectList,
  effects,
  type Effect,
  type Rig,
  type Side,
} from '../../music/rig';
import {
  deviceName,
  orderOf,
  patch,
  relocate,
  dials,
  turn,
  togglePedal,
  type Action,
  type RoomView,
} from '../../music/room';
import type { Setup, mountRoom } from './scene';
import { LiveInput } from './LiveInput';
import './room.css';

type Params = ReturnType<typeof dials>[number];
type Props = {
  rig: Rig;
  side: Side;
  ir?: AudioBuffer;
  label: string;
  edit: (r: Rig) => void;
  block: (v: boolean, source?: 'input' | 'wiring') => void;
};
const views: Record<RoomView, string> = { room: 'Комната', board: 'Педали', amp: 'Комбик' };

function Hardware({ state, onAction }: { state: Setup; onAction: (action: Action, value?: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const controls = useRef<ReturnType<typeof mountRoom> | null>(null);
  const [status, set] = useState<'loading' | 'ready' | 'fallback'>('loading');
  const ref = useRef({ state, onAction });
  ref.current = { state, onAction };
  useEffect(() => {
    const node = canvas.current!;
    let active = true;
    const fallback = () => {
      if (active) {
        set('fallback');
        controls.current?.dispose();
        controls.current = null;
      }
    };
    node.addEventListener('webglcontextlost', fallback);
    import('./scene')
      .then(({ mountRoom }) => {
        if (!active) return;
        if (
          !node.getContext('webgl2', {
            antialias: true,
            preserveDrawingBuffer: true,
            powerPreference: 'low-power',
          })
        ) {
          fallback();
          return;
        }
        const scene = mountRoom(node, (a, v) => ref.current.onAction(a, v));
        controls.current = scene;
        scene.render(ref.current.state);
        set('ready');
      })
      .catch(fallback);
    return () => {
      active = false;
      node.removeEventListener('webglcontextlost', fallback);
      controls.current?.dispose();
      controls.current = null;
    };
  }, []);
  useEffect(() => {
    controls.current?.render(state);
  }, [state.rig, state.selected, state.view, state.angle, state.patch]);
  return (
    <div className="rm-viewport" data-renderer={status}>
      <canvas ref={canvas} aria-hidden="true" hidden={status === 'fallback'} />
      {status !== 'ready' && (
        <div className="rm-fallback">
          <img src="/assets/boss-1536.avif" alt="Комбик и педали на репетиции" />
          <p role="status">
            {status === 'loading'
              ? 'Загружаем студию…'
              : '3D недоступно. Все переключатели и регуляторы есть на панели.'}
          </p>
        </div>
      )}
    </div>
  );
}
const units = (value: number) => value.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
function Dial({ p, set, locked }: { p: Params; set: (n: number) => void; locked: boolean }) {
  const start = useRef<{ x: number; y: number; v: number; id: number } | null>(null);
  const { value, min, max, step, name, unit, description } = p;
  const text = units(value) + (unit === ':1' ? unit : ' ' + unit);
  return (
    <label className="rm-turn">
      <span title={name}>
        {name === 'Предзадержка' ? 'Пред\u00adзадержка' : name === 'Добротность' ? 'Q' : name}
      </span>
      <span
        className="rm-dial"
        aria-hidden="true"
        style={{ '--rotation': ((value - min) / (max - min)) * 270 - 135 + 'deg' } as CSSProperties}
        onPointerDown={(e) => {
          if (locked || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = { x: e.clientX, y: e.clientY, v: value, id: e.pointerId };
        }}
        onLostPointerCapture={() => {
          start.current = null;
        }}
        onPointerMove={(e) => {
          const point = start.current;
          if (point && point.id === e.pointerId && !locked)
            set(
              point.v +
                ((e.clientX - point.x + (point.y - e.clientY)) * (max - min)) / (e.shiftKey ? 875 : 146),
            );
        }}
      >
        <i />
      </span>
      <input
        type="range"
        title={description}
        aria-label={description}
        aria-valuetext={text}
        step={step}
        value={value}
        min={min}
        max={max}
        disabled={locked}
        onChange={(e) => set(+e.currentTarget.value)}
      />
      <b>{text.trim()}</b>
    </label>
  );
}
export function Room({ rig, edit, side, label, block, ir }: Props) {
  const [view, focus] = useState<RoomView>('room');
  const [angle, rotate] = useState(0);
  const [selected, select] = useState(rig.pedals.length ? 0 : rig.split);
  const [type, choose] = useState<Effect>('chorus');
  const [target, place] = useState<'input' | 'loop'>('input');
  const [draft, rewire] = useState<{ source: Rig; slots: number[] }>();
  const [microphone, live] = useState(false);
  const [message, say] = useState('');
  const drag = useRef<number | null>(null);
  const board = chain(rig);
  const segment = Math.min(selected, board.length - 1);
  const device = board[segment];
  const slot = orderOf(rig);
  const wiring = draft?.source === rig ? draft.slots : undefined;
  const cfg: Setup = { rig, view, angle, selected: segment, patch: wiring };
  const style = (i: number) => {
    const item = board[i];
    return { '--finish': item === preamp ? '#e6c587' : effects[item.type].color } as CSSProperties;
  };
  const ready = wiring?.length === slot.length;
  useEffect(() => {
    if (draft && draft.source !== rig) {
      rewire(undefined);
      block(false);
      say('Канал изменился. Открыта его сохранённая цепь.');
    }
  }, [draft, rig]);
  useEffect(() => {
    select(0);
    say('');
  }, [side]);
  function attach(i: number) {
    if (!wiring || wiring.includes(i)) return;
    select(i);
    rewire({ source: rig, slots: [...wiring, i] });
  }
  function connect() {
    if (!ready || !wiring) return;
    edit(patch(rig, wiring));
    select(0);
    rewire(undefined);
    block(false);
    say('Цепь собрана. Сравните её с другим каналом или включите живой вход.');
  }
  function onAction(action: Action, fraction?: number) {
    const i = action.slot;
    if (wiring) {
      attach(i);
      return;
    }
    select(i);
    if (action.kind === 'switch') edit(togglePedal(rig, i));
    if (action.kind === 'dial' && fraction != null) {
      const k = dials(rig, i)[action.index];
      if (k) edit(turn(rig, i, action.index, k.min + fraction * (k.max - k.min)));
    }
  }
  function shift(from: number, to: number) {
    if (wiring) return;
    const next = relocate(rig, from, to);
    if (next !== rig) {
      edit(next);
      select(to);
      say(deviceName(next, to) + ' теперь на месте ' + (to + 1) + ' из ' + board.length + '.');
    }
  }
  const name = deviceName(rig, segment);
  const amplifier = device === preamp;
  const ports = wiring || slot;
  const patchName = (i: number) => deviceName(rig, i) + ' ' + (i + 1);
  return (
    <section className="rm" data-own-controls="" id="room" aria-labelledby="room-heading">
      <header className="rm-top">
        <div>
          <span className="rm-supra">
            Канал {side} · {label}
          </span>
          <h2 id="room-heading">Виртуальная студия</h2>
        </div>
        <div className="rm-actions">
          <a
            href="#room-bank"
            onClick={() => {
              const save = document.querySelector<HTMLDetailsElement>('.rig-bank details');
              if (save) {
                save.open = true;
                save
                  .querySelector<HTMLInputElement>('input:not([type="file"])')
                  ?.focus({ preventScroll: true });
              }
            }}
          >
            Сохранить звук ↓
          </a>
          <button
            type="button"
            className="rm-main"
            disabled={microphone}
            aria-pressed={!!wiring}
            onClick={() => {
              if (!wiring) {
                rewire({ source: rig, slots: [] });
                block(true, 'wiring');
                say('');
                focus('room');
              } else {
                rewire(undefined);
                block(false);
                say('Вернули прежние соединения.');
              }
            }}
          >
            {wiring ? 'Отменить сборку' : 'Соединить кабелями'}
          </button>
        </div>
      </header>
      <div className="rm-workspace">
        <div className="rm-scene">
          <Hardware state={cfg} onAction={onAction} />
          <div className="rm-view">
            <div role="group" aria-label="Ракурс студии">
              {(Object.keys(views) as RoomView[]).map((k) => (
                <button
                  type="button"
                  key={k}
                  aria-pressed={k === view}
                  onClick={() => {
                    rotate(0);
                    focus(k);
                    if (k === 'amp') select(rig.split);
                    if (k === 'board' && device === preamp && rig.pedals.length > 0)
                      select(rig.split === 0 ? 1 : 0);
                  }}
                >
                  {views[k]}
                </button>
              ))}
            </div>
            <label>
              Поворот
              <input
                type="range"
                aria-label="Повернуть студию"
                min="-30"
                max="30"
                value={angle}
                onChange={(e) => rotate(+e.currentTarget.value)}
              />
            </label>
          </div>
        </div>
        <div className="rm-face" style={style(segment)}>
          {wiring ? (
            <div className="rm-splice">
              <span className="rm-supra">
                Кабели · {wiring.length} из {slot.length}
              </span>
              <h3>
                {ready ? 'Последний штекер' : wiring.length === 0 ? 'Начните с гитары' : 'Куда пойдёт сигнал?'}
              </h3>
              <p>
                {!wiring.length
                  ? 'Нажмите на первый прибор в комнате или выберите его вход ниже. Оранжевый кабель идёт от гитары.'
                  : ready
                    ? wiring.at(-1) === rig.split
                      ? 'Петля эффектов свободна. Внутреннее соединение ведёт к усилителю мощности.'
                      : 'Нажмите Return, чтобы вернуть сигнал из петли к усилителю мощности.'
                    : 'Сейчас в руках кабель от ' +
                      (wiring.at(-1) === rig.split
                        ? 'Send усилителя. Бирюзовые кабели обозначают петлю эффектов.'
                        : 'выхода «' + deviceName(rig, wiring.at(-1)!) + '». Выберите следующий вход.')}
              </p>
              <div className="rm-ports">
                {slot
                  .filter((i) => !wiring.includes(i))
                  .map((i) => (
                    <button type="button" key={i} data-cable={i} onClick={() => attach(i)} style={style(i)}>
                      <i />
                      Вход · {patchName(i)}
                    </button>
                  ))}
                {ready && (
                  <button type="button" className="rm-main" data-patch-end="" onClick={connect}>
                    {wiring.at(-1) === rig.split ? 'Замкнуть внутри комбика' : 'Подключить Return'}
                  </button>
                )}
              </div>
              <button
                type="button"
                disabled={!wiring.length}
                onClick={() => rewire({ source: rig, slots: wiring.slice(0, -1) })}
              >
                ← Снять последний кабель
              </button>
              <p className="rm-note">
                Звук приостановлен до завершения сборки. На настоящем оборудовании сначала убавьте громкость.
                Выход для динамика здесь не используется.
              </p>
            </div>
          ) : (
            <>
              <div className="rm-face-title">
                <div>
                  <span className="rm-supra">
                    {amplifier ? 'Комбик' : segment < rig.split ? 'Перед входом' : 'Петля эффектов'}
                  </span>
                  <h3>{amplifier ? 'Усилитель' : name}</h3>
                </div>
                {!amplifier && (
                  <button
                    type="button"
                    className="rm-switch"
                    aria-label={(device.on ? 'Вкл.' : 'Обход') + ' · ' + name}
                    aria-pressed={device.on}
                    onClick={() => edit(togglePedal(rig, segment))}
                  >
                    <i />
                    {device.on ? 'Вкл.' : 'Обход'}
                  </button>
                )}
              </div>
              {amplifier && (
                <label className="rm-mode">
                  Режим
                  <select
                    value={rig.amp.type}
                    onChange={(e) =>
                      edit({ ...rig, amp: { ...rig.amp, type: e.currentTarget.value as Rig['amp']['type'] } })
                    }
                  >
                    {Object.entries(ampTypes).map(([k, v]) => (
                      <option value={k} key={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="rm-controls">
                {dials(rig, segment).map((p, i) => (
                  <Dial key={name + i} p={p} locked={false} set={(v) => edit(turn(rig, segment, i, v))} />
                ))}
              </div>
              {amplifier ? (
                <div className="rm-control-grid">
                  <label>
                    Кабинет
                    <select
                      value={rig.cabinet}
                      onChange={(e) => edit({ ...rig, cabinet: e.currentTarget.value as Rig['cabinet'] })}
                    >
                      {Object.entries(cabinets).map(([k, v]) => (
                        <option value={k} key={k} disabled={k === 'ir' && !ir}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Микрофон
                    <select
                      value={rig.mic}
                      disabled={['off', 'ir'].includes(rig.cabinet)}
                      onChange={(e) => edit({ ...rig, mic: e.currentTarget.value as Rig['mic'] })}
                    >
                      {Object.entries(mics).map(([k, v]) => (
                        <option value={k} key={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              ) : (
                <p>{effects[device.type].listen}</p>
              )}
              <div className="rm-arrows">
                <button type="button" disabled={segment === 0} onClick={() => shift(segment, segment - 1)}>
                  ← Сдвинуть
                </button>
                <button
                  type="button"
                  disabled={segment === board.length - 1}
                  onClick={() => shift(segment, segment + 1)}
                >
                  Сдвинуть →
                </button>
                {!amplifier && (
                  <button
                    type="button"
                    onClick={() => {
                      edit(change(rig, segment, null));
                      select(Math.max(0, segment - 1));
                      say('Убрали ' + name + '.');
                    }}
                  >
                    Убрать
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      <div className="rm-route" role="group" aria-label="Путь сигнала">
        <span>Гитара</span>
        {ports.map((i) => {
          const item = board[i];
          return (
            <button
              type="button"
              data-stage={i}
              style={style(i)}
              key={i}
              disabled={!!wiring}
              draggable={!wiring}
              onDragStart={(e) => {
                drag.current = i;
                e.dataTransfer.setData('text/plain', String(i));
              }}
              onDragEnd={() => (drag.current = null)}
              onDragOver={(e) => {
                if (drag.current !== null) e.preventDefault();
              }}
              onDrop={(e) => {
                if (drag.current !== null) {
                  e.preventDefault();
                  shift(drag.current, i);
                  drag.current = null;
                }
              }}
              aria-pressed={!wiring && segment === i}
              onClick={() => select(i)}
            >
              {item === preamp ? 'Преамп' : effects[item.type].name}
              {item !== preamp && !item.on ? ' · обход' : ''}
            </button>
          );
        })}
        <span>{wiring ? '…' : rig.cabinet === 'off' ? 'Выход' : 'Динамик'}</span>
      </div>
      <p className="rm-note" role="status">
        {wiring
          ? 'Задействуйте каждый прибор по одному разу.'
          : message ||
            'Нажмите на комбик или педаль в комнате. Крутите регулятор движением вверх и вниз. Для точной настройки используйте стрелки на клавиатуре. Устройства в цепи можно перетаскивать.'}
      </p>
      {!wiring && (
        <div className="rm-add">
          <label>
            Эффект
            <select
              aria-label="Педаль для комнаты"
              value={type}
              onChange={(e) => choose(e.currentTarget.value as Effect)}
            >
              {effectList.map((k) => (
                <option key={k} value={k}>
                  {effects[k].name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Подключение
            <select value={target} onChange={(e) => place(e.currentTarget.value as typeof target)}>
              <option value="input">Перед входом</option>
              <option value="loop">В петле эффектов</option>
            </select>
          </label>
          <button
            type="button"
            disabled={rig.pedals.length >= maxPedals}
            onClick={() => {
              select(target === 'input' ? rig.split : board.length);
              edit(add(rig, type, target));
              say('В цепи появилась педаль «' + effects[type].name + '».');
            }}
          >
            {rig.pedals.length >= maxPedals ? 'Все места заняты' : 'Добавить педаль +'}
          </button>
        </div>
      )}
      <LiveInput
        rig={rig}
        ir={ir}
        blocked={!!wiring}
        side={side}
        onUse={(v) => {
          live(v);
          block(v || !!wiring, wiring ? 'wiring' : 'input');
        }}
      />
    </section>
  );
}
