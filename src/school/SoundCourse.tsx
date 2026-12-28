import { useState, useEffect, useRef } from 'react';
import { places, styles, planKit, fourCables, type Place, type Style } from './gear-planner';
import { sourceLinks, soundCourse } from './sound-course';
import { readLocal, storeLocal } from './local';
import './school.css';
import './course-sound.css';
const defaults = { style: 'mix' as Style, place: 'quiet' as Place, own: false, pedal: false };
const kitKey = 'dm.kit.v1';
function Kit() {
  const [state, set] = useState(defaults);
  const [ready, check] = useState<string[]>([]);
  const [persist, save] = useState('');
  useEffect(() => {
    // Read earlier setup preferences, keeping only the equipment choices.
    const prefs = readLocal<typeof defaults & { ready?: string[] }>(kitKey, defaults);
    if (
      prefs &&
      typeof prefs.style === 'string' &&
      Object.hasOwn(styles, prefs.style) &&
      typeof prefs.place === 'string' &&
      Object.hasOwn(places, prefs.place) &&
      typeof prefs.own === 'boolean'
    ) {
      const { place, style, own } = prefs;
      const pedal = prefs.pedal === true;
      set({ place, style, own, pedal });
      if (Array.isArray(prefs.ready)) {
        const list = planKit(place, style, own, pedal);
        check(list.items.filter(({ name }) => prefs.ready?.includes(name)).map(({ name }) => name));
      }
    }
  }, []);
  const { style, place, own, pedal } = state;
  const { items, signal, warnings } = planKit(place, style, own, pedal);
  const remaining = items.filter((part) => !ready.includes(part.name));
  const count = items.length - remaining.length;
  function adjust(p: Partial<typeof state>) {
    save('');
    const next = { ...state, ...p };
    const list = planKit(next.place, next.style, next.own, next.pedal);
    check(
      ready.filter((key) =>
        list.items.some((part) => part.name === key && part.why === items.find((old) => old.name === key)?.why),
      ),
    );
    set(next);
  }
  function download() {
    const text = [
      'Двойная метка · Мой комплект',
      styles[style] + ' · ' + places[place],
      signal.join(' → '),
      ...warnings,
      ...items.map((p) => (ready.includes(p.name) ? '[✓] ' : '[ ] ') + p.name + '\n' + p.why),
      'Готово ' + count + ' из ' + items.length,
    ].join('\n\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    link.download = 'guitar-kit.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }
  return (
    <section className="dm-kit" id="kit">
      <p className="dm-tag">Практический проект</p>
      <h2>Соберите свой комплект</h2>
      <p>
        Выберите, где и что будете играть. Проследите путь сигнала на схеме, отметьте готовые компоненты и
        сохраните список для следующей репетиции.
      </p>
      <a className="btn ink" href="/school/chain/">
        Проверить мою технику и кабели ↗
      </a>
      <div className="kit-form">
        <label>
          Условия
          <select value={place} onChange={(e) => adjust({ place: e.target.value as Place })}>
            {Object.entries(places).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Стиль
          <select value={style} onChange={(e) => adjust({ style: e.target.value as Style })}>
            {Object.entries(styles).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="kit-have">
        <input type="checkbox" checked={own} onChange={(e) => adjust({ own: e.target.checked })} />
        Гитара у меня уже есть
      </label>
      {style === 'rock' && (place === 'room' || place === 'band') && (
        <label className="kit-have">
          <input type="checkbox" checked={pedal} onChange={(e) => adjust({ pedal: e.target.checked })} />
          Добавить отдельную педаль перегруза
        </label>
      )}
      <div className="kit-chain">
        {signal.map((x, i) => (
          <span key={i}>{x}</span>
        ))}
      </div>
      {warnings.map((t) => (
        <p className="kit-caution" key={t}>
          {t}
        </p>
      ))}
      {items.map((part) => (
        <div className="kit-item" key={part.name} data-ready={ready.includes(part.name)}>
          <label>
            <input
              type="checkbox"
              checked={ready.includes(part.name)}
              onChange={(e) => {
                save('');
                check(e.target.checked ? [...ready, part.name] : ready.filter((key) => key !== part.name));
              }}
            />
            <span>{part.name}</span>
          </label>
          <p>{part.why}</p>
        </div>
      ))}
      <div className="dm-row kit-footer">
        <strong role="status">
          Готово {count} из {items.length}
        </strong>
        {!!count && (
          <button
            type="button"
            className="dm-under"
            onClick={() => {
              check([]);
              save('');
            }}
          >
            Снять отметки
          </button>
        )}
      </div>
      <div className="dm-row">
        <button type="button" className="btn ink" onClick={download}>
          Скачать список ↓
        </button>
        <button
          className="dm-under"
          type="button"
          onClick={() =>
            save(
              storeLocal(kitKey, { ...state, ready })
                ? 'Условия и отметки сохранены в этом браузере.'
                : 'Не удалось сохранить. Скачайте список.',
            )
          }
        >
          Запомнить комплект
        </button>
      </div>
      <p role="status">{persist}</p>
    </section>
  );
}
function Loop() {
  const [answers, patch] = useState<string[]>([]);
  const options = [3, 2, 0, 1].map((i) => fourCables[i][1]);
  return (
    <div className="dm-coil">
      <h3>Соедините выходы со входами</h3>
      {fourCables.map(([from, to, why], i) => (
        <div key={i}>
          <label>
            {i + 1} · {from} →{' '}
            <select
              value={answers[i] || ''}
              onChange={(e) => {
                const list = answers.slice();
                list[i] = e.target.value;
                patch(list);
              }}
            >
              <option value="">Куда подключить?</option>
              {options.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
          {answers[i] && <p>{answers[i] === to ? '✓ ' + why : 'Проверьте направление сигнала.'}</p>}
        </div>
      ))}
      <p aria-live="polite">
        {fourCables.every(([, to], i) => answers[i] === to)
          ? '✓ Вся цепь собрана. Проверьте положение блока петли в пресете.'
          : ''}
      </p>
    </div>
  );
}
export function SoundCourse() {
  const [index, go] = useState(0),
    [picked, pick] = useState(-1),
    [done, mark] = useState<number[]>([]);
  const screen = useRef<HTMLElement>(null);
  const [speed, bpm] = useState(100),
    [size, setSize] = useState(128),
    [rate, setRate] = useState(48000);
  const u = soundCourse[index];
  useEffect(() => {
    const saved = readLocal<number[]>('dm.academy.sound.v1', []);
    if (Array.isArray(saved)) mark([...new Set(saved.filter((n) => Number.isInteger(n) && soundCourse[n]))]);
    const number = Number(new URLSearchParams(location.search).get('lesson'));
    if (Number.isInteger(number) && number > 0 && number <= soundCourse.length) go(number - 1);
  }, []);
  function swap(i: number) {
    go(i);
    pick(-1);
    history.replaceState(null, '', '?lesson=' + (i + 1));
    requestAnimationFrame(() => screen.current?.scrollIntoView({ block: 'start' }));
  }
  function answer(i: number) {
    pick(i);
    if (i === u.correct && !done.includes(index)) {
      const complete = [...done, index];
      mark(complete);
      storeLocal('dm.academy.sound.v1', complete);
    }
  }
  return (
    <div className="dm-school dm-sonic">
      <header className="dm-band dark grain">
        <div className="wrap">
          <div>
            <a className="dm-tag" href="/gear/">
              Оборудование / 16 занятий
            </a>
            <h1>
              Гитарный <em>звук</em>
            </h1>
            <p>
              Пройдите путь от вибрации струны до записи. После каждой пробы меняйте только одну настройку и
              слушайте результат.
            </p>
            <a className="btn" href="#kit">
              Подобрать комплект ↓
            </a>{' '}
            <a className="btn" href="/school/chain/">
              Схема подключения ↗
            </a>
          </div>
        </div>
      </header>
      <div className="wrap">
        <div className="sonic-study">
          <aside>
            <h2>
              Пройдено {done.length} / {soundCourse.length}
            </h2>
            <nav aria-label="Темы звука">
              {soundCourse.map((v, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => swap(i)}
                  aria-current={i === index ? 'step' : undefined}
                >
                  {done.includes(i) ? '✓' : String(i + 1).padStart(2, '0')} · {v.title}
                </button>
              ))}
            </nav>
            <select aria-label="Тема занятия" value={index} onChange={(e) => swap(Number(e.target.value))}>
              {soundCourse.map((v, i) => (
                <option key={i} value={i}>
                  {done.includes(i) ? '✓ ' : ''}
                  {i + 1}. {v.title}
                </option>
              ))}
            </select>
          </aside>
          <article ref={screen}>
            <p className="dm-tag">
              Занятие {index + 1} из {soundCourse.length}
            </p>
            <h2>{u.title}</h2>
            <p>{u.idea}</p>
            <p>{u.contrast}</p>
            <div className="sonic-test">
              <h3>Попробуйте</h3>
              <p>{u.tryIt}</p>
            </div>
            {index === 9 && <Loop />}
            {index === 8 && (
              <div className="dm-calc">
                <label>
                  Темп · {speed} BPM
                  <input
                    type="range"
                    min={45}
                    max={200}
                    value={speed}
                    onChange={(e) => bpm(Number(e.target.value))}
                  />
                </label>
                <output>
                  Четверть {Math.round(60000 / speed)} мс · восьмая {Math.round(30000 / speed)} мс · с точкой{' '}
                  {Math.round(45000 / speed)} мс
                </output>
              </div>
            )}
            {index === 13 && (
              <div className="dm-calc">
                <label>
                  Буфер
                  <select value={size} onChange={(e) => setSize(Number(e.target.value))}>
                    {[32, 64, 128, 256, 512, 1024].map((n) => (
                      <option key={n} value={n}>
                        {n} отсчётов
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Частота
                  <select value={rate} onChange={(e) => setRate(Number(e.target.value))}>
                    {[44100, 48000, 88200, 96000].map((n) => (
                      <option key={n} value={n}>
                        {n} Гц
                      </option>
                    ))}
                  </select>
                </label>
                <output>
                  Один буфер · {((size / rate) * 1000).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} мс
                </output>
              </div>
            )}
            <p className="kit-caution">{u.trap}</p>
            <div className="dm-hear">
              <h3>{u.question}</h3>
              {u.options.map((s, i) => (
                <button key={s} type="button" aria-pressed={picked === i} onClick={() => answer(i)}>
                  {s}
                </button>
              ))}
              <p role="status">
                {picked < 0
                  ? ''
                  : picked === u.correct
                    ? 'Верно. ' + u.why
                    : 'Попробуйте ещё раз. Сравните оба варианта в разборе.'}
              </p>
            </div>
            <details>
              <summary>Свериться с первоисточником</summary>
              {u.refs.map((k) => (
                <a key={k} target="_blank" rel="noreferrer" href={sourceLinks[k][1]}>
                  {sourceLinks[k][0]} ↗
                </a>
              ))}
            </details>
            <div className="dm-row">
              {u.route && <a href={'/lessons/' + u.route + '/'}>Связанный урок ↗</a>}
              {index < soundCourse.length - 1 ? (
                <button type="button" className="btn ink" onClick={() => swap(index + 1)}>
                  Следующая тема →
                </button>
              ) : (
                <a className="btn ink" href="#kit">
                  Собрать комплект ↓
                </a>
              )}
            </div>
          </article>
        </div>
        <Kit />
      </div>
    </div>
  );
}
