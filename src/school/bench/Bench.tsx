import { useState, useEffect, useMemo } from 'react';
import { formatNote } from '../../music/guitar';
import { renderComparison } from '../../music/string-physics';
import { useStringPlayer } from '../string-audio';
import { profile, setHand } from '../profile';
import { Profile, profileText, views, type View } from './Profile';
import {
  measure,
  round,
  signed,
  contact,
  examples,
  share,
  parse,
  limits,
  sets,
  keys,
  type Bench,
  type Settings,
  type Estimate,
} from './model';
import '../school.css';
import './bench.css';

const ranges = {
  scale: [
    'Мензура',
    'От верхнего порожка до 12-го лада и ещё столько же. Длина открытой струны учитывает также смещение седла.',
  ],
  relief: [
    'Прогиб у 8-го лада',
    'Зазор относительно прямой между 1-м и 17-м ладами. Минус показывает выгиб в обратную сторону.',
  ],
  action: [
    'Высота на 12-м ладу',
    'От вершины лада до нижней стороны открытой струны. Увеличение зазора делает прижатие глубже.',
  ],
  saddle: [
    'Смещение седла',
    'Сдвиг от номинальной мензуры. Плюс удлиняет струну. Строй открытой струны восстанавливается автоматически.',
  ],
  attack: ['Сила щипка', 'Условная амплитуда при натяжении 70 Н. Здесь она одинакова для A и B.'],
};
const numeric = Object.keys(ranges) as (keyof typeof ranges)[];
const tunings = keys.map(
  (t) =>
    t.name +
    ' · ' +
    [...t.pitches]
      .reverse()
      .map((m) => formatNote(m, 'latin', 'flat', false))
      .join(' '),
);
const trial = (n: number) => examples[n].bench;
function Meter({ side, r }: { side: string; r: Estimate }) {
  const t = r.blocking ? 'Струна лежит на ладу' : r.buzz > 0 ? 'Возможен дребезг' : 'Есть запас';
  return (
    <div className="bn-meter">
      <div>
        <strong>
          {side} · {r.note}
        </strong>
        <span>{r.blocking ? 'Касание' : signed(r.cents) + ' ц'}</span>
      </div>
      <div className="bn-needle" aria-hidden="true">
        <i style={{ left: 50 + Math.min(49, Math.max(-49, 2 * r.cents)) + '%' }} />
      </div>
      <div>
        <span>−25</span>
        <span>0</span>
        <span>+25</span>
      </div>
      <p data-warn={!!r.buzz}>{t}</p>
    </div>
  );
}
function Dial({ field, value, set }: { field: keyof typeof ranges; value: number; set: (n: number) => void }) {
  const [min, max, step] = limits[field];
  const [name, detail] = ranges[field];
  const text = (field === 'saddle' ? signed(value, 2) : round(value, 2)) + ' мм';
  return (
    <div className="bn-dial">
      <label>
        <span>{name}</span>
        <strong>{text}</strong>
        <input
          type="range"
          aria-label={name}
          min={min}
          max={max}
          step={step}
          value={value}
          aria-valuetext={text}
          onChange={(e) => set(+e.target.value)}
        />
      </label>
      <div className="bn-step">
        <button
          type="button"
          aria-label={'Уменьшить · ' + name}
          disabled={value <= min}
          onClick={() => set(Math.max(min, +(value - step).toFixed(3)))}
        >
          −
        </button>
        <button
          type="button"
          aria-label={'Увеличить · ' + name}
          disabled={value >= max}
          onClick={() => set(Math.min(max, +(value + step).toFixed(3)))}
        >
          +
        </button>
      </div>
      <p>{detail}</p>
    </div>
  );
}
const rows: [string, (r: Estimate) => string][] = [
  ['Открытая струна', (r) => r.openNote + ' · ' + round(r.hz, 2) + ' Гц'],
  ['Натяжение открытой', (r) => round(r.tension, 2) + ' Н'],
  ['Длина до седла', (r) => round(r.open, 2) + ' мм'],
  ['Лад от порожка', (r) => (r.foot.f ? round(r.foot.x, 2) + ' мм' : 'Открытая')],
  ['Звучащая часть', (r) => round(r.length, 2) + ' мм'],
  ['Натяжение при игре', (r) => round(r.pulled, 2) + ' Н'],
  ['Цель', (r) => round(r.target, 2) + ' Гц'],
  ['Расчётный тон', (r) => (r.blocking ? 'Касание' : round(r.sound, 2) + ' Гц')],
  ['Отклонение', (r) => (r.blocking ? '—' : signed(r.cents, 2) + ' ц')],
  ['Запас при щипке', (r) => signed(r.closest.spare, 3) + ' мм'],
];
function summary(r: Estimate) {
  return formatNote(r.midi) + ' · ' + round(r.config.scale, 2) + ' мм · ' + sets[r.config.set].name;
}
function buttonTitle(reference: boolean) {
  return reference ? 'Цель, затем B' : 'Слушать A и B';
}
export function SetupBench() {
  const [data, set] = useState<Bench>(trial(0)),
    [which, select] = useState<number>(0),
    [view, look] = useState<View>('play');
  const [left, turn] = useState(false),
    [reference, ideal] = useState(false),
    [screen, side] = useState<'A' | 'B'>('B');
  const [message, tell] = useState(''),
    [link, show] = useState('');
  const a = useMemo(() => measure(data, 'A'), [data]),
    b = useMemo(() => measure(data, 'B'), [data]);
  const generate = useMemo(
    () => (rate: number) => {
      const pair = renderComparison(reference ? b.reference : a.voice, b.voice, rate);
      if (!reference) contact(pair.a, a, rate);
      contact(pair.b, b, rate);
      return pair;
    },
    [a, b, reference],
  );
  const audio = useStringPlayer(generate);
  const example = examples[which];
  const current = screen === 'B' ? b : a;
  const goal = !b.blocking && Math.abs(b.cents) <= 1;
  function load(next: number) {
    const p = trial(next);
    audio.stop();
    set(p);
    select(next);
    tell('');
    show('');
    side('B');
    look(next === 2 ? 'bow' : next === 3 ? 'height' : 'play');
    ideal(next >= 3);
    history.replaceState(null, '', '?example=' + (next + 1));
  }
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const bench = parse(params.get('pair'));
    if (bench) {
      set(bench);
      select(-1);
    } else {
      const example = Number(params.get('example'));
      if (Number.isInteger(example) && example >= 1 && example <= examples.length) load(example - 1);
    }
    const sync = () => turn(profile().hand === 'left');
    sync();
    const events = ['dm:hand', 'dm:sync', 'dm:intro', 'storage'];
    events.forEach((e) => addEventListener(e, sync));
    return () => events.forEach((e) => removeEventListener(e, sync));
  }, []);
  function change(update: Partial<Bench>) {
    const next = { ...data, ...update };
    set(next);
    tell('');
    show('');
    side('B');
    history.replaceState(null, '', '?pair=' + encodeURIComponent(share(next)));
  }
  function adjust(patch: Partial<Settings>) {
    change({ B: { ...data.B, ...patch } });
  }
  async function copy() {
    const url = new URL('?pair=' + encodeURIComponent(share(data)), location.href);
    try {
      await navigator.clipboard.writeText(url.href);
      tell('Ссылка скопирована.');
    } catch {
      show(url.href);
    }
  }
  const same = share({ ...data, A: data.B }) === share(data);
  return (
    <div className="dm-school bn" data-own-controls="">
      <header className="bn-intro grain dark">
        <div className="wrap">
          <div>
            <a className="dm-tag" href="/gear/">
              Гитарная мастерская · пять опытов
            </a>
            <h1>
              Настройка <em>гитары</em>
            </h1>
            <p>
              Измените один параметр и проверьте разницу на слух. Вид сбоку показывает, сколько места остаётся
              между струной и ладами.
            </p>
          </div>
          <label>
            <input
              type="checkbox"
              checked={left}
              onChange={(e) => {
                turn(e.target.checked);
                setHand(e.target.checked);
              }}
            />{' '}
            Для левши
          </label>
        </div>
      </header>
      <div className="wrap bn-body">
        <div role="group" className="bn-tabs" aria-label="Опыты">
          {examples.map((e, i) => (
            <button key={e.name} type="button" aria-pressed={which === i} onClick={() => load(i)}>
              <span>0{i + 1}</span> {e.name}
            </button>
          ))}
        </div>
        <div className="bn-task">
          <div>
            <h2>{example?.title || 'Своя пара'}</h2>
            <p>{example?.task || 'Изменяйте параметры B. В A остаются исходные значения для сравнения.'}</p>
          </div>
          {example && (
            <button type="button" onClick={() => load(which)}>
              Сбросить опыт
            </button>
          )}
        </div>
        <div className="bn-desk">
          <div className="bn-monitor">
            <div className="bn-viewport">
              <div className="bn-row">
                <div role="group" className="bn-bar" aria-label="Показать профиль">
                  {(['A', 'B'] as const).map((s) => (
                    <button type="button" key={s} aria-pressed={s === screen} onClick={() => side(s)}>
                      Вид {s}
                    </button>
                  ))}
                </div>
                <div role="group" className="bn-bar" aria-label="Измерение">
                  {(Object.keys(views) as View[]).map((k) => (
                    <button type="button" key={k} aria-pressed={k === view} onClick={() => look(k)}>
                      {views[k]}
                    </button>
                  ))}
                </div>
              </div>
              <Profile r={current} left={left} view={view} />
              <p>{profileText(current, view)}</p>
              <p className="bn-note">
                Размеры по вертикали увеличены. Оранжевым отмечено место проверки.{' '}
                {view === 'play'
                  ? 'Пунктир показывает крайние положения колебания.'
                  : view === 'bow'
                    ? 'Линия измерения выровнена по опорным ладам. При обратном прогибе струна упирается в гриф.'
                    : 'Жёлтым показано положение открытой струны.'}
              </p>
              <div className="bn-meters">
                <Meter side="A" r={a} />
                <Meter side="B" r={b} />
              </div>
              <div className="bn-audio">
                <label>
                  <input type="checkbox" checked={reference} onChange={(e) => ideal(e.target.checked)} />{' '}
                  Сравнить B с точной нотой {b.note}
                </label>
                <div className="bn-bar">
                  <button type="button" className="bn-primary" onClick={() => audio.play('pair')}>
                    {buttonTitle(reference)}
                  </button>
                  <button type="button" onClick={() => audio.play('a')}>
                    {reference ? 'Точная нота' : 'Слушать A'}
                  </button>
                  <button type="button" onClick={() => audio.play('b')}>
                    Слушать B
                  </button>
                  <button type="button" disabled={!audio.playing} onClick={audio.stop}>
                    Стоп
                  </button>
                </div>
                {audio.error && <p role="alert">{audio.error}</p>}
              </div>
            </div>
            <div className="bn-readout" role="status">
              <strong>
                B · {b.note} · {b.blocking ? 'касание' : round(b.sound, 2) + ' Гц'}
              </strong>
              <p>
                {b.blocking
                  ? 'Без щипка струна касается следующего лада. Звук условный.'
                  : data.fret === 0
                    ? 'При изменении мензуры и седла открытая струна каждый раз настраивается заново.'
                    : goal
                      ? 'Нота в пределах ±1 цента от цели.'
                      : (b.cents > 0 ? 'Нота выше цели. ' : 'Нота ниже цели. ') +
                        'Разница ' +
                        round(Math.abs(b.cents), 1) +
                        ' ц.'}
                {b.buzz > 0 && ' Амплитуда выходит за пределы зазора. Слышна имитация дребезга.'}
              </p>
            </div>
          </div>
          <div className="bn-tools">
            <div className="bn-compact">
              <div>
                B · {b.note} · {b.blocking ? 'касание' : signed(b.cents) + ' ц'}
                <br />
                <small>
                  {round(b.tension, 1)} Н · {b.buzz ? 'дребезг' : 'зазор есть'}
                </small>
              </div>
              <button type="button" onClick={() => (audio.playing ? audio.stop() : audio.play('pair'))}>
                {audio.playing ? 'Остановить' : reference ? 'Цель и B' : 'A и B'}
              </button>
            </div>
            <div className="bn-pickers">
              <label>
                Струна в A и B
                <select value={data.string} onChange={(e) => change({ string: +e.target.value })}>
                  {keys[data.B.tuning].pitches.map((m, i) => (
                    <option key={i} value={i + 1}>
                      {i + 1} · {formatNote(m)} в B
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Лад в A и B
                <select
                  value={data.fret}
                  onChange={(e) => {
                    change({ fret: +e.target.value });
                    look('play');
                  }}
                >
                  {Array.from({ length: 22 }, (_, i) => (
                    <option key={i} value={i}>
                      {i || 'Открытая'}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <h3>Меняем гитару B</h3>
            <label>
              Строй B
              <select value={data.B.tuning} onChange={(e) => adjust({ tuning: +e.target.value })}>
                {tunings.map((n, i) => (
                  <option key={i} value={i}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Комплект B
              <select value={data.B.set} onChange={(e) => adjust({ set: +e.target.value })}>
                {sets.map((s, i) => (
                  <option key={i} value={i}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            {numeric.map((field) => (
              <Dial
                key={field}
                field={field}
                value={field === 'attack' ? data.attack : data.B[field]}
                set={(value) => {
                  if (field === 'attack') change({ attack: value });
                  else adjust({ [field]: value });
                  look(field === 'relief' ? 'bow' : field === 'action' ? 'height' : 'play');
                }}
              />
            ))}
            <div className="bn-bar">
              <button
                type="button"
                disabled={same}
                onClick={() => {
                  change({ A: data.B });
                  select(-1);
                  ideal(false);
                }}
              >
                Запомнить B как A
              </button>
              <button
                type="button"
                disabled={same}
                onClick={() => {
                  change({ B: data.A });
                  select(-1);
                  ideal(false);
                }}
              >
                Вернуть B к A
              </button>
              <button type="button" onClick={copy}>
                Ссылка на пару
              </button>
            </div>
            {message && <p role="status">{message}</p>}
            {link && (
              <label>
                Скопируйте адрес
                <input value={link} readOnly onFocus={(e) => e.target.select()} />
              </label>
            )}
          </div>
        </div>
        {example && (
          <aside className="bn-answer">
            <h3>Как объяснить опыт</h3>
            <p>{example.explain}</p>
          </aside>
        )}
        <div className="bn-data">
          <div>
            <h2>Что изменилось</h2>
            <p>
              Чем выше звук, тем больше частота в герцах. Высоту относительно цели измеряем в центах. В одном
              полутоне 100 центов. Натяжение измеряется в ньютонах.
            </p>
            <p>
              При отрицательном запасе струне не хватает места. Сравните щипки разной силы при той же высоте.
            </p>
          </div>
          <table>
            <caption>Параметры выбранной струны</caption>
            <thead>
              <tr>
                <th scope="col">Величина</th>
                <th scope="col">A</th>
                <th scope="col">B</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([name, f]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>{f(a)}</td>
                  <td>{f(b)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <details>
          <summary>Границы модели и проверка на настоящей гитаре</summary>
          <p>
            Измеряйте высоту по инструкции к своему инструменту. В опыте это расстояние над вершиной 12-го лада.
            Для оценки прогиба прижимают одну и ту же струну на 1-м и 17-м ладах и смотрят зазор на 8-м. Для
            другой конструкции опорные лады могут отличаться. В модели эти два параметра регулируются
            независимо.
          </p>
          <p>
            Симулятор показывает одну струну за раз. Расчёт натяжения использует длину, линейную массу и строй.
            Оценка после прижатия учитывает дополнительный путь до лада и растяжение условного стального
            сердечника. Жёсткость на изгиб, сила пальца за ладом, износ, рельеф каждого лада и движение бриджа
            не измеряются.
          </p>
          <p>
            Чтобы оценить интонацию, сравните настроенную открытую струну, её октавный флажолет и прижатую ноту
            на 12-м ладу. В симуляторе «точная нота» означает расчёт по равномерной темперации. Здесь дребезг
            синтезирован, метка ±1 цент относится к заданию. Универсальной нормы высоты или поворота анкера нет.
            Для реальной регулировки сверьтесь с руководством своей модели или обратитесь к мастеру.
          </p>
          <p>
            A · {summary(a)}. B · {summary(b)}.
          </p>
        </details>
        <nav className="bn-bar" aria-label="Дальше по теме">
          <a href="/school/tuner/">Открыть тюнер ↗</a>
          <a href="/school/strings/">Лаборатория струны ↗</a>
          <a href="/school/parts/?part=bridge">Посмотреть бридж ↗</a>
          <a href="/school/doctor/">Найти причину дребезга ↗</a>
        </nav>
      </div>
    </div>
  );
}
