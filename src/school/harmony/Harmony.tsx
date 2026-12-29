import { useEffect, useMemo, useState, useRef } from 'react';
import { russian, wrap } from '../../music/theory';
import { shapeText } from '../../music/chords';
import { profile, setHand } from '../profile';
import { useProject } from './session';
import { useTransport } from './transport';
import { patterns, type Pattern } from './playback';
import { ChordDiagram, ChordSheet, TonicMark } from './figures';
import { editBar, studies, studyTips, type BarAction } from './editor';
import {
  barOf,
  bassRoles,
  capoChoices,
  chordInfo,
  describeLink,
  exportProgression,
  inversions,
  keyTitle,
  maxBars,
  meters,
  modes,
  roleOf,
  romans,
  nearerBass,
  titleLimit,
  tonicName,
  tones,
  transpose,
  type HarmonyDraft,
  type Mode,
  type Meter,
  type Progression,
} from './model';
import '../school.css';
import './harmony.css';

const seq = (length: number) => Array.from({ length }, (_, i) => i);
const number = (index: number) => String(index + 1).padStart(2, '0');
const capText = (n: number) => (n ? 'Лад ' + n : 'Без каподастра');

function ChordName({ name }: { name: string }) {
  const [chord, bass] = name.split('/');
  return (
    <>
      {chord}
      {bass && (
        <>
          <wbr />
          <span className="hy-low">/{bass}</span>
        </>
      )}
    </>
  );
}

