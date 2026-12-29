import { useState, useEffect, useRef } from 'react';
import { ApiError } from '../../lib/api';
import { studyFetch } from '../../lib/host';
import { Plate } from '../../academy/Figure';
import { Artwork } from './Artwork';
import { QR } from '../teacher/QR';
import { useWording } from '../orientation/useLeft';
import { describeTrace } from '../reader/trace';
import type { Material, Passage } from './data';
import { prepareVolume } from './data';
import { kinds, type Row } from './catalog';
import type { Textbook } from './model';
import { makeHTML, outside, saveHTML } from './offline';
import '../../academy/figure.css';
import './paper.css';

function Player({ media }: { media: NonNullable<Material['media']> }) {
  const [src, put] = useState(''),
    [busy, wait] = useState(false),
    [error, warn] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      if (src) URL.revokeObjectURL(src);
      else controller.current?.abort();
    },
    [src],
  );
  async function load() {
    const c = new AbortController();
    controller.current = c;
    wait(true);
    warn(false);
    try {
      const response = await studyFetch(media.url, {
        signal: c.signal,
        credentials: 'omit',
        mode: 'same-origin',
        redirect: 'error',
      });
      if (!response.ok) throw Error();
      const blob = await response.blob();
      if (!c.signal.aborted) put(URL.createObjectURL(blob));
    } catch {
      if (!c.signal.aborted) warn(true);
    } finally {
      if (!c.signal.aborted) wait(false);
    }
  }
  const Tag = media.type;
  return (
    <div data-screen>
      {src ? (
        <Tag src={src} controls playsInline aria-label={media.label} onError={() => warn(true)} />
      ) : (
        <button type="button" className="tv-link" disabled={busy} onClick={load}>
          {busy ? 'Загружаем…' : Tag === 'video' ? 'Открыть видео' : 'Открыть запись'}
        </button>
      )}
      {error && <p role="alert">Запись не открылась. Попробуйте ещё раз или перейдите к источнику.</p>}
    </div>
  );
}
function Body({ content, keys }: { content: Material; keys: boolean }) {
  const { row, chapter, word, lesson, media } = content;
  const w = useWording();
  const unit = chapter?.unit;
  const sheet = unit && row.leaf ? unit.sheets[row.leaf - 1] : undefined;
  const q = unit && row.quiz ? unit.tasks[row.quiz - 1] : undefined;
  const choices = lesson?.choices ?? q?.choices;
  return (
    <>
      {lesson && (
        <>
          <p className="tb-lead">{w(lesson.lead)}</p>
          {lesson.body.map((l, k) => (
            <p key={k}>{w(l)}</p>
          ))}
          {lesson.art && <Artwork art={lesson.art} spatial={['sound-08', 'harmony-01'].includes(lesson.id)} />}
          {lesson.figures && (
            <div className={lesson.video ? 'tb-dual' : ''}>
              {lesson.figures.map((fig, i) => (
                <Plate fig={fig} key={i} />
              ))}
            </div>
          )}
          <h4>Попробуйте</h4>
          <ol>
            {lesson.steps.map((l, k) => (
              <li key={k}>{w(l)}</li>
            ))}
          </ol>
          <p className="tb-task">
            <b>Что проверить</b>
            {w(lesson.mistake)}
          </p>
          <h4>Вопрос</h4>
          <p>{w(lesson.question)}</p>
        </>
      )}
      {word && (
        <>
          <p className="tb-lead">{w(word.brief)}</p>
          <p className="tb-task">
            <b>Пример</b>
            {w(word.example)}
          </p>
          <a href={outside + word.lesson.href} target="_blank" rel="noreferrer">
            {word.lesson.title} · {word.lesson.chapter} ↗
          </a>
        </>
      )}
      {unit && !sheet && !q && (
        <>
          {unit.prose.map((s, i) => (
            <p key={i} className={i === 0 ? 'tb-lead' : undefined}>
              {w(s)}
            </p>
          ))}
          <Plate fig={unit.figure} />
          <h4>Разбор</h4>
          <p>{w(unit.example)}</p>
          <p className="tb-task">
            <b>Практика</b>
            {w(unit.tryIt)}
          </p>
          {row.task && (
            <p>
              <b>Задание программы. </b>
              {w(row.task)}
            </p>
          )}
          {row.pass && (
            <p>
              <b>Критерий перехода. </b>
              {w(row.pass)}
            </p>
          )}
        </>
      )}
      {sheet && (
        <>
          <p className="tb-lead">{w(sheet.intro)}</p>
          {!sheet.blind && <Plate fig={sheet.figure} blank={sheet.blank} />}
          {!sheet.blind && sheet.walkthrough && <p>{w(sheet.walkthrough)}</p>}
          {!sheet.blind && sheet.second && <Plate fig={sheet.second} />}
          <p className="tb-task">
            <b>Самостоятельная работа</b>
            {w(sheet.ask)}
          </p>
          {sheet.dictation ? (
            <div className="tb-write" aria-label={'Диктант на ' + sheet.dictation + ' клеток'}>
              {Array.from({ length: sheet.dictation }, (_, k) => (
                <i key={k}>{k + 1}</i>
              ))}
            </div>
          ) : (
            <div className="tb-lines" aria-hidden="true" />
          )}
        </>
      )}
      {q && unit && (
        <>
          {content.page.title && <p className="tb-lead">{w(q.ask)}</p>}
          {q.ear ? (
            <p>Сначала послушайте запись. Для занятий на бумаге откройте её по QR-коду.</p>
          ) : (
            <Plate fig={unit.figure} />
          )}
        </>
      )}
      {choices && (
        <ol className="tb-choices">
          {choices.map((s, j) => (
            <li key={j}>{w(s)}</li>
          ))}
        </ol>
      )}
      {media && (
        <div className="tb-media" data-sound-id={content.page.id}>
          <b>
            {media.type === 'video' ? 'Видео' : 'Звук'} · {w(media.label)}
          </b>
          <Player key={media.url} media={media} />
        </div>
      )}
      {keys && (lesson || q || sheet) && (
        <a className="tb-check" href={'#tb-answer-' + content.page.id}>
          Сверить ответ →
        </a>
      )}
    </>
  );
}

