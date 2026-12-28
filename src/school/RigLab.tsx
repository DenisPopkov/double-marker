import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  add,
  ampKeys,
  ampKnobs,
  ampTypes,
  bypassRig,
  cabinets,
  chain,
  change,
  effectList,
  effects,
  factory,
  groups,
  guitars,
  maxPedals,
  mics,
  move,
  phrases,
  pickups,
  preamp,
  question,
  type Effect,
  type Guitar,
  type Pedal,
  type Phrase,
  type Preset,
  type Question,
  type Rig,
  type Side,
} from '../music/rig';
import { sides, type AudioFile, type Channel, type RigPlan } from '../music/rig-player';
import { compare, toDb } from '../music/rig-signal';
import { useRig, type Player } from './rig-control';
import { useBank } from './rig-bank';
import './school.css';
import './rig.css';
import { Room } from './room/Room';

const modes = { lab: 'Собрать звук', blind: 'Сравнить вслепую', quiz: 'Угадай эффект' };
type Mode = keyof typeof modes;
const other = (side: Side) => (side === 'A' ? 'B' : 'A');
const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([k, title]) => (
    <option value={k} key={k}>
      {title}
    </option>
  ));
const num = (n: number) => n.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
const seconds = (n: number) => num(Math.max(0, n)) + ' с';
const markDb = (n: number) => (n <= 0 ? '−∞' : (n > 1 ? '+' : '') + num(toDb(n)) + ' дБ');
const variable = (k: string, v: string) => ({ ['--rig-' + k]: v }) as CSSProperties;
const instruction =
  'Перемещайте ползунки влево и вправо. Для точной настройки используйте клавиши со стрелками.';
type SetRig = (r: Rig, label?: string) => void;

