import { useEffect, useMemo, useState } from 'react';
import { effects, phrases, type Phrase, type Side } from '../../music/rig';
import { sides, type Pair } from '../../music/rig-player';
import { download } from '../practice/recording';
import { useRig } from '../rig-control';
import { Transport, other, num } from '../Transport';
import {
  adjust,
  attributes,
  changed,
  encode,
  exerciseFor,
  lookup,
  makeChannel,
  pairs,
  palette,
  properties,
  query,
  readPair,
  search,
  selectors,
  titleOf,
  type Choice,
  type Tone,
} from './bank';
import { exportPair, ranges, spectrum } from './profile';
import '../school.css';
import '../rig.css';
import './tones.css';

const key = 'dm.tones.v1';
const sourceNote = {
  nylon: 'Щипки на классике · микрофон',
  electric: 'Электрогитара · записано с обработкой',
  direct: 'Запись напрямую · можно менять тракт',
  steel: 'Модель · шесть стальных струн',
  twelve: 'Модель · шесть пар струн',
};
function Spectrum({ pair }: { pair: Pair }) {
  const values = useMemo(
    () => sides.map((s) => spectrum(pair[s].buffer.getChannelData(0), pair[s].buffer.sampleRate)),
    [pair],
  );
  return (
    <section className="tn-spectra">
      <div>
        <h3>Что слышно в спектре</h3>
        <p>
          Столбики показывают долю энергии фразы в шести полосах. Посмотрите, где изменился баланс, затем снова
          переключите A и B на слух.
        </p>
      </div>
      <div className="tn-bands">
        {ranges.map((name, k) => (
          <div key={name}>
            <strong>{name}</strong>
            {sides.map((s, i) => (
              <div key={s}>
                <span>{s}</span>
                <span className="tn-meter">
                  <i style={{ width: values[i][k] + '%' }} />
                </span>
                <span>{values[i][k] < 0.1 && values[i][k] > 0 ? '< 0,1' : num(values[i][k])}%</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
function Selector({
  side,
  item,
  current,
  pick,
  replace,
  favorite,
  star,
}: {
  side: Side;
  item: Tone;
  current: boolean;
  pick: () => void;
  replace: (t: Tone) => void;
  favorite: boolean;
  star: () => void;
}) {
  const fields = properties.filter(
    (k) => k === 'fx' || k === 'guitar' || (item.guitar === 'direct' && (k !== 'cab' || item.amp !== 'off')),
  );
  return (
    <section className="tn-channel" data-current={current} aria-label={'Канал ' + side}>
      <header>
        <button type="button" aria-label={'Выбрать канал ' + side} onClick={pick} aria-pressed={current}>
          {side}
        </button>
        <div>
          <h3>{titleOf(item)}</h3>
          <div className="dm-caption">{sourceNote[item.guitar]}</div>
        </div>
        <button
          type="button"
          aria-label={'В избранное ' + side}
          title={favorite ? 'Убрать из избранного' : 'В избранное'}
          aria-pressed={favorite}
          onClick={star}
        >
          {favorite ? '★' : '☆'}
        </button>
      </header>
      <div className="rig-fields">
        {fields.map((k) => (
          <label key={k}>
            {attributes[k]} {side}
            <select
              value={item[k]}
              onChange={(e) => replace(adjust(item, k, e.target.value as Tone[typeof k]))}
            >
              {Object.entries(selectors[k])
                .filter(([code]) => k !== 'cab' || code !== 'off')
                .map(([code, title]) => (
                  <option value={code} key={code}>
                    {title}
                  </option>
                ))}
            </select>
          </label>
        ))}
      </div>
      {item.fx !== 'dry' && (
        <p className="tn-listen">
          <strong>{effects[item.fx].code} · </strong>
          {effects[item.fx].listen}
        </p>
      )}
    </section>
  );
}
function Catalogue({
  favorites,
  choose,
  star,
}: {
  favorites: string[];
  choose: (side: Side, t: Tone) => void;
  star: (t: Tone) => void;
}) {
  const [text, write] = useState(''),
    [saved, filter] = useState(false),
    [cursor, turn] = useState(0);
  const results = useMemo(
    () => search(text).filter((t) => !saved || favorites.includes(encode(t))),
    [saved, text, favorites],
  );
  const perPage = 8;
  const start = Math.min(cursor, Math.max(0, Math.floor((results.length - 1) / perPage) * perPage));
  function change(amount: number) {
    turn(Math.min(results.length - 1, Math.max(start + amount, 0)));
  }
  return (
    <div className="tn-library">
      <div className="dm-row">
        <h2>Все тембры</h2>
        <button
          type="button"
          onClick={() => {
            filter(!saved);
            turn(0);
          }}
          aria-pressed={saved}
        >
          Избранное · {favorites.length}
        </button>
      </div>
      <label className="tn-search">
        Найти по гитаре, эффекту или усилителю
        <input
          value={text}
          maxLength={90}
          type="search"
          placeholder="Например, хамбакер кранч хорус"
          onChange={(e) => {
            write(e.target.value);
            turn(0);
          }}
        />
      </label>
      <div className="dm-row">
        <p role="status">
          {results.length
            ? start + 1 + '–' + Math.min(results.length, start + perPage) + ' из ' + results.length
            : saved
              ? 'В этой выборке пока нет избранного. Отметьте тембр звёздочкой.'
              : 'Тембр не найден. Уберите одно из условий.'}
        </p>
        <div className="tn-actions">
          <button type="button" disabled={start === 0} onClick={() => change(-perPage)}>
            Назад
          </button>
          <button type="button" disabled={start + perPage >= results.length} onClick={() => change(perPage)}>
            Дальше
          </button>
        </div>
      </div>
      <ol start={start + 1}>
        {results.slice(start, start + perPage).map((t) => {
          const id = encode(t),
            selected = favorites.includes(id),
            name = titleOf(t);
          return (
            <li key={id}>
              <span>{name}</span>
              <div className="tn-actions">
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => star(t)}
                  aria-label={'В избранное · ' + name}
                >
                  {selected ? '★' : '☆'}
                </button>
                {sides.map((s) => (
                  <button
                    type="button"
                    key={s}
                    onClick={() => choose(s, t)}
                    aria-label={'В канал ' + s + ' · ' + name}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
export function Library() {
  const [pair, update] = useState<Choice>(pairs[0].pair),
    [side, pick] = useState<Side>('A');
  const [blind, hide] = useState(false),
    [flipped, flip] = useState(false);
  const [result, say] = useState(''),
    [message, tell] = useState(''),
    [favorites, save] = useState<string[]>([]);
  const [fallback, show] = useState('');
  const lesson = useMemo(() => exerciseFor(pair), [pair]);
  const A = useMemo(() => makeChannel(pair.A), [pair.A]);
  const B = useMemo(() => makeChannel(pair.B), [pair.B]);
  const plan = useMemo(() => ({ A, B, phrase: pair.phrase }), [A, B, pair.phrase]);
  const p = useRig(plan, side, blind);
  const delta = changed(pair.A, pair.B);
  function set(next: Choice, active = side) {
    if (next.phrase !== pair.phrase) p.reset();
    pick(active);
    update(next);
    say('');
    show('');
    tell('');
    history.replaceState(null, '', '?' + query(next));
  }
  function star(t: Tone) {
    const id = encode(t);
    const next = favorites.includes(id) ? favorites.filter((x) => x !== id) : [id, ...favorites];
    save(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      tell('');
    } catch {
      tell('Список доступен до закрытия страницы.');
    }
  }
  useEffect(() => {
    const next = readPair(new URLSearchParams(location.search));
    if (next) update(next);
    try {
      const list: unknown = JSON.parse(localStorage.getItem(key) || '[]');
      if (Array.isArray(list)) save([...new Set(list.filter((v) => typeof v === 'string' && !!lookup(v)))]);
    } catch {
      tell('Избранное недоступно после перезагрузки.');
    }
  }, []);
  function replace(k: Side, t: Tone) {
    set({ ...pair, [k]: t }, k);
  }
  function listenBlind() {
    p.reset();
    say('');
    tell('');
    show('');
    const reverse = Math.random() < 0.5;
    flip(reverse);
    pick(reverse ? 'B' : 'A');
    hide(true);
  }
  function reveal(done: boolean) {
    if (done)
      say(
        'X — это ' +
          (flipped ? 'B' : 'A') +
          ', Y — ' +
          (flipped ? 'A' : 'B') +
          '. Вы выбрали ' +
          side +
          ' · ' +
          titleOf(pair[side]) +
          '.',
      );
    hide(false);
    flip(false);
  }
  async function share() {
    const url = new URL('?' + query(pair), location.href).href;
    try {
      await navigator.clipboard.writeText(url);
      tell('Ссылка на пару скопирована.');
    } catch {
      show(url);
    }
  }
  return (
    <div className="dm-school dm-rig tn">
      <header className="dm-band grain dark">
        <div className="wrap">
          <div>
            <a className="dm-tag" href="/gear/">
              Звук и оборудование · {palette.length} тембра
            </a>
            <h1>
              Библиотека <em>звуков</em>
            </h1>
            <p>
              Включите фразу и меняйте A и B на ходу. Темп и ноты остаются общими. Попробуйте услышать разницу с
              закрытыми глазами.
            </p>
          </div>
        </div>
      </header>
      <Transport
        mode={blind ? 'blind' : 'lab'}
        player={p}
        side={side}
        pick={pick}
        flipped={flipped}
        blocked=""
      />
      <div className="wrap tn-body" data-own-controls="">
        {blind ? (
          <section className="tn-blind">
            <p className="dm-tag">Сравнение вслепую · {phrases[pair.phrase]}</p>
            <h2>Какой звук оставите?</h2>
            <p>Включите звук. Послушайте X и Y с выровненным уровнем, затем выберите понравившийся канал.</p>
            <p role="status">
              {p.heard.A && p.heard.B
                ? 'Оба варианта прослушаны.'
                : p.heard[flipped ? 'B' : 'A']
                  ? 'Теперь послушайте Y.'
                  : p.heard[flipped ? 'A' : 'B']
                    ? 'Теперь послушайте X.'
                    : 'Нажмите «Слушать».'}
            </p>
            <div className="tn-actions">
              <button
                className="tn-primary"
                type="button"
                disabled={!p.heard.A || !p.heard.B}
                onClick={() => reveal(true)}
              >
                Выбираю {(flipped ? other(side) : side) === 'A' ? 'X' : 'Y'} · раскрыть
              </button>
              <button type="button" onClick={() => reveal(false)}>
                Вернуться к паре
              </button>
            </div>
          </section>
        ) : (
          <>
            <div className="tn-lessons" role="group" aria-label="Готовые сравнения">
              {pairs.map((item) => (
                <button
                  type="button"
                  key={item.title}
                  aria-pressed={lesson === item}
                  onClick={() => set(item.pair, 'A')}
                >
                  {item.title}
                </button>
              ))}
            </div>
            <div className="dm-row tn-prompt">
              <div>
                <h2>{lesson?.question || 'Своё сравнение'}</h2>
                <p>
                  {delta.length
                    ? (delta.length === 1 ? 'Меняется только ' : 'Различия · ') +
                      delta.map((k) => attributes[k].toLowerCase()).join(' · ')
                    : 'Оба канала одинаковые. Измените один из параметров.'}
                </p>
              </div>
              <div className="tn-actions rig-fields">
                <label>
                  Общая фраза
                  <select
                    value={pair.phrase}
                    onChange={(e) => set({ ...pair, phrase: +e.target.value as Phrase })}
                  >
                    {Object.entries(phrases).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="tn-primary"
                  disabled={delta.length === 0}
                  onClick={listenBlind}
                >
                  Сравнить вслепую
                </button>
              </div>
            </div>
            {result && (
              <p className="tn-answer" role="status">
                {result}
              </p>
            )}
            <div className="tn-pair">
              {sides.map((s) => (
                <Selector
                  key={s}
                  side={s}
                  current={side === s}
                  item={pair[s]}
                  pick={() => pick(s)}
                  replace={(t) => replace(s, t)}
                  favorite={favorites.includes(encode(pair[s]))}
                  star={() => star(pair[s])}
                />
              ))}
            </div>
            {lesson && (
              <details className="tn-hint">
                <summary>На что обратить внимание</summary>
                <p>{lesson.hint}</p>
              </details>
            )}
            <div className="tn-actions">
              <button type="button" onClick={() => set({ ...pair, [other(side)]: pair[side] })}>
                Копировать {side} → {other(side)}
              </button>
              <button type="button" onClick={share}>
                Ссылка на пару
              </button>
              <button
                type="button"
                disabled={!p.pair || p.busy}
                title="Сначала включите звук. В файле идут A, пауза 0,6 с и B."
                onClick={() =>
                  p.pair && download(exportPair(p.pair, p.match), 'double-marker-AB-' + pair.phrase + '.wav')
                }
              >
                Скачать A и B · WAV
              </button>
              <a className="tn-primary" href={'/school/rig/?room=1&side=' + side + '&' + query(pair)}>
                Открыть в 3D-студии ↗
              </a>
            </div>
            {message && <p role="status">{message}</p>}
            {fallback && (
              <label className="tn-search">
                Скопируйте ссылку
                <input value={fallback} readOnly onFocus={(e) => e.target.select()} />
              </label>
            )}
            {p.pair && !p.busy && <Spectrum pair={p.pair} />}
            <Catalogue
              favorites={favorites}
              choose={(s, t) => {
                replace(s, t);
                tell('В канале ' + s + ' · ' + titleOf(t));
                document.querySelector('.tn-prompt')?.scrollIntoView();
              }}
              star={star}
            />
            <details>
              <summary>Как устроено сравнение</summary>
              <p>
                Здесь 864 настройки и три учебные фразы. Звук рассчитывается по запросу. Прямой вход
                электрогитары (DI), электрогитара с обработкой (Clean) и классика собраны из отдельных нот
                FreePats. При смене источника меняется также способ записи.
              </p>
              <p>
                Две стальные акустики синтезированы. У двенадцатиструнной модели четыре пары от баса звучат в
                октаву, две верхние — в унисон с небольшим расхождением высоты. Слышны отдельные касания и
                биения.
              </p>
              <p>
                На DI можно выбрать один из четырёх профилей датчика или оставить исходный звук. Три модели
                усилителя, три кабинета и пятнадцать эффектов демонстрируют принцип работы. Педаль стоит перед
                усилителем. Названия описывают характер модели. Реальный инструмент, датчик и помещение звучат
                по-своему.
              </p>
              <p>
                Для проверки одного устройства скопируйте канал и поменяйте одно поле. Выравнивание RMS сближает
                средние уровни с учётом хвостов. Одинаковое значение не гарантирует одинаковой громкости на
                слух. После первого прослушивания доступен WAV с текущим выравниванием, A и B идут друг за
                другом с паузой в 0,6 с. Ручка громкости влияет только на прослушивание.
              </p>
            </details>
          </>
        )}
      </div>
    </div>
  );
}
