import React from 'react';
import { describeReading } from '../../src/school/access/notation';
import { QR } from '../../src/school/teacher/QR';
import { renderToStaticMarkup } from 'react-dom/server';
import type { LineDrawing } from '../../src/academy/model';
import { topics, type Card } from './cards';
import { earPacket } from '../../src/data/ear-packet';

const colours = ['#252728', '#2444b6', '#ab3309', '#e8ecfd', '#ffe4ce', '#f3f1e9', 'none', '#fff', '#96958d'];

function Measure({ notes }: { notes: LineDrawing }) {
  const description = notes.reading && describeReading(notes.reading);
  const label = description ? [description.intro, ...description.lines].join(' ') : notes.alt;
  return (
    <figure className="measure">
      <label className="screen enlarge">
        <input type="checkbox" />
        Увеличить ноты
      </label>
      <div className="staff-scroll" role="region" tabIndex={0} aria-label="Нотный стан">
        <svg className="study-drawing" viewBox="0 0 660 158" role="img" aria-label={label}>
          {notes.paths.map(([d, s, f = 6, w = 2], i) => (
            <path
              key={i}
              d={d}
              stroke={colours[s]}
              fill={colours[f]}
              strokeWidth={w}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          {notes.labels.map(([x, y, v, c = 0], i) => (
            <text
              key={i}
              x={x}
              y={Math.max(19, y)}
              fontSize={17}
              fontWeight={650}
              textAnchor="middle"
              fill={colours[c]}
            >
              {v}
            </text>
          ))}
        </svg>
      </div>
      <figcaption>Такт В · Для гитары ноты пишут на октаву выше, чем они звучат.</figcaption>
      <details className="screen" data-dm-description="">
        <summary>Прочитать ноты словами</summary>
        <p>{description?.intro ?? notes.alt}</p>
        {description && (
          <ol>
            {description.lines.map((line, index) => (
              <li key={index}>
                <p>{line}</p>
              </li>
            ))}
          </ol>
        )}
      </details>
    </figure>
  );
}

function Recording({ file, label, no, api }: { file: string; label: string; no: string; api?: string }) {
  return (
    <div className="recording">
      <span>{label}</span>
      <audio
        controls
        preload="none"
        aria-label={label + ' · задание ' + no}
        src={api ? undefined : file}
        data-track={api}
      />
      {api && (
        <button type="button" data-retry="" hidden>
          Загрузить снова
        </button>
      )}
      <a
        href={api ? undefined : file}
        download={file.slice(6)}
        hidden={!!api}
        aria-label={'Скачать WAV · ' + label + ', задание ' + no}
      >
        WAV ↓
      </a>
    </div>
  );
}

function Explanation({ card: c, online, print }: { card: Card; online?: boolean; print?: boolean }) {
  return (
    <React.Fragment>
      <div className="explain">
        <b>Ответ · {c.correct}</b>
        <p>{c.why}</p>
      </div>
      <section className="practice">
        <p className="index">Ещё один шаг</p>
        <h3>{c.more.title}</h3>
        <p>{c.more.action}</p>
        {c.tick && !print && (
          <div className="screen">
            <Recording
              file={c.tick}
              api={online ? c.clips[0].api + '?click=1' : undefined}
              no={c.no}
              label="С метрономом"
            />
          </div>
        )}
        <p className="check">
          <b>Самопроверка</b> · {c.more.check}
        </p>
      </section>
    </React.Fragment>
  );
}

function Lesson({ card: c, online }: { card: Card; online: boolean }) {
  const t = c.table;
  return (
    <article
      id={'n' + c.no}
      data-book={c.id}
      data-topic={c.topic}
      data-answer={c.answer}
      data-no={c.no}
      aria-labelledby={'q' + c.no}
    >
      <div className="print-label">
        <QR
          url={'https://denispopkov.github.io/double-marker' + earPacket.route + '#n' + c.no}
          label="К записи"
        />
        <b>Двойная метка</b> · Проверка на слух <strong className="key"> / Ответы</strong>
        <strong className="task"> / Лист ученика</strong>
        <div className="byline task">Имя ____________________________________ Дата _________________</div>
      </div>
      <header className="headline">
        <div className="index">
          <span>№ {c.no}</span> {c.topic}
        </div>
        <button type="button" data-mark="" aria-pressed="false" className="mark js">
          + В подборку
        </button>
      </header>
      <h2 tabIndex={-1} id={'q' + c.no}>
        {c.title}
      </h2>
      <p className="source">
        {c.id.toUpperCase()} · {c.book} · Глава {c.chapter}, с. {c.chapterStart} · Задание на с. {c.page}
      </p>
      {c.intro && <p className="intro">{c.intro}</p>}
      {t && (
        <table>
          <caption>{t.name}</caption>
          <thead>
            <tr>
              {t.cols.map((a) => (
                <th key={a} scope="col">
                  {a}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.rows.map((row, i) => (
              <tr key={i}>
                {row.map((s, j) => (
                  <td key={j}>{s}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="ask">{c.ask}</p>
      {c.drawing && <Measure notes={c.drawing} />}
      <div className="sound screen">
        {c.clips.map((clip) => (
          <Recording
            key={clip.name}
            label={clip.label}
            file={clip.file}
            api={online ? clip.api : undefined}
            no={c.no}
          />
        ))}
      </div>
      <p className="file-list">
        Звук · {c.clips.map((a) => a.file).join('  /  ')}
        {c.tick && <span className="key"> · {c.tick}</span>}
      </p>
      {c.clue && (
        <>
          <details className="screen hint">
            <summary>На что обратить внимание</summary>
            <p>{c.clue}</p>
          </details>
          <p className="print-clue">{c.clue}</p>
        </>
      )}
      <div className="choices" role="group" aria-label="Варианты ответа">
        {c.choices.map((answer, n) => (
          <button key={answer} disabled type="button" aria-pressed="false" data-option={n}>
            <i>{'АБВГДЕ'[n]}</i> <span>{answer}</span>
          </button>
        ))}
      </div>
      <p className="message js" role="status"></p>
      <div className="writing task">
        <p>Мой ответ</p>
        <p>Как я это услышал</p>
        <div />
        <div />
        <div />
      </div>
      <details className="solution screen">
        <summary>Ответ и упражнение на гитаре</summary>
        <Explanation card={c} online={online} />
        <details className="notes">
          <summary>Какие звуки прозвучали</summary>
          {c.clips.map((clip) => (
            <div key={clip.name}>
              <h4>{clip.label}</h4>
              {clip.lines.map((line, i) => (
                <div key={i}>
                  {clip.lines.length > 1 && <b>Голос {i + 1}</b>}
                  <ol>
                    {line.map((e, k) => (
                      <li key={k}>{e}</li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          ))}
        </details>
      </details>
      <div className="paper-answer key">
        <Explanation card={c} print />
        {!c.table && (
          <div className="printed-trace">
            <h4>Порядок звуков и пауз</h4>
            {c.clips[0].lines.map((events, row) => (
              <ol key={row}>
                {events.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ol>
            ))}
          </div>
        )}
      </div>
      <footer>
        <a
          className="reader"
          href={online ? c.link : 'https://denispopkov.github.io/double-marker' + c.link}
          target="_blank"
          rel="noreferrer"
        >
          В учебник <span>{online ? '↗' : '· нужна сеть ↗'}</span>
        </a>
        <button type="button" className="js retry">
          Пройти заново
        </button>
      </footer>
    </article>
  );
}

function Companion({ cards }: { cards: Card[] }) {
  const books = new Map(cards.map((c) => [c.id, c.book]));
  return (
    <aside className="js" aria-label="Подбор заданий">
      <details id="filters" open>
        <summary>Выбор заданий</summary>
        <div className="fields">
          <label>
            Навык
            <select id="topic">
              <option value="">Все навыки</option>
              {topics.map((t) => (
                <option key={t} value={t}>
                  {t} · {cards.filter((c) => c.topic === t).length}
                </option>
              ))}
            </select>
          </label>
          <label>
            Издание
            <select id="book">
              <option value="">Все книги</option>
              {[...books].map(([id, title]) => (
                <option value={id} key={id}>
                  {id.toUpperCase()} · {title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Поиск
            <input
              id="search"
              type="search"
              autoComplete="off"
              placeholder="Номер, тема или глава"
              maxLength={95}
            />
          </label>
          <label>
            Показывать
            <select id="mode">
              <option value="">Все задания</option>
              <option value="unseen">Без ответа</option>
              <option value="missed">Для повторения</option>
              <option value="saved">В подборке</option>
            </select>
          </label>
          <div className="subrow">
            <button type="button" id="reset">
              Сбросить фильтры
            </button>
            <output id="count" />
          </div>
        </div>
      </details>
      <details className="teacher" id="teacher">
        <summary>
          Подборка и печать <span id="size">0</span>
        </summary>
        <div className="fields">
          <p>
            Добавьте задания по одному или сразу все найденные. Если подборка пуста, напечатается открытое
            задание.
          </p>
          <button type="button" id="saveAll">
            Добавить найденные
          </button>
          <button type="button" id="clear">
            Очистить подборку
          </button>
          <p id="list" role="region" aria-label="Номера выбранных заданий" tabIndex={0}></p>
          <label id="selection" hidden>
            Ссылка на задания
            <input id="address" type="text" readOnly autoComplete="off" aria-describedby="address-info" />
            <span id="address-info">
              Скопируйте адрес, чтобы открыть подборку на сайте. В ссылке только номера заданий.
            </span>
          </label>
          <button type="button" id="print">
            Листы ученика
          </button>
          <button type="button" id="keys">
            Ответы и разборы
          </button>
          <p>Оба комплекта идут в порядке номеров. На каждом листе указаны имена файлов в папке audio.</p>
        </div>
      </details>
      <p className="score" role="status" id="score"></p>
      <p className="local">Результат учитывает первую попытку. Ответы сохраняются до перезагрузки.</p>
    </aside>
  );
}

export function pageBody(cards: Card[], mark?: string) {
  const online = !mark;
  return renderToStaticMarkup(
    <div id="ear-pack" className={online ? 'online' : 'archive'}>
      {!online && (
        <a className="skip js" href="#deck">
          К заданию ↓
        </a>
      )}
      <header className="banner">
        <div className="mast frame">
          {online ? (
            <a href="/school/ear/">← Слуховой практикум</a>
          ) : (
            <div className="brand">
              <img src={mark} width="38" height="41" alt="" /> Двойная метка
            </div>
          )}
          <span>
            {earPacket.tasks} заданий · {earPacket.books} книги
          </span>
        </div>
        <div className="caption frame">
          <h1>
            Проверка <em>на слух</em>
          </h1>
          <p>
            Послушайте, выберите ответ и повторите опыт на гитаре.{' '}
            {online ? (
              <a href={earPacket.file} download>
                Скачать всё для занятий без сети ↓
              </a>
            ) : (
              'Записи открываются без интернета.'
            )}
          </p>
        </div>
      </header>
      <div className="frame work">
        <Companion cards={cards} />
        <section id="deck" aria-label="Упражнения">
          <noscript>
            <p>
              {online
                ? 'Для прослушивания на сайте включите JavaScript или скачайте ZIP со всеми записями. Вопросы и ответы доступны ниже.'
                : 'Слушайте записи и сверяйтесь с разбором под каждым вопросом. Для подбора и печати ответов включите JavaScript.'}
            </p>
          </noscript>
          <nav className="js browse" aria-label="Переход между заданиями">
            <button type="button" id="prev" aria-label="Предыдущее задание">
              ←
            </button>
            <select id="go" aria-label="Перейти к заданию"></select>
            <button type="button" id="next" aria-label="Следующее задание">
              →
            </button>
            <button type="button" id="draw">
              Случайное
            </button>
          </nav>
          <div id="empty" hidden>
            <h2>Здесь пока пусто</h2>
            <p>Измените условия или вернитесь ко всем заданиям.</p>
            <button type="button">Все задания</button>
          </div>
          <div id="lessons">
            {cards.map((card) => (
              <Lesson key={card.ref} card={card} online={online} />
            ))}
          </div>
          <div className="sound-options js">
            <label>
              Скорость{' '}
              <select id="speed">
                <option value="1">Обычная</option>
                <option value="0.85">85 %</option>
                <option value="0.75">75 %</option>
              </select>
            </label>
            <label>
              <input type="checkbox" id="loop" /> Повторять запись
            </label>
            <button type="button" id="more">
              Дальше →
            </button>
          </div>
          <p className="screen note">
            Сначала слушайте в обычном темпе. Замедление помогает разобрать ритм, но может изменить тембр. Если
            запись не звучит, откройте её по ссылке WAV.
          </p>
          <section className="screen complete-files" aria-labelledby="packet-title">
            <h2 id="packet-title">Все задания на бумаге</h2>
            <p>
              Номер страницы совпадает с номером карточки. Нажмите на QR-код в PDF или наведите камеру на код на
              бумаге, чтобы открыть запись на сайте.
            </p>
            <div>
              <a href={online ? earPacket.sheets : 'student.pdf'} download>
                Листы ученика · PDF ↓
              </a>
              <a href={online ? earPacket.answers : 'answers.pdf'} download>
                Ответы и разборы · PDF ↓
              </a>
            </div>
            <p>
              Поля для имени, даты, ответа и заметок можно заполнить в программе для чтения PDF. Сохраните свою
              копию.
            </p>
          </section>
        </section>
      </div>
    </div>,
  );
}