function Dial({
  title,
  label,
  unit = '',
  min = 0,
  max = 10,
  step = 0.1,
  value,
  update,
  disabled = false,
}: {
  title: string;
  label: string;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  value: number;
  update: (n: number) => void;
  disabled?: boolean;
}) {
  const angle = ((value - min) / (max - min)) * 270;
  const text = num(value) + (unit === ':1' ? unit : unit ? ' ' + unit : '');
  return (
    <label className="rig-dial" title={label} style={variable('angle', angle + 'deg')}>
      <strong>{title}</strong>
      <span className="rig-knob" aria-hidden="true">
        <i />
      </span>
      <input
        type="range"
        aria-label={title + ' · ' + label}
        aria-valuetext={text}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={value}
        onChange={(e) => update(Number(e.currentTarget.value))}
      />
      <span>{text}</span>
    </label>
  );
}
function Transport({
  mode,
  player: p,
  blocked,
  side,
  pick,
  flipped,
}: {
  mode: Mode;
  player: Player;
  blocked: string;
  side: Side;
  pick: (side: Side) => void;
  flipped: boolean;
}) {
  const blind = mode === 'blind',
    quiz = mode === 'quiz',
    duration = p.pair?.duration ?? 0;
  const capture = p.pair?.[side];
  const relative = p.pair ? compare(p.pair.A.level, p.pair.B.level, p.match) : undefined;
  const active = blind && flipped ? other(side) : side;
  const options = blind ? ['X', 'Y'] : quiz ? ['Вход', 'Эффект'] : ['A', 'B'];
  const played = duration ? Math.min(100, (100 * p.time) / duration) : 0;
  const bars = blind || quiz ? undefined : capture?.peaks;
  return (
    <section className="rig-transport" aria-label="Прослушивание">
      <div className="wrap">
        <div className="rig-deck">
          <button
            type="button"
            className="rig-play"
            disabled={!!blocked}
            onClick={p.toggle}
            aria-label={p.playing ? 'Пауза' : p.busy ? 'Отменить обработку' : 'Слушать'}
            title={p.playing ? 'Пауза' : 'Слушать'}
          >
            {p.playing || p.busy ? (
              <svg viewBox="0 0 24 24" width="22" aria-hidden="true" fill="currentColor">
                <path d="M5 3h5v18H5zM14 3h5v18h-5z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="24" aria-hidden="true" fill="currentColor">
                <path d="M6 3v18l15-9z" />
              </svg>
            )}
          </button>
          <button
            type="button"
            className="rig-rewind"
            onClick={p.restart}
            title="Сначала"
            aria-label="Сначала"
            disabled={p.busy || !!blocked}
          >
            <svg viewBox="0 0 24 24" width="19" fill="currentColor" aria-hidden="true">
              <path d="M3 4h2.5v16H3zM20 4L7 12l13 8z" />
            </svg>
          </button>
          <div className="rig-ab" role="group" aria-label="Выберите, что слушать">
            {sides.map((s, i) => (
              <button
                type="button"
                key={s}
                aria-pressed={active === s}
                onClick={() => pick(blind && flipped ? other(s) : s)}
              >
                {options[i]}
              </button>
            ))}
          </div>
          <div className="rig-track" style={variable('played', played + '%')}>
            <div className="rig-wave" aria-hidden="true">
              {bars && (
                <svg viewBox={'0 0 ' + bars.length + ' 100'} preserveAspectRatio="none">
                  <path
                    d={bars.map((v, i) => 'M' + i + ' ' + (50 - v * 50) + 'v' + v * 100).join(' ')}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth=".74"
                  />
                </svg>
              )}
              <i />
            </div>
            <input
              type="range"
              min="0"
              step=".01"
              max={duration || 1}
              value={duration ? Math.min(duration, p.time) : 0}
              aria-label="Место воспроизведения"
              aria-valuetext={seconds(p.time)}
              disabled={!duration}
              onChange={(e) => p.seek(Number(e.currentTarget.value))}
            />
          </div>
          <span className="rig-time">
            {p.busy ? 'Обработка…' : duration ? num(p.time) + ' / ' + seconds(duration) : 'Готово'}
          </span>
          <button
            type="button"
            className="rig-loop"
            disabled={!!blocked}
            aria-label="Повторять по кругу"
            title="Повторять по кругу"
            aria-pressed={p.loop}
            onClick={() => p.repeat(!p.loop)}
          >
            <svg
              viewBox="0 0 24 24"
              width="23"
              stroke="currentColor"
              fill="none"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 10V9a4 4 0 0 1 4-4h12l-3-3m3 3-3 3m5 6v1a4 4 0 0 1-4 4H5l3 3m-3-3 3-3" />
            </svg>
          </button>
          <label className="rig-volume">
            Громкость{' '}
            <input
              type="range"
              min={0}
              max={100}
              value={p.volume}
              disabled={!!blocked}
              aria-valuetext={p.volume + ' %'}
              onChange={(e) => p.level(Number(e.currentTarget.value))}
            />
          </label>
        </div>
        {blocked && (
          <div className="rig-level" role="status">
            <span>
              {blocked === 'input'
                ? 'Живой вход · управление уровнем в разделе «Гитара вживую»'
                : 'Идёт сборка кабелей. Завершите соединение или нажмите «Отменить сборку».'}
            </span>
          </div>
        )}
        {mode === 'lab' && !blocked && (
          <div className="rig-level">
            <label>
              <input type="checkbox" checked={p.match} onChange={(e) => p.equalize(e.currentTarget.checked)} />{' '}
              Выровнять громкость
            </label>
            <span>
              {relative && p.pair && p.match
                ? relative.equal
                  ? 'Поправка RMS · A ' + markDb(relative.A) + ' · B ' + markDb(relative.B)
                  : 'В одном канале тишина. Проверьте Gain и Master.'
                : p.match
                  ? 'Сравнение по среднему уровню RMS'
                  : 'Общий запас до пика · слышно разницу уровней'}
            </span>
          </div>
        )}
        {p.error && (
          <p className="rig-error" role="alert">
            {p.error}
          </p>
        )}
      </div>
    </section>
  );
}
function Source({
  phrase,
  select,
  channels,
  guitar,
  track,
  load,
  clear,
  busy,
}: {
  phrase: Phrase;
  select: (p: Phrase) => void;
  channels: Record<Side, Channel>;
  guitar: (s: Side, g: Guitar) => void;
  track?: AudioFile;
  load: (file: File) => void;
  clear: () => void;
  busy: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <section className="rig-input wrap" aria-label="Источник">
      <div className="rig-fields">
        {track ? (
          <div className="rig-file">
            <b>Свой фрагмент для A и B</b>
            <span>
              {track.name} · {seconds(track.audio.duration)}
            </span>
          </div>
        ) : (
          <>
            <label>
              Фраза для A и B
              <select value={phrase} onChange={(e) => select(Number(e.currentTarget.value) as Phrase)}>
                {options(phrases)}
              </select>
            </label>
            {sides.map((s) => (
              <label key={s}>
                Гитара {s}
                <select value={channels[s].guitar} onChange={(e) => guitar(s, e.currentTarget.value as Guitar)}>
                  {options(guitars)}
                </select>
              </label>
            ))}
          </>
        )}
        <div className="rig-upload">
          <button type="button" className="btn line" onClick={() => input.current?.click()} disabled={busy}>
            {track ? 'Заменить файл' : 'Свой WAV / MP3'}
          </button>
          <input
            type="file"
            hidden
            ref={input}
            accept=".wav,.mp3,audio/wav,audio/mpeg"
            aria-label="Свой гитарный фрагмент"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) load(f);
            }}
          />
          {track && (
            <button type="button" className="rig-link" onClick={clear} disabled={busy}>
              Вернуться к примерам
            </button>
          )}
        </div>
      </div>
      <details>
        <summary>Откуда звук и как сравнить гитары</summary>
        <p>
          В каждой фразе совпадают ноты и моменты атак. Примеры собраны из отдельных записанных щипков FreePats.
          DI — сигнал с бриджевого звукоснимателя через инструментальный вход. Clean — другой набор с усилителем
          и эффектами. У классической гитары нейлоновые струны и микрофонная запись.
        </p>
        <p>
          Чтобы сравнить источники, выберите разные гитары и скопируйте настройки A в B. Различия включают
          способ записи и исполнение отдельных нот. Чтобы сравнить только обработку, оставьте на обеих сторонах
          один и тот же DI.
        </p>
        <p>
          Свой WAV или MP3 до 20 секунд и 8 МБ используется для обоих каналов. Стерео сводится в моно. Файлы
          остаются в памяти этой вкладки и на сервер не отправляются.
        </p>
      </details>
    </section>
  );
}
function Amp({ rig, set }: { rig: Rig; set: SetRig }) {
  const off = rig.amp.type === 'off';
  return (
    <section className="rig-amp" aria-label="Усилитель">
      <header>
        <h3>Усилитель</h3>
        <select
          aria-label="Тип усилителя"
          value={rig.amp.type}
          onChange={(e) =>
            set({ ...rig, amp: { ...rig.amp, type: e.currentTarget.value as Rig['amp']['type'] } })
          }
        >
          {options(ampTypes)}
        </select>
        <span className="rig-power" data-on={!off}>
          {off ? 'BYPASS' : 'POWER'}
        </span>
      </header>
      <div className="rig-amp-controls">
        {ampKeys.map((k) => (
          <Dial
            key={k}
            title={ampKnobs[k][0]}
            label={ampKnobs[k][1]}
            value={rig.amp[k]}
            disabled={off}
            update={(value) => set({ ...rig, amp: { ...rig.amp, [k]: value } })}
          />
        ))}
      </div>
      <p>
        {off
          ? 'Предусилитель и выходной каскад отключены. Педали и кабинет работают отдельно.'
          : 'Gain меняет насыщение. Для проверки Master выключите выравнивание громкости. ' + instruction}
      </p>
      <div className="rig-grille" aria-hidden="true">
        <strong>•• ДВОЙНАЯ МЕТКА</strong>
      </div>
    </section>
  );
}
function Cabinet({
  rig,
  set,
  ir,
  load,
  clear,
  busy,
}: {
  rig: Rig;
  set: SetRig;
  ir?: AudioFile;
  load: (f: File) => void;
  clear: () => void;
  busy: boolean;
}) {
  const mic = rig.cabinet !== 'ir' && rig.cabinet !== 'off';
  const input = useRef<HTMLInputElement>(null);
  return (
    <section className="rig-cabinet">
      <h3>Кабинет и микрофон</h3>
      <div className="rig-fields">
        <label>
          Кабинет
          <select
            value={rig.cabinet}
            onChange={(e) => set({ ...rig, cabinet: e.currentTarget.value as Rig['cabinet'] })}
          >
            {options(cabinets)}
          </select>
        </label>
        <label>
          Микрофон
          <select
            disabled={!mic}
            value={rig.mic}
            onChange={(e) => set({ ...rig, mic: e.currentTarget.value as Rig['mic'] })}
          >
            {options(mics)}
          </select>
        </label>
        <div className="rig-upload">
          <input
            type="file"
            accept=".wav,audio/wav"
            hidden
            ref={input}
            aria-label="Импульс кабинета WAV"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) load(f);
            }}
          />
          <button className="btn ink" type="button" onClick={() => input.current?.click()} disabled={busy}>
            {ir ? 'Заменить IR' : 'Загрузить IR'}
          </button>
          {ir && (
            <button type="button" className="rig-link" onClick={clear} disabled={busy}>
              Убрать импульс
            </button>
          )}
        </div>
      </div>
      {ir && (
        <p className="rig-ir">
          Свой отклик · {ir.name} · {Math.round(ir.audio.duration * 1000)} мс
        </p>
      )}
      {rig.cabinet === 'ir' && !ir && (
        <p className="rig-error">Нужен файл импульса. Подключите WAV или переключите кабинет.</p>
      )}
      <p className="dm-caption">
        {mic
          ? 'Центр сохраняет больше верха. У края он смягчается, на расстоянии добавляются первые отражения.'
          : rig.cabinet === 'off'
            ? 'Динамик и микрофон исключены. Этот режим удобен для записи с уже готовым тембром.'
            : 'Свой IR заменяет модель кабинета и микрофона целиком.'}{' '}
        Для импульса нужен WAV до 1 секунды и 2 МБ. Он доступен обоим каналам в этой вкладке.
      </p>
    </section>
  );
}