function Tempo({ value, choose }: { value: number; choose: (v: number) => void }) {
  const [text, show] = useState(String(value));
  useEffect(() => show(String(value)), [value]);
  function commit() {
    const n = text.trim() === '' ? value : Math.max(40, Math.min(180, Math.round(Number(text))));
    const next = Number.isFinite(n) ? n : value;
    show(String(next));
    if (next !== value) choose(next);
  }
  return (
    <div className="hy-tempo" role="group" aria-label="Изменить темп">
      <button
        type="button"
        disabled={value <= 40}
        aria-label="Медленнее"
        onClick={() => choose(Math.max(40, value - 2))}
      >
        −
      </button>
      <label>
        <input
          type="number"
          min="40"
          max="180"
          value={text}
          aria-label="Четвертей в минуту"
          onChange={(e) => show(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
        />
        <span>BPM</span>
      </label>
      <button
        type="button"
        disabled={value >= 180}
        aria-label="Быстрее"
        onClick={() => choose(Math.min(180, value + 2))}
      >
        +
      </button>
    </div>
  );
}

function Relation({
  project,
  index,
  draft,
  edit,
}: {
  project: Progression;
  index: number;
  draft: HarmonyDraft;
  edit: (action: BarAction) => void;
}) {
  if (project.bars.length === 1)
    return <p>Добавьте следующий такт, чтобы увидеть общие ноты двух аккордов и ход баса.</p>;
  const from = index === project.bars.length - 1 ? index - 1 : index;
  const a = project.bars[from],
    b = project.bars[from + 1];
  const { shared, distance, cue } = describeLink(a, b, project.mode);
  const choice = nearerBass(draft, index);
  return (
    <div className="hy-relation">
      <span className="dm-tag">
        Смена {number(from)} → {number(from + 1)}
      </span>
      <h3>
        {a.name} → {b.name}
      </h3>
      <dl>
        <div>
          <dt>Общие звуки</dt>
          <dd>{shared.join(' · ') || 'Нет'}</dd>
        </div>
        <div>
          <dt>Бас на гитаре</dt>
          <dd>{distance ? (distance > 0 ? '↑ ' : '↓ ') + Math.abs(distance) + ' полут.' : 'На месте'}</dd>
        </div>
      </dl>
      <p>{cue}</p>
      {choice && (
        <div className="hy-alternative">
          <p>
            В такте {index + 1} попробуйте <strong>{choice.label}</strong>, форму № {choice.bar.shape + 1}.{' '}
            {choice.distance
              ? 'Расстояние между басами сократится до ' + choice.distance + ' полут.'
              : 'Бас останется на месте.'}
          </p>
          <button type="button" className="btn line mini" onClick={() => edit(choice.bar)}>
            Сблизить басы
          </button>
        </div>
      )}
    </div>
  );
}

export function Harmony() {
  const project = useProject();
  const transport = useTransport();
  const { editor, dispatch } = project;
  const { draft, index } = editor;
  const { tonic, capo, mode, meter, bars, bpm } = draft;
  const bar = bars[index];
  const progression = useMemo(
    () => ({
      ...exportProgression({ ...draft, title: 'Партия' }),
      title: draft.title.trim() || 'Без названия',
    }),
    [draft],
  );
  const current = progression.bars[index];
  const info = useMemo(() => chordInfo({ tonic, mode, capo }, bar), [tonic, mode, capo, bar]);
  const scale = useMemo(() => tones(tonic, mode), [tonic, mode]);
  const palette = useMemo(
    () => seq(7).map((i) => chordInfo({ tonic, mode, capo }, barOf(i + 1, bar.seventh))),
    [tonic, mode, capo, bar.seventh],
  );
  const candidates = useMemo(() => capoChoices({ tonic, mode, bars }), [tonic, mode, bars]);
  const [role, why] = roleOf(mode, bar);
  const [left, setLeft] = useState(false);
  const [example, selectExample] = useState(0);
  const file = useRef<HTMLInputElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const { position, stop } = transport;
  const pulses = meter === '6/8' ? 2 : meter === '3/4' ? 3 : 4;
  const totalSeconds = (meters[meter] * bars.length * 30) / bpm;
  const last = bars.length - 1;
  const full = bars.length === maxBars;

  useEffect(() => {
    const align = () => setLeft(profile().hand === 'left');
    align();
    window.addEventListener('dm:hand', align);
    return () => window.removeEventListener('dm:hand', align);
  }, []);
  useEffect(() => {
    const row = rail.current;
    const cursor = position?.bar ?? index;
    if (!row || row.scrollWidth <= row.clientWidth) return;
    const button = row.children[cursor] as HTMLElement | undefined;
    if (!button) return;
    const edges = row.getBoundingClientRect(),
      item = button.getBoundingClientRect();
    if (item.x < edges.x + 5) row.scrollLeft += item.x - edges.x - 5;
    else if (item.right > edges.right - 5) row.scrollLeft += item.right - edges.right + 5;
  }, [index, position?.bar, bars.length]);
  function change(next: HarmonyDraft, pick = index, batch?: 'title' | 'bpm') {
    if (batch !== 'title') stop();
    project.clear();
    dispatch({ type: 'update', draft: next, index: pick, batch });
  }
  function patch(changes: Partial<HarmonyDraft>, batch?: 'title' | 'bpm') {
    change({ ...draft, ...changes }, index, batch);
  }
  function edit(action: BarAction) {
    const next = editBar(editor, action);
    change(next.draft, next.index);
  }
  function pickBar(n: number) {
    if (position?.kind === 'one') stop();
    dispatch({ type: 'pick', index: n });
  }
  function history(type: 'undo' | 'redo') {
    stop();
    project.clear();
    dispatch({ type });
  }

  return (
    <div className="dm-school hy-lab">
      <header className="dm-band dark grain">
        <div className="wrap">
          <div>
            <p className="dm-tag">Аккорды и ступени</p>
            <h1>
              Мастерская <em>гармонии</em>
            </h1>
            <p>Соберите партию по тактам. Послушайте, как меняется бас, и найдите удобные формы для гитары.</p>
          </div>
          <TonicMark names={[scale[0].note, scale[2].note, scale[4].note]} />
        </div>
      </header>
      <div className="wrap hy-desk">
        <section aria-label="Тональность и размер" className="hy-key">
          <div className="hy-transpose">
            <span className="hy-label">Тоника</span>
            <div>
              <button type="button" aria-label="На полутон ниже" onClick={() => change(transpose(draft, -1))}>
                −
              </button>
              <select
                aria-label="Тоника"
                value={tonic}
                onChange={(e) => patch({ tonic: Number(e.target.value) })}
              >
                {seq(12).map((i) => {
                  const key = tonicName(i, mode);
                  return (
                    <option key={i} value={i}>
                      {key} · {russian(key)}
                    </option>
                  );
                })}
              </select>
              <button type="button" aria-label="На полутон выше" onClick={() => change(transpose(draft, 1))}>
                +
              </button>
            </div>
          </div>
          <label>
            <span className="hy-label">Лад</span>
            <select aria-label="Лад" value={mode} onChange={(e) => patch({ mode: e.target.value as Mode })}>
              {Object.entries(modes).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="hy-label">Каподастр</span>
            <select
              aria-label="Каподастр"
              value={capo}
              onChange={(e) => patch({ capo: Number(e.target.value) })}
            >
              {seq(13).map((i) => (
                <option value={i} key={i}>
                  {capText(i)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="hy-label">Размер</span>
            <select
              aria-label="Размер"
              value={meter}
              onChange={(e) => patch({ meter: e.target.value as Meter })}
            >
              {Object.keys(meters).map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
        </section>

        <section className="hy-timeline dark" aria-labelledby="hy-score-title">
          <div className="hy-head">
            <h2 id="hy-score-title">Последовательность</h2>
            <span className="dm-tag">
              {keyTitle(tonic, mode)} · {totalSeconds.toLocaleString('ru-RU', { maximumFractionDigits: 1 })} с
            </span>
          </div>
          <div className="hy-bars" role="group" aria-label="Такты" ref={rail}>
            {progression.bars.map((item, n) => (
              <button
                key={n}
                type="button"
                onClick={() => pickBar(n)}
                className="hy-bar"
                aria-pressed={index === n}
                data-playing={(position?.bar === n && !position.loading) || undefined}
              >
                <span>
                  <small>
                    <span className="hy-sr">Такт </span>
                    {number(n)}
                  </small>{' '}
                  <small>{item.roman}</small>
                </span>{' '}
                <strong>
                  <ChordName name={item.name} />
                </strong>{' '}
                {capo !== 0 && <small>Форма {item.form}</small>}
                <i aria-hidden="true">
                  {seq(pulses).map((k) => (
                    <b
                      key={k}
                      data-beat={(position?.bar === n && position.beat === k && !position.loading) || undefined}
                    />
                  ))}
                </i>
              </button>
            ))}
            {!full && (
              <button type="button" className="hy-more" onClick={() => edit('add')} aria-label="Добавить такт">
                <span>+</span>Такт
              </button>
            )}
          </div>
          <div className="hy-controls">
            <button
              type="button"
              className="btn hy-play"
              onClick={() => (position?.kind === 'all' ? stop() : void transport.play(progression))}
            >
              <span aria-hidden="true">{position?.kind === 'all' ? '■' : '▶'}</span>
              {position?.kind === 'all' ? 'Стоп' : 'Слушать всё'}
            </button>
            <Tempo value={bpm} choose={(n) => patch({ bpm: n }, 'bpm')} />
            <select
              aria-label="Как играть"
              value={transport.pattern}
              onChange={(e) => {
                stop();
                transport.setPattern(e.target.value as Pattern);
              }}
            >
              {Object.entries(patterns).map(([id, label]) => (
                <option value={id} key={id}>
                  {label}
                </option>
              ))}
            </select>
            <label>
              <input
                type="checkbox"
                checked={transport.loop}
                onChange={(e) => {
                  stop();
                  transport.setLoop(e.target.checked);
                }}
              />
              Повтор
            </label>
            <label>
              <input
                type="checkbox"
                checked={transport.click}
                onChange={(e) => {
                  stop();
                  transport.setClick(e.target.checked);
                }}
              />
              Клик
            </label>
            <label className="hy-level">
              Звук
              <input
                type="range"
                aria-label="Громкость"
                min={0}
                max={100}
                value={transport.volume}
                onChange={(e) => transport.setVolume(Number(e.target.value))}
              />
            </label>
          </div>
          <div className="hy-time">
            <span role="status">
              {position?.loading
                ? 'Готовим звук…'
                : position
                  ? 'Звучит такт ' + (position.bar + 1) + ' · ' + progression.bars[position.bar]?.name
                  : 'Выберите такт и измените его ниже.'}
            </span>
            <span>{meter === '6/8' ? 'Два клика по три восьмые' : 'Клик по четвертям'}. BPM в четвертях.</span>
          </div>
          {transport.error && (
            <p className="hy-sound-error" role="alert">
              {transport.error}
            </p>
          )}
        </section>

        <div className="hy-actions">
          <div className="dm-options" role="group" aria-label="Редактирование такта">
            <strong>
              Такт {index + 1} из {bars.length}
            </strong>
            <button type="button" className="hy-quick" disabled={full} onClick={() => edit('add')}>
              Добавить такт
            </button>
            <button
              type="button"
              aria-label="Передвинуть такт влево"
              onClick={() => edit('before')}
              disabled={index === 0}
            >
              ←
            </button>
            <button
              type="button"
              aria-label="Передвинуть такт вправо"
              onClick={() => edit('after')}
              disabled={index === last}
            >
              →
            </button>
            <button type="button" disabled={full} onClick={() => edit('copy')}>
              Копировать
            </button>
            <button type="button" disabled={last === 0} onClick={() => edit('remove')}>
              Удалить
            </button>
          </div>
          <div className="dm-options">
            <button type="button" disabled={!editor.past.length} onClick={() => history('undo')}>
              Отменить
            </button>
            <button type="button" disabled={!editor.future.length} onClick={() => history('redo')}>
              Вернуть
            </button>
          </div>
          {full && <span className="dm-caption">Достигнут предел в {maxBars} такта.</span>}
        </div>

        <div className="hy-editor">
          <section className="hy-build" aria-labelledby="hy-build-title">
            <div className="hy-head">
              <h2 id="hy-build-title">Аккорд такта {index + 1}</h2>
              <div className="dm-options" role="group" aria-label="Состав аккорда">
                {[false, true].map((seventh) => (
                  <button
                    key={String(seventh)}
                    type="button"
                    aria-pressed={bar.seventh === seventh}
                    onClick={() => {
                      if (bar.seventh !== seventh) edit(barOf(bar.degree, seventh, Math.min(bar.inversion, 2)));
                    }}
                  >
                    {seventh ? 'Септаккорд' : 'Трезвучие'}
                  </button>
                ))}
              </div>
            </div>
            <div
              className="hy-palette"
              data-wide={palette.some((c) => c.name.length > 6) || undefined}
              role="group"
              aria-label="Аккорды по ступеням"
            >
              {palette.map((c, i) => (
                <button
                  type="button"
                  aria-pressed={bar.degree === i + 1}

                  key={i}
                  onClick={() => {
                    if (i + 1 !== bar.degree) edit(barOf(i + 1, bar.seventh));
                  }}
                >
                  <span className="hy-sr">Ступень {i + 1} </span>
                  <small>{c.roman}</small> <strong>{c.name}</strong>
                </button>
              ))}
            </div>
            <div className="hy-tones">
              <div className="hy-head">
                <strong>{info.kind}</strong>
                <span>{info.indices.map((i) => romans[i]).join(' + ')}</span>
              </div>
              <ol aria-label="Ступени тональности">
                {scale.map((t, i) => (
                  <li key={i} data-active={info.indices.includes(i) || undefined}>
                    <small>{i + 1}</small>
                    <b>{t.note}</b>
                  </li>
                ))}
              </ol>
              <p>
                Берём через ступень <strong>{current.notes.join(' · ')}</strong>. От основного тона в полутонах{' '}
                <strong>{info.intervals.join(' · ')}</strong>.
              </p>
            </div>
            <label className="hy-bass">
              <span className="hy-label">Обращение и бас</span>
              <select
                aria-label="Обращение и бас"
                value={bar.inversion}
                onChange={(e) => edit({ ...bar, inversion: Number(e.target.value), shape: 0 })}
              >
                {info.chord.map((tone, i) => (
                  <option key={i} value={i}>
                    {inversions[i]} · {tone.note} в басу
                  </option>
                ))}
              </select>
            </label>
            <p className="hy-desc">
              <strong>{role}.</strong> {why}
            </p>
            <p className="hy-desc">
              {bar.inversion === 0
                ? 'Внизу основной тон ' +
                  current.notes[0] +
                  '. Выберите обращение, чтобы поменять бас, сохранив состав.'
                : 'За косой чертой указан бас ' +
                  current.notes[bar.inversion] +
                  '. Это ' +
                  bassRoles[bar.inversion].toLowerCase() +
                  ' аккорда. Его основной тон остаётся ' +
                  current.notes[0] +
                  '.'}
            </p>
          </section>
          <section className="hy-shape" aria-labelledby="hy-shape-title">
            <div className="hy-head">
              <div>
                <span className="dm-tag">Звучит</span>
                <h2 id="hy-shape-title">{current.name}</h2>
              </div>
              <button
                className="btn ink"
                type="button"
                onClick={() => (position?.kind === 'one' ? stop() : void transport.play(progression, index))}
              >
                {position?.kind === 'one' ? 'Стоп' : 'Слушать аккорд'}
              </button>
            </div>
            <div className="hy-grip">
              <ChordDiagram bar={current} grip={info.shape} left={left} />
              <div>
                <p className="hy-label">Форма {current.form}</p>
                <p className="hy-code">{shapeText(current.frets)}</p>
                <p className="dm-caption">
                  {capo ? 'Считайте от каподастра на ладу ' + capo + '.' : 'Без каподастра.'} От шестой струны к
                  первой.
                </p>
                <p className="dm-caption">
                  {info.shape.barre
                    ? 'Один номер на нескольких струнах означает баррэ.'
                    : 'Эта форма без баррэ.'}
                </p>
                <button type="button" className="dm-under" aria-pressed={left} onClick={() => setHand(!left)}>
                  {left ? 'Вернуть схему' : 'Отразить схему'}
                </button>
              </div>
            </div>
            <div className="dm-options hy-variants" role="group" aria-label="Варианты аппликатуры">
              {info.options.map((option, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={'Форма № ' + (i + 1) + ' ' + shapeText(option.frets)}
                  aria-pressed={bar.shape === i}
                  onClick={() => edit({ ...bar, shape: i })}
                >
                  <b>№ {i + 1}</b> <span>{shapeText(option.frets)}</span>
                </button>
              ))}
            </div>
            <p className="dm-caption">
              Кружок сверху — открытая струна, крестик — пропустить. Цифры в точках обозначают пальцы от
              указательного до мизинца.
            </p>
          </section>
        </div>

        <section className="hy-guide" aria-label="Как сыграть последовательность">
          <Relation project={progression} index={index} draft={draft} edit={edit} />
          <div className="hy-capo">
            <span className="dm-tag">Перенос тональности</span>
            <h3>{keyTitle(tonic, mode)}</h3>
            <p>
              Кнопки «−» и «+» у тоники сдвигают всю партию на полутон. При смене каподастра тональность
              сохраняется, меняются формы и регистр.
            </p>
            <p>
              Сейчас играйте формами из тональности <strong>{keyTitle(wrap(tonic - capo), mode)}</strong>.
            </p>
            <div className="dm-options" role="group" aria-label="Подбор положения каподастра">
              {candidates.slice(0, 3).map((option) => (
                <button
                  type="button"
                  key={option.capo}
                  aria-pressed={capo === option.capo}
                  onClick={() => patch({ capo: option.capo })}
                >
                  <strong>{capText(option.capo)}</strong>
                  <span>
                    С баррэ {option.barres} из {bars.length}
                  </span>
                </button>
              ))}
            </div>
            <p className="dm-caption">
              Три варианта с учётом высоты позиции, числа пальцев и баррэ. Проверьте удобство переходов на своей
              гитаре.
            </p>
          </div>
        </section>
        <details className="hy-help">
          <summary>Как читать обозначения и услышать функцию аккорда</summary>
          <p>
            Ступень — номер звука гаммы от тоники. Буквы C, D, E, F, G, A, B обозначают до, ре, ми, фа, соль,
            ля, си. Знак ♯ повышает звук на полутон, ♭ понижает. В некоторых тональностях встречаются два знака
            подряд.
          </p>
          <p>
            Римская цифра указывает ступень в выбранном ладу. Заглавная обозначает большую терцию, строчная
            малую. Знак ° означает уменьшённый аккорд, + увеличенный. У полууменьшённого септаккорда стоит ø7.
            Числа в кружках на схеме гитары относятся к пальцам.
          </p>
          <p>
            Трезвучие складывается из основного тона, терции и квинты. Добавьте следующую терцию и получится
            септаккорд. У maj7 между основным тоном и септимой 11 полутонов, у 7 и m7 их 10, у dim7 их 9.
          </p>
          <p>
            Функция описывает роль аккорда в конкретной фразе. Здесь даны возможные роли. Закончите оборот на V
            и затем добавьте I. Пропойте последний шаг баса и сравните ощущение завершённости.
          </p>
          <p>
            В каждом такте один аккорд. При смене ступени он возвращается к основному виду. Если убрать септиму
            из третьего обращения, останется квинта в басу. Когда меняется лад, мастерская строит аккорды на тех
            же ступенях по новой гамме.
          </p>
        </details>

        <section className="hy-project" aria-labelledby="hy-project-title">
          <div className="hy-head">
            <h2 id="hy-project-title">Моя работа</h2>
            <span className="dm-tag">{project.dirty ? 'Не сохранено' : 'Сохранено'}</span>
          </div>
          <label className="hy-name">
            <span className="hy-label">Название</span>
            <input
              type="text"
              maxLength={titleLimit}
              value={draft.title}
              onChange={(e) => patch({ title: e.target.value }, 'title')}
            />
          </label>
          <div className="dm-options">
            <button type="button" className="btn" onClick={project.save} disabled={project.changed}>
              Сохранить
            </button>
            <button
              type="button"
              onClick={() => {
                stop();
                project.openLocal();
              }}
              disabled={!project.saved && !project.changed}
            >
              Открыть сохранённое
            </button>
            <button type="button" onClick={project.download}>
              Скачать JSON
            </button>
            <button type="button" onClick={() => file.current?.click()}>
              Импорт JSON
            </button>
            <a className="dm-under" href="/school/studio/?from=harmony">
              В студию с сохранённой работой ↗
            </a>
            <input
              type="file"
              accept=".json,application/json"
              aria-label="Файл гармонии"
              hidden
              ref={file}
              onChange={(e) => {
                const upload = e.target.files?.[0];
                e.target.value = '';
                if (upload) void project.upload(upload, stop);
              }}
            />
            <button
              type="button"
              onClick={() => {
                stop();
                window.print();
              }}
            >
              Печать
            </button>
          </div>
          <p className="dm-caption">
            В браузере хранится одна работа. Сохранение заменяет её и добавляет запись в дневник. Для нескольких
            версий или другого устройства скачайте отдельные файлы JSON.
          </p>
          {project.changed && (
            <p role="alert" className="dm-fault">
              Локальная копия изменилась в другой вкладке. Скачайте свой JSON и откройте сохранённое для сверки.
              Отмена вернёт предыдущие такты.
            </p>
          )}
          {project.issue && (
            <p role="alert" className="dm-fault">
              {project.issue}
            </p>
          )}
          <p role="status" className="hy-notice">
            {project.notice}
          </p>
        </section>
        <section className="hy-examples" aria-labelledby="hy-examples-title">
          <h2 id="hy-examples-title">Обороты для практики</h2>
          <div>
            <select
              aria-label="Учебный пример"
              value={example}
              onChange={(e) => selectExample(Number(e.target.value))}
            >
              {studies.map((study, i) => (
                <option key={i} value={i}>
                  {study.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn ink"
              onClick={() => {
                change(studies[example], 0);
                document.getElementById('hy-score-title')?.scrollIntoView({ block: 'start' });
              }}
            >
              Открыть пример
            </button>
          </div>
          <p>{studyTips[example]}</p>
          <p className="dm-caption">
            Пример заменит такты в редакторе. Нажмите «Отменить», чтобы вернуться. Сохранённая работа останется
            на устройстве.
          </p>
        </section>
      </div>
      <ChordSheet project={progression} />
    </div>
  );
}