const no = (n: number) => String(n).padStart(2, '0');
const titleOf = (r: Passage) => r.page.title || r.body?.row.title || 'Раздел';
const hasKey = (r: Passage) => !!(r.body?.solution || r.body?.answer || r.body?.lesson);
function Solution({ entry }: { entry: Passage }) {
  const w = useWording();
  const { solution, lesson, answer, chapter, row } = entry.body!;
  const sheet = row.leaf ? chapter?.unit.sheets[row.leaf - 1] : undefined;
  const more = solution?.extra ?? answer?.extra;
  return (
    <>
      {sheet && (sheet.blind || sheet.blank) && <Plate fig={sheet.figure} />}
      {sheet?.blind && sheet.second && <Plate fig={sheet.second} />}
      {sheet?.blind && <p>{w(sheet.walkthrough)}</p>}
      {solution && <p>{w(solution.answer)}</p>}
      {lesson && <p>{w(lesson.answer)}</p>}
      {answer && (
        <>
          <p>
            <b>{w(answer.correct)}</b>
          </p>
          <p>{w(answer.why)}</p>
        </>
      )}
      {answer?.trace &&
        describeTrace(answer.trace).parts.map((line, i) => (
          <div key={i}>
            <b>{answer.trace?.second ? 'Партия ' + (i + 1) : 'Что прозвучало'}</b>
            <ol>
              {line.map((e, j) => (
                <li key={j}>
                  {e.pitch} · {e.duration}
                  {e.emphasis ? ' · ' + e.emphasis : ''}
                </li>
              ))}
            </ol>
          </div>
        ))}
      {more && (
        <>
          <p className="tb-task">
            <b>{w(more.title)}</b>
            {w(more.action)}
          </p>
          <p>{w(more.check)}</p>
        </>
      )}
    </>
  );
}
function Paper({
  book,
  entries,
  notes,
  keys,
  check,
}: {
  book: Textbook;
  entries: Passage[];
  notes: boolean;
  keys: boolean;
  check: (id: string) => void;
}) {
  const w = useWording();
  const toc = entries.map((entry, i) => ({
    entry,
    key: entry.page.id,
    index: no(i + 1),
    title: entry.page.title || w(titleOf(entry)),
  }));
  const solutions = keys ? toc.filter(({ entry }) => hasKey(entry)) : [];
  return (
    <div className="tb-paper" data-hue={book.color}>
      <div className="tb-front" id="tb-start">
        <div className="tb-band">
          <b>● ● Двойная метка</b>
          <span>Гитара · Личная подборка</span>
        </div>
        <h2>{book.title}</h2>
        {book.goal && <p>{book.goal}</p>}
        <svg aria-hidden="true" className="tb-picture" viewBox="0 0 620 178" stroke="currentColor" fill="none">
          <circle cx="443" cy="89" r="86" strokeWidth="2" />
          <circle cx="443" cy="89" r="79" strokeWidth="5" />
          <circle cx="443" cy="89" r="69" strokeWidth="2" />
          <path d="M1 50H374V128H1ZM574 25H598V153H574Z" strokeWidth="2" />
          {[61, 117, 170, 219, 265, 309, 349].map((n) => (
            <path key={n} d={'M' + n + ' 50v78'} strokeWidth="2.5" />
          ))}
          {[60, 71, 83, 95, 107, 118].map((y, i) => (
            <path key={y} d={'M0 ' + y + 'H593'} strokeWidth={1.4 + i * 0.48} />
          ))}
          {[77, 101].map((y) => (
            <circle key={y} cx="330" cy={y} r="4.5" fill="currentColor" />
          ))}
        </svg>
        <div className="tb-cover-line">
          <span>Материалов · {entries.filter((e) => !!e.body).length}</span>
          <span>{solutions.length ? 'С ответами' : 'Для занятий'}</span>
        </div>
      </div>
      <nav id="tb-contents" aria-label="Оглавление учебника">
        <h3>Оглавление</h3>
        {toc.map(({ key, entry, title, index }) => (
          <a href={'#tb-page-' + key} className={entry.body ? '' : 'tb-divider'} key={key}>
            <b>{index}</b>
            {title}
          </a>
        ))}
        {solutions.length > 0 && (
          <a href="#tb-answers" className="tb-divider">
            <b>✓</b>Для самопроверки
          </a>
        )}
      </nav>
      {toc.map(({ key, entry: { page, body }, title, index }) => {
        const state = book.pages.find((p) => p.id === key);
        return (
          <article
            key={key}
            id={'tb-page-' + key}
            className={
              body
                ? body.lesson
                  ? 'tb-content tb-lesson'
                  : body.row.leaf
                    ? 'tb-content tb-leaf'
                    : 'tb-content'
                : 'tb-section'
            }
          >
            <div className="tb-crown">
              <div>
                <div className="tb-band">
                  <b>
                    {index} · {body ? kinds[body.row.kind] : 'Раздел'}
                  </b>
                  <a href="#tb-contents">К оглавлению ↑</a>
                </div>
                {body && <div className="tb-source">{w(body.row.about)}</div>}
                <h3>{title}</h3>
              </div>
              {body && <QR url={outside + body.row.href} label="Открыть в школе" />}
            </div>
            {body && <Body content={body} keys={keys} />}
            {notes && page.note && (
              <p className="tb-note">
                <b>Моя пометка</b>
                {page.note}
              </p>
            )}
            {body && (
              <div className="tb-end" data-screen>
                <a href="#tb-contents">К оглавлению ↑</a>
                <button
                  type="button"
                  className="tv-btn"
                  data-screen
                  aria-pressed={!!state?.done}
                  onClick={() => check(key)}
                >
                  {state?.done ? '✓ Пройдено' : 'Отметить пройденным'}
                </button>
              </div>
            )}
          </article>
        );
      })}
      {solutions.length > 0 && (
        <section id="tb-answers">
          <div className="tb-band">
            <b>● ● Двойная метка</b>
            <a href="#tb-contents">К оглавлению ↑</a>
          </div>
          <h3>Для самопроверки</h3>
          {solutions.map(({ entry, key, title, index }) => (
            <article key={key} id={'tb-answer-' + key}>
              <h4>
                <a href={'#tb-page-' + key}>
                  {index} · {title} ↑
                </a>
              </h4>
              <Solution entry={entry} />
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
type Props = {
  book: Textbook;
  map: Map<string, Row>;
  back: () => void;
  check: (id: string) => void;
  start?: string;
};
export function Preview({ book, map, back, check, start }: Props) {
  const [notes, addNotes] = useState(false),
    [keys, include] = useState(true),
    [audio, embed] = useState(true);
  const [rows, fill] = useState<Passage[]>([]),
    [done, set] = useState(0),
    [busy, loading] = useState(false);
  const [message, tell] = useState(''),
    [error, warn] = useState(''),
    [run, repeat] = useState(0);
  const holder = useRef<HTMLDivElement>(null);
  const controller = useRef<AbortController | null>(null);
  const prepared = useRef<{ plan: string; entries: Passage[] } | null>(null);
  const count = book.pages.length;
  const plan = book.pages.map((p) => p.id + '.' + p.ref).join(',');
  useEffect(() => {
    const abort = new AbortController();
    warn('');
    tell('');
    if (prepared.current?.plan === plan) {
      fill(prepared.current.entries);
      return;
    }
    fill([]);
    set(0);
    void prepareVolume(book, map, keys, abort.signal, set)
      .then((data) => {
        if (abort.signal.aborted) return;
        if (keys) prepared.current = { plan, entries: data };
        fill(data);
        if (start && run === 0)
          requestAnimationFrame(() =>
            document.getElementById('tb-page-' + start)?.scrollIntoView({ block: 'start' }),
          );
      })
      .catch((e) => {
        if (!abort.signal.aborted)
          warn(
            e instanceof ApiError && e.status === 429
              ? 'Слишком много обращений к библиотеке. Подождите минуту и нажмите «Повторить».'
              : 'Не все материалы загрузились. Проверьте соединение и повторите попытку.',
          );
        abort.abort();
      });
    return () => abort.abort();
  }, [map, plan, keys, run]);
  useEffect(() => () => controller.current?.abort(), []);
  const media = rows.filter((row) => row.body?.media).length;
  const ready = rows.length === count && !busy;
  async function save() {
    const node = holder.current?.querySelector<HTMLElement>('.tb-paper');
    if (!node || !ready) return;
    const abort = new AbortController();
    controller.current = abort;
    loading(true);
    tell('Собираем учебник…');
    warn('');
    try {
      const content = await makeHTML(node, book.title, rows, audio, abort.signal, (n, total) =>
        tell('Медиа · ' + n + ' из ' + total),
      );
      if (abort.signal.aborted) return;
      saveHTML(content, book.title);
      tell(
        'Учебник готов · ' +
          (content.size / 1048576).toFixed(1).replace('.', ',') +
          ' МБ. Откройте HTML в браузере.',
      );
    } catch (e) {
      if (!abort.signal.aborted) warn(e instanceof Error ? e.message : 'Не удалось собрать файл.');
    } finally {
      if (controller.current === abort) {
        loading(false);
        controller.current = null;
      }
    }
  }
  return (
    <div className="tv-preview" ref={holder}>
      <div className="tv-tools">
        <div className="tv-row">
          <button className="tv-link" type="button" onClick={back}>
            ← К составу
          </button>
          <button className="tv-btn tv-dark" type="button" disabled={!ready} onClick={save}>
            Скачать HTML
          </button>
          <button className="tv-btn" type="button" disabled={!ready} onClick={() => window.print()}>
            Печать / PDF
          </button>
          {busy && (
            <button
              className="tv-link"
              type="button"
              onClick={() => {
                controller.current?.abort();
                tell('Сохранение отменено.');
              }}
            >
              Отменить
            </button>
          )}
        </div>
        <div className="tv-row tv-switches">
          <label>
            <input disabled={busy} type="checkbox" checked={keys} onChange={(e) => include(e.target.checked)} />
            Ответы в конце
          </label>
          <label>
            <input disabled={busy} type="checkbox" checked={audio} onChange={(e) => embed(e.target.checked)} />
            Встроить медиа в HTML{media ? ' · ' + media : ''}
          </label>
          {book.pages.some((p) => p.note) && (
            <label>
              <input
                disabled={busy}
                type="checkbox"
                checked={notes}
                onChange={(e) => addNotes(e.target.checked)}
              />
              Включить мои пометки
            </label>
          )}
        </div>
        <p>
          В HTML останутся текст и схемы. Для каждой записи с медиа можно встроить первый пример, ролик или
          произношение. QR-коды ведут на полную версию в интернете.
        </p>
        <p role="status">
          {!rows.length && !error ? 'Подготовлено страниц · ' + done + ' из ' + count : message}
        </p>
        {error && (
          <p role="alert">
            {error}{' '}
            {!rows.length && (
              <button type="button" className="tv-link" onClick={() => repeat((n) => n + 1)}>
                Повторить
              </button>
            )}
          </p>
        )}
      </div>
      {rows.length === count && <Paper book={book} entries={rows} keys={keys} notes={notes} check={check} />}
    </div>
  );
}