function PedalFace({
  unit,
  index,
  active,
  select,
  toggle,
}: {
  unit: Pedal;
  index: number;
  active: boolean;
  select: () => void;
  toggle: () => void;
}) {
  const def = effects[unit.type];
  const name = index + 1 + ' · ' + def.name;
  return (
    <div className="rig-stomp" data-selected={active} data-on={unit.on} style={variable('pedal', def.color)}>
      <button
        type="button"
        className="rig-face"
        aria-label={'Настроить ' + name}
        aria-pressed={active}
        onClick={select}
      >
        <span className="rig-pot-row" aria-hidden="true">
          {def.knobs.map((knob, i) => (
            <i
              key={i}
              style={variable('angle', (270 * (unit.values[i] - knob.min)) / (knob.max - knob.min) + 'deg')}
            />
          ))}
        </span>
        <b>{def.code}</b>
        <span>{def.name}</span>
      </button>
      <button
        type="button"
        className="rig-switch"
        aria-pressed={unit.on}
        aria-label={'Эффект ' + name}
        onClick={toggle}
      >
        {unit.on ? 'Вкл' : 'Обход'}
      </button>
    </div>
  );
}
function Board({ rig, set }: { rig: Rig; set: SetRig }) {
  const [selected, select] = useState(0),
    [effect, choose] = useState<Effect>('drive'),
    [slot, place] = useState<'input' | 'loop'>('input');
  const order = chain(rig),
    index = Math.min(selected, order.length - 1);
  const current = order[index];
  function append() {
    if (rig.pedals.length >= maxPedals) return;
    select(slot === 'input' ? rig.split : order.length);
    set(add(rig, effect, slot));
  }
  function shift(direction: 1 | -1) {
    const next = move(rig, index, direction);
    if (next !== rig) {
      set(next);
      select(index + direction);
    }
  }
  return (
    <section className="rig-board" aria-label="Цепочка эффектов">
      <header>
        <h3>Педалборд</h3>
        <span className="dm-tag">
          {rig.pedals.length} / {maxPedals} педалей
        </span>
      </header>
      <div className="rig-fields">
        <label>
          Педаль
          <select value={effect} onChange={(e) => choose(e.currentTarget.value as Effect)}>
            {Object.entries(groups).map(([key, label]) => (
              <optgroup key={key} label={label}>
                {effectList
                  .filter((k) => effects[k].group === key)
                  .map((k) => (
                    <option key={k} value={k}>
                      {effects[k].name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label>
          Куда добавить
          <select value={slot} onChange={(e) => place(e.currentTarget.value as 'input' | 'loop')}>
            <option value="input">Перед усилителем</option>
            <option value="loop">В конец петли FX</option>
          </select>
        </label>
        <button type="button" className="btn ink" onClick={append} disabled={rig.pedals.length >= maxPedals}>
          ＋ Добавить
        </button>
      </div>
      <div className="rig-flow">
        <p>Вход → педали → предусилитель → петля FX → усилитель мощности → кабинет</p>
        <ol aria-label="Сигнал по порядку">
          {order.map((item, i) => (
            <li key={i}>
              <span aria-hidden="true">
                {String(i + 1).padStart(2, '0')} {item === preamp ? '· AMP' : i < rig.split ? '· ВХОД' : '· FX'}
              </span>
              {item === preamp ? (
                <button type="button" className="rig-pre" aria-pressed={i === index} onClick={() => select(i)}>
                  <i aria-hidden="true">
                    <b />
                    <b />
                    <b />
                    <b />
                  </i>
                  <strong>AMP</strong>
                  <span>{ampTypes[rig.amp.type]}</span>
                </button>
              ) : (
                <PedalFace
                  unit={item}
                  index={i}
                  active={index === i}
                  select={() => select(i)}
                  toggle={() => {
                    select(i);
                    set(change(rig, i, { ...item, on: !item.on }));
                  }}
                />
              )}
            </li>
          ))}
        </ol>
        {order.length === 1 && (
          <p className="rig-empty">Добавьте первую педаль. Сверху выберите эффект и место подключения.</p>
        )}
      </div>
      <div className="rig-inspector">
        <div>
          <h4 aria-live="polite">
            {index + 1} · {current === preamp ? 'Предусилитель' : effects[current.type].name}
          </h4>
          <p>
            {current === preamp
              ? 'Переместите предусилитель через педаль, чтобы перенести эффект из входа в петлю или обратно. Регуляторы усилителя находятся ниже.'
              : effects[current.type].listen}
          </p>
          {order.length > 1 && (
            <div className="rig-line">
              <button type="button" disabled={index === 0} onClick={() => shift(-1)}>
                ← Раньше
              </button>
              <button type="button" disabled={index === order.length - 1} onClick={() => shift(1)}>
                Позже →
              </button>
              {current !== preamp && (
                <button
                  type="button"
                  onClick={() => {
                    set(change(rig, index, null));
                    select(Math.max(0, index - 1));
                  }}
                >
                  Убрать
                </button>
              )}
            </div>
          )}
        </div>
        {current !== preamp && (
          <div className="rig-params">
            <div className="rig-pedal-knobs">
              {effects[current.type].knobs.map(({ name, min, max, step, unit }, i) => (
                <Dial
                  key={name}
                  title={name}
                  min={min}
                  max={max}
                  step={step}
                  label={effects[current.type].name}
                  value={current.values[i]}
                  unit={unit}
                  update={(next) => {
                    const values: Pedal['values'] = [...current.values];
                    values[i] = next;
                    set(change(rig, index, { ...current, values }));
                  }}
                />
              ))}
            </div>
            <div className="rig-line">
              <button
                type="button"
                aria-pressed={current.on}
                onClick={() => set(change(rig, index, { ...current, on: !current.on }))}
              >
                {current.on ? 'Эффект включён' : 'Эффект в обходе'}
              </button>
              <button
                type="button"
                onClick={() =>
                  set(
                    change(rig, index, {
                      ...current,
                      values: effects[current.type].knobs.map((k) => k.initial) as Pedal['values'],
                    }),
                  )
                }
              >
                Сбросить ручки
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

type Bank = ReturnType<typeof useBank>;
function Presets({
  side,
  rig,
  set,
  bank,
  phrase,
  select,
}: {
  side: Side;
  rig: Rig;
  set: SetRig;
  bank: Bank;
  phrase: Phrase;
  select: (n: Phrase) => void;
}) {
  const [choice, choose] = useState(() => {
    const user = bank.items.findIndex((v) => v.rig === rig);
    return user >= 0
      ? 'my' + user
      : String(
          Math.max(
            0,
            factory.findIndex((v) => v.rig === rig),
          ),
        );
  });
  const [name, type] = useState('');
  const [removing, ask] = useState<Preset>();
  const input = useRef<HTMLInputElement>(null);
  const custom = choice.startsWith('my') ? bank.items[Number(choice.slice(2))] : undefined;
  const selected = custom ?? factory[Number(choice)] ?? factory[0];
  const template = !custom ? factory.find((f) => f === selected) : undefined;
  function load(item: Preset) {
    set(item.rig, item.name);
    type(item.name);
  }
  return (
    <section className="rig-bank" aria-label="Пресеты">
      <div className="rig-fields">
        <label>
          Банк звуков
          <select
            value={custom || !choice.startsWith('my') ? choice : '0'}
            onChange={(e) => {
              choose(e.currentTarget.value);
              ask(undefined);
              bank.clear();
            }}
          >
            <optgroup label="Готовые настройки">
              {factory.map((row, i) => (
                <option key={i} value={String(i)}>
                  {row.style} · {row.name}
                </option>
              ))}
            </optgroup>
            {bank.items.length > 0 && (
              <optgroup label="Мои пресеты">
                {bank.items.map((row, i) => (
                  <option key={i} value={'my' + i}>
                    {row.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
        <button
          type="button"
          className="btn ink"
          onClick={() => {
            bank.clear();
            load(selected);
          }}
        >
          Применить к {side}
        </button>
        <label>
          Профиль звукоснимателя
          <select
            value={rig.pickup}
            onChange={(e) => set({ ...rig, pickup: e.currentTarget.value as Rig['pickup'] })}
          >
            {options(pickups)}
          </select>
        </label>
      </div>
      {template && (
        <p>
          {template.listen}{' '}
          {template.phrase !== phrase && (
            <button type="button" className="rig-link" onClick={() => select(template.phrase)}>
              Фраза «{phrases[template.phrase]}» ↗
            </button>
          )}
        </p>
      )}
      {rig.pickup !== 'source' && (
        <p>
          Выбранный профиль меняет фильтрацию и усиление уже записанного сигнала. Для сравнения самих записей
          верните исходный тембр.
        </p>
      )}
      {custom && (
        <div className="rig-line">
          {removing === custom ? (
            <>
              <span>Удалить «{custom.name}» из браузера?</span>
              <button
                type="button"
                onClick={() => {
                  bank.remove(custom);
                  ask(undefined);
                  choose('0');
                }}
              >
                Удалить
              </button>
              <button type="button" onClick={() => ask(undefined)}>
                Отмена
              </button>
            </>
          ) : (
            <button type="button" onClick={() => ask(custom)}>
              Удалить из банка
            </button>
          )}
        </div>
      )}
      <details>
        <summary>Сохранить настройки · импорт и экспорт</summary>
        <div className="rig-fields">
          <label>
            Название пресета
            <input
              type="text"
              placeholder="Мой звук"
              value={name}
              maxLength={48}
              onChange={(e) => type(e.currentTarget.value)}
            />
          </label>
          <button
            type="button"
            className="btn ink"
            onClick={() => {
              if (bank.save(name, rig)) choose('my' + bank.items.length);
            }}
          >
            Сохранить
          </button>
          <button type="button" className="btn line" onClick={() => bank.download(name, rig)}>
            Скачать JSON
          </button>
          <button type="button" className="btn line" onClick={() => input.current?.click()}>
            Загрузить JSON
          </button>
          <input
            type="file"
            ref={input}
            hidden
            accept=".json,application/json"
            aria-label="Выбрать JSON пресета"
            onChange={async (e) => {
              const f = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (!f) return;
              const value = await bank.importFrom(f);
              if (value) load(value);
            }}
          />
        </div>
        <p>
          В браузере сохраняется до 32 настроек. JSON переносит выбранный тракт, порядок педалей, усилитель и
          кабинет. Свой звук и импульс нужно подключить отдельно.
        </p>
        {bank.notice && <p role="status">{bank.notice}</p>}
      </details>
      {bank.issue && (
        <p role="alert" className="rig-error">
          {bank.issue}
        </p>
      )}
    </section>
  );
}

function equivalent(player: Player) {
  const pair = player.pair;
  if (!pair) return false;
  const a = pair.A.buffer.getChannelData(0),
    b = pair.B.buffer.getChannelData(0);
  const gains = compare(pair.A.level, pair.B.level, true);
  if (!gains.equal) return true;
  const step = Math.max(1, Math.floor(a.length / 8000));
  let difference = 0;
  for (let i = 0; i < a.length; i += step) difference += Math.abs(a[i] * gains.A - b[i] * gains.B);
  return (difference * step) / a.length < 1e-5;
}
function Challenge({
  quiz,
  round,
  flip,
  player,
  answer,
  solved,
  points,
  total,
  next,
  back,
}: {
  quiz: boolean;
  round: Question;
  flip: boolean;
  player: Player;
  answer: (v: string) => void;
  solved: string;
  points: number;
  total: number;
  next: () => void;
  back: () => void;
}) {
  const correct = quiz ? round.correct : flip ? 'Y' : 'X';
  const labels = quiz
    ? round.options.map((v) => ({ key: v, label: effects[v].name }))
    : [
        { key: 'X', label: 'A — это X' },
        { key: 'Y', label: 'A — это Y' },
      ];
  const ready = player.heard.A && player.heard.B;
  const same = useMemo(() => equivalent(player), [player.pair]);
  return (
    <section className="wrap rig-challenge">
      <header>
        <div>
          <p className="dm-tag">{quiz ? 'Тренировка слуха' : 'Сравнение без подсказок'}</p>
          <h2>{quiz ? 'Какая педаль включена?' : 'Где звучит A?'}</h2>
        </div>
        <div className="rig-score">
          <b>
            {points} / {total}
          </b>
          Верных ответов
        </div>
      </header>
      <p>
        {quiz
          ? 'Для этого раунда взят исходный DI. Послушайте «Вход» и «Эффект» на одних нотах, затем выберите педаль.'
          : 'Ваши настройки A и B скрыты за X и Y. Перед тестом запомните их в редакторе. Сравните оба канала, переключаясь на одной и той же фразе.'}{' '}
        Громкость выровнена по RMS.
      </p>
      <div className="rig-answers">
        {labels.map(({ key, label }) => (
          <button
            type="button"
            key={key}
            disabled={!ready || !!solved || same}
            onClick={() => answer(key)}
            data-state={solved ? (key === correct ? 'good' : key === solved ? 'miss' : '') : ''}
          >
            {label}
            {solved && key === correct ? ' ✓' : ''}
          </button>
        ))}
      </div>
      <div className="rig-verdict" aria-live="polite">
        {same ? (
          <p>Один канал молчит или оба звучат одинаково. Вернитесь в редактор и поменяйте один параметр.</p>
        ) : solved ? (
          <>
            <h3>
              {solved === correct ? 'Верно!' : 'Попробуйте ещё раз'}{' '}
              {quiz ? effects[round.correct].name : 'A звучал под буквой ' + correct + '.'}
            </h3>
            <p>
              {quiz
                ? effects[round.correct].listen
                : 'Вернитесь к настройкам и послушайте тот же переход с открытыми обозначениями.'}
            </p>
          </>
        ) : !ready ? (
          <p>
            {!player.heard.A && !player.heard.B
              ? 'Включите звук и послушайте оба варианта.'
              : quiz
                ? player.heard.A
                  ? 'Осталось послушать эффект.'
                  : 'Осталось послушать вход.'
                : 'Переключитесь на второй вариант.'}
          </p>
        ) : (
          <p>Оба варианта прослушаны. Выберите один ответ.</p>
        )}
      </div>
      <div className="rig-line">
        {solved && (
          <button type="button" className="btn ink" onClick={next}>
            Следующий раунд →
          </button>
        )}
        <button type="button" onClick={back}>
          К настройкам
        </button>
      </div>
    </section>
  );
}

export function RigLab() {
  const [mode, changeMode] = useState<Mode>('lab');
  const [channels, board] = useState<Record<Side, Channel>>(() => ({
    A: { rig: factory[0].rig, guitar: 'direct' },
    B: { rig: factory[1].rig, guitar: 'direct' },
  }));
  const [labels, rename] = useState({ A: factory[0].name, B: factory[1].name });
  const [side, pick] = useState<Side>('A'),
    [phrase, selectPhrase] = useState<Phrase>(1);
  const [track, setTrack] = useState<AudioFile>(),
    [ir, setIR] = useState<AudioFile>();
  const [reading, flag] = useState(false),
    [issue, fail] = useState('');
  const [flipped, flip] = useState(false),
    [round, next] = useState(() => question(undefined, () => 0.2));
  const [answer, solved] = useState('');
  const [scores, score] = useState({ blind: { points: 0, total: 0 }, quiz: { points: 0, total: 0 } });
  const plan = useMemo<RigPlan>(
    () =>
      mode === 'quiz'
        ? {
            A: { rig: bypassRig(), guitar: 'direct' },
            B: { rig: round.rig, guitar: 'direct' },
            phrase: 1,
            quiz: true,
          }
        : { ...channels, phrase, track, ir },
    [mode, channels, phrase, track, ir, round],
  );
  const player = useRig(plan, side, mode !== 'lab');
  const bank = useBank();
  const [room, showRoom] = useState(false);
  const [blocked, block] = useState('');
  function enterRoom() {
    player.reset();
    block('');
    changeMode('lab');
    showRoom(true);
    if (channels.A.rig === factory[0].rig && channels.B.rig === factory[1].rig) pick('B');
    const path = new URL(location.href);
    path.searchParams.set('room', '1');
    path.hash = '';
    history.replaceState(null, '', path.href);
  }
  useEffect(() => {
    if (new URLSearchParams(location.search).get('room') === '1') enterRoom();
  }, []);
  useEffect(() => {
    if (!room) return;
    const frame = requestAnimationFrame(() =>
      document.querySelector('#room')?.scrollIntoView({ block: 'start' }),
    );
    return () => cancelAnimationFrame(frame);
  }, [room]);
  const rig = channels[side].rig;
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  function edit(sound: Rig, label = 'Своя настройка') {
    board((state) => ({ ...state, [side]: { ...state[side], rig: sound } }));
    rename((state) => ({ ...state, [side]: label }));
  }
  function copy() {
    board((state) => ({ ...state, [other(side)]: { ...state[other(side)], rig: state[side].rig } }));
    rename((state) => ({ ...state, [other(side)]: state[side] }));
  }
  function changeSource(channel: Side, guitar: Guitar) {
    board((state) => ({ ...state, [channel]: { ...state[channel], guitar } }));
  }
  async function file(file: File, response: boolean) {
    if (reading) return;
    flag(true);
    fail('');
    player.reset();
    try {
      const value = await player.load(file, response);
      if (!alive.current) return;
      player.forget();
      if (response) {
        setIR(value);
        board((state) => ({
          ...state,
          [side]: { ...state[side], rig: { ...state[side].rig, cabinet: 'ir' } },
        }));
        rename((state) => ({ ...state, [side]: 'Свой импульс' }));
      } else setTrack(value);
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Проверьте формат файла.');
    } finally {
      flag(false);
    }
  }
  function dropIR() {
    setIR(undefined);
    const clean = (c: Channel): Channel =>
      c.rig.cabinet === 'ir' ? { ...c, rig: { ...c.rig, cabinet: 'open' } } : c;
    board({ A: clean(channels.A), B: clean(channels.B) });
    rename((state) => ({
      A: channels.A.rig.cabinet === 'ir' ? 'Своя настройка' : state.A,
      B: channels.B.rig.cabinet === 'ir' ? 'Своя настройка' : state.B,
    }));
    player.forget();
    fail('');
  }
  function select(n: Phrase) {
    selectPhrase(n);
    setTrack(undefined);
    fail('');
    player.reset();
  }
  function enter(target: Mode) {
    if (room) {
      showRoom(false);
      block('');
      const path = new URL(location.href);
      path.searchParams.delete('room');
      path.hash = '';
      history.replaceState(null, '', path.href);
      if (target === 'lab') return;
    }
    player.reset();
    solved('');
    fail('');
    if (target === 'blind') {
      const swap = Math.random() > 0.5;
      flip(swap);
      pick(swap ? 'B' : 'A');
    } else if (target === 'quiz') {
      next((q) => question(q.correct));
      pick('B');
    } else pick('A');
    changeMode(target);
  }
  function submit(value: string) {
    if (mode === 'lab' || answer) return;
    const correct = mode === 'quiz' ? round.correct : flipped ? 'Y' : 'X';
    solved(value);
    score((state) => ({
      ...state,
      [mode]: { points: state[mode].points + Number(value === correct), total: state[mode].total + 1 },
    }));
  }
  return (
    <div className="dm-school dm-rig">
      <header className="dm-band dark grain">
        <div className="wrap">
          <div>
            <a href="/gear/" className="dm-tag">
              Академия гитарного звука
            </a>
            <h1>
              Лаборатория <em>звука</em>
            </h1>
            <p>
              Соберите педалборд, подключите комбик и послушайте результат на одной фразе. В 3D-студии можно
              играть через свой аудиоинтерфейс.
            </p>
            <nav className="rig-modes" aria-label="Режим лаборатории">
              <button
                type="button"
                className="rig-room-entry"
                disabled={reading}
                aria-pressed={room}
                onClick={() => {
                  if (!room) enterRoom();
                  else document.querySelector('#room')?.scrollIntoView();
                }}
              >
                3D-студия
              </button>
              {(Object.keys(modes) as Mode[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={!room && mode === k}
                  disabled={reading}
                  onClick={() => {
                    if (room || mode !== k) enter(k);
                  }}
                >
                  {modes[k]}
                </button>
              ))}
            </nav>
          </div>
        </div>
      </header>
      {mode === 'lab' && !room && (
        <Source
          phrase={phrase}
          select={select}
          channels={channels}
          guitar={changeSource}
          track={track}
          busy={reading}
          load={(f) => file(f, false)}
          clear={() => {
            player.forget();
            setTrack(undefined);
            fail('');
          }}
        />
      )}
      <Transport mode={mode} blocked={blocked} player={player} side={side} pick={pick} flipped={flipped} />
      {mode === 'lab' ? (
        <div className="wrap rig-work">
          {room && (
            <Room
              rig={rig}
              side={side}
              label={labels[side]}
              edit={edit}
              ir={ir?.audio}
              block={(v, reason) => {
                if (v) player.reset();
                block(v ? reason || 'input' : '');
              }}
            />
          )}
          {(reading || issue) && (
            <p role="status" className="rig-error">
              {issue || 'Открываем локальный файл…'}
            </p>
          )}
          <div className="rig-heading" id="room-bank">
            <div>
              <span className="dm-tag">Сейчас настраиваете</span>
              <h2>
                Канал {side} <em>·</em> {labels[side]}
              </h2>
            </div>
            <div className="rig-line">
              {room && (
                <a className="rig-link" href="#room">
                  ↑ Вернуться в студию
                </a>
              )}
              <button type="button" onClick={copy}>
                Копировать {side} → {other(side)}
              </button>
              <button type="button" onClick={() => edit(bypassRig(), 'Прямой сигнал')}>
                Убрать обработку {side}
              </button>
            </div>
          </div>
          <Presets
            key={'preset-' + side}
            side={side}
            rig={rig}
            set={edit}
            bank={bank}
            phrase={phrase}
            select={select}
          />
          {room && (
            <details className="rm-sample">
              <summary>Поменять пример или загрузить запись</summary>
              <Source
                phrase={phrase}
                select={select}
                channels={channels}
                guitar={changeSource}
                track={track}
                busy={reading}
                load={(f) => file(f, false)}
                clear={() => {
                  player.forget();
                  setTrack(undefined);
                  fail('');
                }}
              />
            </details>
          )}
          {!room && (
            <>
              <Board key={side} rig={rig} set={edit} />
              <Amp rig={rig} set={edit} />
            </>
          )}
          <Cabinet rig={rig} set={edit} ir={ir} load={(f) => file(f, true)} clear={dropIR} busy={reading} />
          <section className="rig-guide">
            <h3>Три опыта с гитарой</h3>
            <ol>
              <li>
                <b>Поменяйте порядок.</b> Оставьте DI на обоих входах. Соберите овердрайв и дилей, скопируйте
                настройки. Перенесите дилей перед перегрузом только в B. Сравните повторы.
              </li>
              <li>
                <b>Передвиньте микрофон.</b> Скопируйте чистый звук в оба канала. На одном оставьте центр, на
                другом выберите край. Сравните яркость каждого щипка.
              </li>
              <li>
                <b>Проверьте себя.</b> Запомните оба варианта, затем выберите «Сравнить вслепую». Слушайте, как
                начинается и как заканчивается каждая нота.
              </li>
            </ol>
            <details>
              <summary>Как работает моделирование</summary>
              <p>
                Это учебная обработка в браузере. Профили звукоснимателей меняют спектр и уровень. Усилитель
                использует фильтры и нелинейное ограничение. Встроенные кабинеты используют расчётный отклик, а
                свой IR применяется свёрткой вместо него.
              </p>
              <p>
                При выравнивании программа сравнивает среднеквадратичный уровень всей фразы с затуханием и
                уменьшает оба канала, если пику нужен запас. Одинаковый RMS не гарантирует одинаковую громкость
                на слух. Начните с тихого воспроизведения.
              </p>
              <p>
                После поворота ручки звук пересчитывается с короткой задержкой. У длинного эха остаётся до
                четырёх секунд хвоста. «Копировать» переносит настройки тракта, выбранная гитара остаётся своей
                на каждой стороне.
              </p>
            </details>
          </section>
        </div>
      ) : (
        <Challenge
          quiz={mode === 'quiz'}
          round={round}
          flip={flipped}
          player={player}
          answer={submit}
          solved={answer}
          {...scores[mode]}
          next={() => enter(mode)}
          back={() => enter('lab')}
        />
      )}
    </div>
  );
}
