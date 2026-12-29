import { degreeAudio } from './degrees';
import { studyFetch } from '../lib/host';
import { useEffect, useMemo, useState } from 'react';
import { useAudio } from '../school/drills/audio';
import { reportTool } from '../school/tool-report';
import { readLocal, storeLocal } from '../school/local';
import { note, pitch } from '../academy/model';
import { array, toPhrase } from '../score/model';
import { sendScore, sendToListener } from '../score/transfer';
import { phraseBuffer } from '../music/sequence';
import { PaperTab } from './display';
import {
  choiceAt,
  topics,
  verdict,
  voice,
  makeTrial,
  singleton,
  sheet,
  type Trial,
  type Topic,
} from './hearing';
import nylon from '../../server/press/instruments/nylon/55.pcm?url';
import clean from '../../server/press/instruments/electric/55.pcm?url';
import direct from '../../server/press/instruments/direct/55.pcm?url';
import './perform.css';
import './ear.css';
const errorsKey = 'dm.ear.queue.v1';
type Ticket = Pick<Trial, 'level' | 'topic' | 'id'>;
const identifier = ({ topic, level, id }: Ticket) => [topic, level, id].join('-');
const newId = () => Math.floor(1e7 * Math.random()) + 1;
function saved() {
  const x = readLocal<Ticket[]>(errorsKey, []);
  return Array.isArray(x)
    ? x
        .filter(
          (t) =>
            t &&
            Object.hasOwn(topics, t.topic) &&
            Number.isInteger(t.id) &&
            t.id > 0 &&
            t.id <= 1e7 &&
            [0, 1, 2].includes(t.level),
        )
        .slice(-32)
    : [];
}
async function timbres() {
  return Promise.all(
    [nylon, clean, direct].map(async (url) => {
      const r = await studyFetch(url);
      if (!r.ok) throw Error();
      const a = new DataView(await r.arrayBuffer());
      if (a.byteLength < 110000 || a.byteLength > 300000) throw Error();
      return Float32Array.from(
        { length: Math.floor(a.byteLength / 2) },
        (_, i) => a.getInt16(i * 2, true) / 32768,
      );
    }),
  );
}
const levels = ['Знакомство', 'Практика', 'Испытание'];
const kinds = Object.keys(topics) as Topic[];
export function Ear() {
  const [q, ask] = useState(() => makeTrial('pitch', 0, 444)),
    [entry, write] = useState<number[]>([]),
    [checked, evaluate] = useState(false),
    [played, listen] = useState(false),
    [bpm, speed] = useState(76);
  const [bank, load] = useState<Float32Array[]>([]),
    [err, warn] = useState(''),
    [queue, remember] = useState<Ticket[]>([]),
    [scores, post] = useState<number[]>([]);
  const [wire, onWire] = useState(1),
    [fret, onFret] = useState(0),
    [volume, adjust] = useState(65);
  const audio = useAudio(volume),
    kind = q.topic;
  const result = useMemo(() => verdict(q, entry), [q, entry]),
    paper = useMemo(() => sheet(q, bpm), [q, bpm]);
  const part = paper.tracks[0].bars[0].length > 0;
  const isBeat = kind === 'pulse',
    isFind = kind === 'find',
    isSingle = singleton(q),
    complete = isBeat ? !!entry.length : entry.length === q.answer.length;
  const good = checked && result.score === 100;
  const blocked = kind === 'bank' && !bank.length;
  function change(topic: Topic, level = q.level, id = newId()) {
    audio.stop();
    write([]);
    evaluate(false);
    listen(false);
    warn('');
    ask(makeTrial(topic, level, id));
    history.replaceState(null, '', '?mode=' + topic + '&level=' + level + '&seed=' + id);
  }
  useEffect(() => {
    const params = new URLSearchParams(location.search),
      mode = kinds.find((t) => t === params.get('mode')) ?? 'pitch',
      level = Number(params.get('level')),
      id = Number(params.get('seed'));
    change(
      mode,
      [0, 1, 2].includes(level) ? level : 0,
      Number.isInteger(id) && id > 0 && id <= 1e7 ? id : newId(),
    );
    remember(saved());
  }, []);
  useEffect(() => {
    if (kind !== 'bank' || bank.length) return;
    let live = true;
    timbres()
      .then((data) => {
        if (live) load(data);
      })
      .catch(() => {
        if (live)
          warn(
            'Не загрузились записанные тембры. Загрузите практикум заново, когда будет доступна локальная сеть.',
          );
      });
    return () => {
      live = false;
    };
  }, [kind, bank.length]);
  function sound(target: number[], label: string) {
    if (!target.length || blocked) return;
    void audio.play({
      label,
      render: (rate) => voice(q, target, rate, bpm, bank),
      start: () => {
        if (label === 'Задание') listen(true);
      },
    });
  }
  function preview(n: number) {
    void audio.play({
      label: 'Звук',
      render: (rate) => phraseBuffer([{ start: 0, length: 0.7, notes: [n] }], 0.75, rate),
    });
  }
  function add(i: number) {
    if (checked) return;
    warn('');
    if (i < 0) {
      warn('Эта высота за пределами задания. Доступный ряд · ' + q.names.join(' '));
      return;
    }
    if (isBeat) {
      write(entry.includes(i) ? entry.filter((x) => x !== i) : [...entry, i].sort((a, b) => a - b));
      return;
    }
    if (isSingle) write([i]);
    else if (!complete) write([...entry, i]);
    if (isFind || kind === 'tune' || kind === 'progression') sound([i], 'Ответ');
  }
  function grade() {
    if (!complete || checked || !played) return;
    audio.stop();
    evaluate(true);
    post((s) => [...s, result.score].slice(-10));
    const ticket = { topic: q.topic, id: q.id, level: q.level };
    const copy = queue.filter((t) => identifier(t) !== identifier(ticket));
    if (result.score !== 100) copy.push(ticket);
    remember(copy.slice(-32));
    if (!storeLocal(errorsKey, copy.slice(-32))) warn('Не удалось сохранить повторение в этом браузере.');
    reportTool({
      tool: isBeat ? 'rhythm' : 'ear',
      exercise: topics[kind][0] + ' · ' + levels[q.level],
      detail: 'Задание ' + q.id + ' · ' + result.score + ' из 100',
      score: result.score,
      bpm: ['pulse', 'tune', 'find', 'progression', 'degree'].includes(kind) ? bpm : undefined,
    });
  }
  return (
    <div className="performance ear-lab">
      <header className="pf-head dark grain">
        <div className="wrap">
          <p className="eyebrow">Практика · {kinds.length} заданий на слух</p>
          <h1 className="display">
            Слуховой <em>практикум</em>
          </h1>
          <p className="lead">
            Послушайте пример, соберите свой ответ и сравните оба варианта. Задания с ошибками можно пройти
            заново.
          </p>
        </div>
      </header>
      <div className="wrap ear-wrap">
        <div className="ear-tabs" aria-label="Что тренируем" role="group">
          {kinds.map((key) => (
            <button
              type="button"
              key={key}
              aria-pressed={key === kind}
              onClick={() => {
                change(key);
                post([]);
              }}
            >
              {topics[key][0]}
            </button>
          ))}
        </div>
        <div className="ear-main">
          <section>
            <div className="pf-options">
              <label>
                Сложность
                <select
                  value={q.level}
                  onChange={(e) => {
                    change(kind, +e.target.value);
                    post([]);
                  }}
                >
                  {levels.map((l, i) => (
                    <option key={l} value={i}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
              {(!isSingle || q.centre) && (
                <label>
                  Темп · {bpm} уд/мин
                  <input
                    type="range"
                    min={45}
                    max={120}
                    value={bpm}
                    onChange={(e) => {
                      audio.stop();
                      speed(+e.target.value);
                    }}
                  />
                </label>
              )}
              <label>
                Громкость · {volume}%
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={volume}
                  onChange={(e) => adjust(+e.target.value)}
                />
              </label>
            </div>
            <h2 className="display subhead">{topics[kind][0]}</h2>
            <p className="lead">{q.prompt}</p>
            <div className="ear-player actions">
              <button
                type="button"
                className="btn mini"
                disabled={blocked}
                onClick={() => sound(q.answer, 'Задание')}
              >
                {blocked ? 'Загружаем щипки…' : played ? '▶ Ещё раз' : '▶ Послушать'}
              </button>
              {['pitch', 'tune', 'find'].includes(kind) && (
                <button type="button" className="btn mini line" onClick={() => preview(60)}>
                  Опора C4
                </button>
              )}
              {q.centre && (
                <button type="button" className="btn mini line" onClick={() => preview(q.centre!.root + 12)}>
                  Напомнить тонику
                </button>
              )}
              <button type="button" disabled={!audio.playing} className="btn mini line" onClick={audio.stop}>
                ■ Стоп
              </button>
              <span role="status">{audio.playing}</span>
            </div>
            {audio.fault && <p role="alert">{audio.fault}</p>}
            {isFind ? (
              <>
                <div className="pf-options">
                  <label>
                    Струна
                    <select disabled={checked} value={wire} onChange={(e) => onWire(+e.target.value)}>
                      {array(6).map((i) => (
                        <option value={i + 1} key={i}>
                          {i + 1} · {note(pitch(i + 1, 0))}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Лад
                    <select disabled={checked} value={fret} onChange={(e) => onFret(+e.target.value)}>
                      {array(23).map((i) => (
                        <option key={i}>{i}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="actions">
                  <button type="button" className="btn mini line" onClick={() => preview(pitch(wire, fret))}>
                    Проба · {note(pitch(wire, fret))}
                  </button>
                  <button
                    type="button"
                    className="btn mini ink"
                    disabled={checked || complete}
                    onClick={() => add(choiceAt(q, wire, fret))}
                  >
                    + Записать ноту
                  </button>
                </div>
              </>
            ) : (
              <div role="group" aria-label="Ответ" className={'ear-pick' + (isBeat ? ' beat' : '')}>
                {q.names.map((n, i) => (
                  <button
                    type="button"
                    key={i}
                    disabled={checked || (!isSingle && !isBeat && complete)}
                    aria-pressed={isBeat || isSingle ? entry.includes(i) : undefined}
                    className={
                      checked
                        ? isBeat && result.misses.includes(i + 1)
                          ? 'no'
                          : q.answer.includes(i)
                            ? 'yes'
                            : ''
                        : ''
                    }
                    aria-label={isBeat ? 'Шаг ' + (i + 1) + ' · ' + n : n}
                    onClick={() => add(i)}
                  >
                    {isBeat && <small>{i + 1}</small>}
                    {n}
                    {checked && isBeat && result.misses.includes(i + 1)
                      ? ' ×'
                      : checked && q.answer.includes(i)
                        ? ' ✓'
                        : ''}
                  </button>
                ))}
              </div>
            )}
            {!isSingle && !isBeat && (
              <ol className="ear-build">
                {q.answer.map((_, i) => (
                  <li key={i} className={checked ? (result.hits[i] ? 'yes' : 'no') : ''}>
                    {q.names[entry[i]] ?? '…'}
                    {checked ? (result.hits[i] ? ' ✓' : ' ×') : ''}
                  </li>
                ))}
              </ol>
            )}
            {!checked && (
              <div className="actions">
                <button type="button" className="btn mini ink" disabled={!played || !complete} onClick={grade}>
                  Проверить
                </button>
                <button
                  type="button"
                  className="btn mini line"
                  disabled={!entry.length}
                  onClick={() => sound(entry, 'Ответ')}
                >
                  Мой вариант
                </button>
                {!isSingle && !isBeat && (
                  <button
                    type="button"
                    className="btn mini line"
                    disabled={!entry.length}
                    onClick={() => write(entry.slice(0, -1))}
                  >
                    ↶ Убрать последнюю
                  </button>
                )}
                {!isSingle && (
                  <button
                    type="button"
                    className="btn mini line"
                    disabled={!entry.length}
                    onClick={() => write([])}
                  >
                    Очистить
                  </button>
                )}
              </div>
            )}
            {err && <p role="alert">{err}</p>}
            {checked && (
              <div className="ear-result">
                <h3 role="status">
                  {good ? 'Совпало' : 'Сравните'} · {result.score} из 100
                </h3>
                {!good && <p>Ваш ответ · {result.actual}</p>}
                <p>
                  <b>
                    {isBeat ? 'Номера шагов' : 'Ответ'} · {result.correct}
                  </b>
                </p>
                {!good && <p>Проверьте позиции {result.misses.join(', ')}.</p>}
                <p>{q.clue}</p>
                {part && <PaperTab p={toPhrase(paper, 0, 0)} position={-1} />}
                <div className="actions">
                  <button type="button" className="btn mini ink" onClick={() => change(kind)}>
                    Дальше →
                  </button>
                  {!good && (
                    <button type="button" className="btn mini line" onClick={() => sound(entry, 'Ответ')}>
                      Мой ответ
                    </button>
                  )}
                  {q.centre && (
                    <button
                      type="button"
                      className="btn mini line"
                      onClick={() =>
                        void audio.play({
                          label: 'На тон выше',
                          render: (rate) => degreeAudio(q.centre!, q.answer, bpm, rate, 2),
                        })
                      }
                    >
                      Те же ступени на тон выше
                    </button>
                  )}
                  {part && (
                    <button
                      type="button"
                      className="btn mini line"
                      onClick={() => {
                        if (!sendScore(paper)) warn('Хранилище вкладки недоступно.');
                      }}
                    >
                      Открыть ноты
                    </button>
                  )}
                  {isFind && (
                    <button
                      type="button"
                      className="btn mini line"
                      onClick={() => {
                        if (!sendToListener(paper, 0, 0)) warn('Не удалось передать упражнение.');
                      }}
                    >
                      Сыграть с микрофоном
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
          <aside>
            <h2>Опора для слуха</h2>
            <p>{topics[kind][2]}</p>
            {kind === 'bank' && (
              <p>
                Одиночные щипки FreePats · CC0. Настоящие записи классической и электрогитары. Окраска зависит
                от инструмента, микрофона и тракта.
              </p>
            )}
            {['fx', 'move'].includes(kind) && <p>Учебный синтез выделяет один признак приёма или обработки.</p>}
            {!isBeat && (
              <details>
                <summary>Прослушать варианты</summary>
                <div className="ear-list">
                  {q.names.map((n, i) => (
                    <button type="button" key={n} disabled={blocked} onClick={() => sound([i], n)}>
                      ▷ {n}
                    </button>
                  ))}
                </div>
              </details>
            )}
            <h3>Последние ответы · {scores.length}</h3>
            <p>{scores.length ? scores.join(' / ') : 'Здесь будут ваши баллы до смены задания.'}</p>
            <h3>К повторению · {queue.length}</h3>
            {queue.length ? (
              <div className="ear-list">
                {queue
                  .slice()
                  .reverse()
                  .slice(0, 5)
                  .map((t) => (
                    <button
                      type="button"
                      key={identifier(t)}
                      onClick={() => {
                        post([]);
                        change(t.topic, t.level, t.id);
                      }}
                    >
                      {topics[t.topic][0]} · №{t.id}
                    </button>
                  ))}
              </div>
            ) : (
              <p>Задания с ошибками сохраняются на этом устройстве. Правильный ответ убирает их из списка.</p>
            )}
            <a className="text-cta" href="/school/ear/cards/">
              117 заданий из книг ↗
            </a>
            <a className="text-cta" href="/school/drills/?mode=intervals">
              Интервалы и простукивание ↗
            </a>
          </aside>
        </div>
      </div>
    </div>
  );
}
