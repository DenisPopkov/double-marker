import { AddToBook } from '../school/textbook/AddToBook';
import { Further } from '../school/reader/SecondPass';
import {Corrections, ReportButton} from '../school/corrections/Correction';
import {afterChapter} from '../school/recall/clock';
import {leftFiles,editionFile} from '../school/orientation/editions';
import {useLeft} from '../school/orientation/useLeft';
import {useWording} from '../school/orientation/useLeft';
import { Narration } from '../school/reader/Narration';
import { Appearance } from '../school/reader/Appearance';
import { LibraryMap } from '../school/atlas/LibraryMap';
import { Pocket } from '../school/pocket/Pocket';
import { Reading } from '../school/reading/Reading';
import { Orchestra } from '../school/orchestra/Orchestra';
import { Session } from '../school/session/Session';
import { ImpulseLab } from '../school/impulses/ImpulseLab';
import { Scene } from '../school/film/Scene';
import { ChapterChart } from '../school/ChapterChart';
import { FieldPhoto } from '../pathway/FieldPhoto';
import { bookPhoto } from '../data/field';
import { useEffect, useRef, useState } from 'react';
import { SavePractice } from '../school/SavePractice';
import { HandView } from '../school/HandView';
import { Demo } from '../school/Demo';
import { Notebook, StudyText, BookTools } from '../school/Notebook';
import { Intro } from '../school/Intro';
import type { BookDetails, Chapter, Extension, Figure } from './model';
import { bookmark, began, saveMark, type Bookmark } from './continuation';
import { api, problem } from '../lib/api';
import { Plate } from './Figure';
import { Atlas } from './Atlas';
import { Journal, DayPicker } from './Journal';
import { fileSize } from '../lib/file-size';
import { Workshop } from './Workshop';
import { pulseFigure, PulseChallenge, GridInput, GridCopy, useDraft } from './Ear';
import { Contents } from './Contents';
import type { Destination } from './locator';
import { Questions } from './Questions';
import { Watch } from './Watch';
import { usePlayer, type Player } from './usePlayer';
import { Recordings, AudioButton } from './Recordings';
import PrintReader from '../components/reader/Reader';
import './figure.css';
import './reader.css';

type Next = { id: string; title: string; chapters: number; read: string };
type Props = { book: BookDetails; next: Next };
type SetMark = (patch: Partial<Bookmark>, scroll?: boolean) => void;
function ReaderChart({
  fig,
  active,
  selected,
  blank = false,
  indexLink,
}: {
  fig: Figure;
  active: number;
  selected: number;
  blank?: boolean;
  indexLink?: (page: number, form: number) => string | undefined;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [zoom, change] = useState(1);
  const figure = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (active < 0 || fig.kind !== 'bar') return;
    const container = figure.current?.querySelector('.chart-pan');
    const marker = container?.querySelector('svg>rect');
    if (!container || !marker || container.scrollWidth <= container.clientWidth) return;
    const m = marker.getBoundingClientRect(),
      c = container.getBoundingClientRect();
    if (m.x < c.x || m.x > c.right - 32) container.scrollLeft += m.x - c.x - c.width * 0.45;
  }, [active, fig]);
  return (
    <div className="ac-chart" ref={figure}>
      <Plate fig={fig} active={active} selected={selected} blank={blank} indexLink={indexLink} />
      <button
        className="ac-scale"
        type="button"
        onClick={() => {
          change(1);
          modal.current?.showModal();
        }}
      >
        Увеличить схему <span aria-hidden="true">＋</span>
      </button>
      <dialog
        ref={modal}
        aria-label="Увеличенная схема"
        onClick={(e) => {
          if (e.target === e.currentTarget) modal.current?.close();
        }}
      >
        <div className="chart-tools">
          <button
            type="button"
            aria-label="Уменьшить"
            disabled={zoom <= 0.75}
            onClick={() => change(zoom - 0.25)}
          >
            −
          </button>
          <output>{Math.round(zoom * 100)}%</output>
          <button
            type="button"
            aria-label="Увеличить"
            disabled={zoom >= 2.5}
            onClick={() => change(zoom + 0.25)}
          >
            +
          </button>
          <button type="button" className="close" onClick={() => modal.current?.close()}>
            Закрыть ×
          </button>
        </div>
        <div className="chart-box" role="region" aria-label="Просмотр схемы" tabIndex={0}>
          <div style={{ width: zoom * 100 + '%' }}>
            <Plate fig={fig} active={active} selected={selected} blank={blank} indexLink={indexLink} />
          </div>
        </div>
      </dialog>
    </div>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
function SheetPane({
  chapter,
  book,
  mark,
  write,
  player,
  onQuiz,
}: {
  chapter: Chapter;
  book: BookDetails;
  mark: Bookmark;
  write: SetMark;
  player: Player;
  onQuiz: () => void;
}) {
  const word=useWording();
  const list = chapter.unit.sheets;
  const selected = Math.min(mark.sheet || 1, list.length);
  const root = useRef<HTMLDivElement>(null);
  function choose(n: number) {
    player.stop();
    write({ sheet: n, panel: 'read' });
    requestAnimationFrame(() => {
      root.current?.scrollIntoView({ behavior: 'instant', block: 'start' });
      root.current?.focus({ preventScroll: true });
    });
  }
  if (!list.length) return null;
  const page = (n: number) =>
    1 + (book.paper?.findIndex((p) => p.chapter === chapter.index && p.leaf === n) ?? -1);
  return (
    <div className="ac-sheets" ref={root} data-sheets tabIndex={-1}>
      <div className="ac-sheet-nav">
        <label>
          Практические листы · {selected} из {list.length}
          <select
            value={selected}
            onChange={(e) => choose(Number(e.target.value))}
            aria-label="Выбрать практический лист"
          >
            {list.map((v, i) => (
              <option key={i} value={i + 1}>
                {page(i + 1) || i + 1} · {word(v.title)}
              </option>
            ))}
          </select>
        </label>
        <ReportButton place={{ type:'sheet', chapter:chapter.index, sheet:selected, form:mark.form }} label="Ошибка в листе" />
        <a className="ac-text" href={'?view=print&paper=' + page(selected)}>
          Стр. {page(selected)} в PDF ↗
        </a>
      </div>
      <PracticeLeaf
        chapter={chapter}
        book={book}
        form={mark.form}
        key={selected}
        player={player}
        selected={selected}
      />
      <div className="ac-sheet-turn">
        <button
          type="button"
          className="ac-text"
          disabled={selected === 1}
          onClick={() => choose(selected - 1)}
        >
          ← Предыдущий лист
        </button>
        {selected < list.length ? (
          <button type="button" className="btn ink" onClick={() => choose(selected + 1)}>
            Следующий лист →
          </button>
        ) : (
          <button type="button" className="btn ink" onClick={onQuiz}>
            К заданиям →
          </button>
        )}
      </div>
    </div>
  );
}
function PracticeLeaf({
  chapter,
  selected,
  player,
  book,
  form,
}: {
  chapter: Chapter;
  selected: number;
  player: Player;
  book: BookDetails;
  form?: number;
}) {
  const word=useWording();
  const leaf = chapter.unit.sheets[selected - 1];
  const offset = chapter.unit.sheets.slice(0, selected - 1).reduce((n, s) => n + s.audio.length, 0);
  const [extra, suggest] = useState<Extension>();
  const [answer, show] = useState(''),
    [busy, setBusy] = useState(false),
    [error, fail] = useState('');
  const [draft, write] = useState('');
  const earDraft = useDraft(chapter.id + '.' + chapter.index + '.sheet.' + selected, leaf.dictation ?? 8);
  const [peek, setPeek] = useState(
    () => (!leaf.blind && !leaf.blank) || location.hash.startsWith('#ink-s' + selected + '-walkthrough-') ||
      location.hash.startsWith('#excerpt-s' + selected + '-walkthrough-'),
  );
  const [hints, addHint] = useState<string[]>([]);
  async function nextHint() {
    setBusy(true);
    fail('');
    try {
      const a = await api<{ hint: string }>(
        `/api/editions/${chapter.id}/chapters/${chapter.index}/sheets/${selected}/check`,
        { hint: hints.length + 1 },
      );
      addHint((old) => [...old, a.hint]);
    } catch (e) {
      fail(problem(e));
    } finally {
      setBusy(false);
    }
  }
  async function reveal() {
    if (answer) {
      show('');
      return;
    }
    fail('');
    setBusy(true);
    try {
      const a = await api<{ answer: string; extra?: Extension }>(
        `/api/editions/${chapter.id}/chapters/${chapter.index}/sheets/${selected}/check`,
        {},
      );
      show(a.answer);
      suggest(a.extra);
      setPeek(true);
    } catch (e) {
      fail(problem(e));
    } finally {
      setBusy(false);
    }
  }
  const track = player.cursor.key.startsWith('b')
    ? leaf.audio[Number(player.cursor.key.slice(1)) - offset - 1]
    : undefined;
  const active = track?.markers?.[player.cursor.event] ?? -1;
  const target =
    chapter.id === 'p20' && leaf.placement === 'end'
      ? (page: number, item: number) => {
          const entry = book.paper?.[page - 1];
          return entry?.leaf
            ? '?chapter=' + entry.chapter + '&sheet=' + entry.leaf + '&form=' + item
            : undefined;
        }
      : undefined;
  const chosen =
    chapter.id === 'p20' && chapter.index >= 5 && chapter.index <= 16
      ? track
        ? leaf.audio.indexOf(track)
        : (form || 0) - 1
      : active;
  return (
    <section className="ac-sheet-body">
      <header>
        <p className="eyebrow">{word(leaf.section)}</p>
        <h3>{word(leaf.title)}</h3>
        <SavePractice item={chapter.id + '.' + chapter.index + '.' + selected} />
        <p>
          <StudyText chapter={chapter} section={'s' + selected + '-intro'} text={leaf.intro} />
        </p>
      </header>
      <div className="ac-sheet-media">
        {peek || leaf.blank ? (
          <>
            <ReaderChart
              fig={leaf.figure}
              active={active}
              selected={chosen}
              indexLink={target}
              blank={leaf.blank && !peek}
            />
            {peek && leaf.second && <ReaderChart fig={leaf.second} active={-1} selected={-1} />}
          </>
        ) : (
          <p className="ac-note">Сначала послушайте запись и сделайте пометки. При сверке появится схема.</p>
        )}
        <Recordings
          rehearse={!leaf.blind && !leaf.blank && !leaf.dictation && leaf.placement !== 'key'}
          tracks={leaf.audio}
          player={player}
          prefix="b"
          offset={offset}
          bar={leaf.figure.kind === 'bar'}
        />
        {leaf.blind && (
          <button
            type="button"
            className="ac-text"
            onClick={() => {
              show('');
              setPeek(!peek);
            }}
          >
            {peek ? 'Скрыть схему' : 'Показать схему'}
          </button>
        )}
        {leaf.blank && (
          <button
            type="button"
            className="ac-text"
            onClick={() => {
              show('');
              setPeek(!peek);
            }}
          >
            {peek ? 'Вернуть пустую схему' : 'Сверить со схемой'}
          </button>
        )}
        {player.error && <p role="alert">{player.error}</p>}
      </div>
      <div className="ac-sheet-copy">
        {(peek || (leaf.blank && !leaf.dictation)) && (
          <p>
            <StudyText chapter={chapter} section={'s' + selected + '-walkthrough'} text={leaf.walkthrough} />
          </p>
        )}
        <p className="ac-try">
          <StudyText chapter={chapter} section={'s' + selected + '-ask'} text={leaf.ask} />
        </p>
        {leaf.dictation && (
          <GridInput
            draft={earDraft}
            check={`/api/editions/${chapter.id}/chapters/${chapter.index}/sheets/${selected}/check`}
          />
        )}
        {!leaf.journal && !leaf.dictation && (
          <label className="ac-sheet-draft">
            Черновик до смены листа
            <textarea
              rows={2}
              maxLength={1400}
              value={draft}
              onChange={(e) => write(e.target.value)}
              placeholder="Запишите свой вариант"
            />
          </label>
        )}
        <div aria-live="polite">
          {hints.map((text, i) => (
            <p className="ac-note" key={i}>
              <b>{leaf.levels?.[i]}</b> · {text}
            </p>
          ))}
        </div>
        {leaf.levels && hints.length < leaf.levels.length && !answer && (
          <button data-sheet-hint type="button" className="ac-text" disabled={busy} onClick={nextHint}>
            Сверить «{leaf.levels[hints.length]}»
          </button>
        )}
        <button
          type="button"
          className="ac-text"
          data-sheet-check
          disabled={busy}
          aria-expanded={!!answer}
          onClick={reveal}
        >
          {answer ? 'Скрыть разбор' : busy ? 'Сверяем…' : 'Показать ответ'}
        </button>
        {answer && (
          <p className="ac-note" data-sheet-answer>
            {word(answer)}
          </p>
        )}
        {answer && extra && <Further extra={extra} />}
        {error && <p role="alert">{error}</p>}
      </div>
      {leaf.journal && <Journal day={leaf.journal} />}
    </section>
  );
}

function Section({
  chapter,
  mark,
  write,
  book,
  next,
  arrival,
  narrated,
}: { narrated?: boolean; chapter: Chapter; mark: Bookmark; write: SetMark; arrival?: Destination } & Props) {
  const word=useWording();
  const { unit, id, index, count } = chapter;
  const lesson = book.videoLessons?.[index];
  const player = usePlayer(chapter);
  useEffect(() => {
    if (!arrival?.audio || arrival.chapter !== index) return;
    player.stop();
    const target = requestAnimationFrame(() => {
      const audio = document.querySelector<HTMLButtonElement>(`.ac-reader [data-recording="${arrival.audio}"]`);
      audio?.focus({ preventScroll: true });
      audio?.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
    return () => cancelAnimationFrame(target);
  }, [arrival]);
  const previousSheet = useRef(mark.sheet || 1);
  useEffect(() => {
    if (previousSheet.current !== (mark.sheet || 1)) player.stop();
    previousSheet.current = mark.sheet || 1;
  }, [mark.sheet]);
  const draft = useDraft(id + '.' + index + '.lesson');
  const blindMeter = !!unit.audio[0]?.grouping;
  const [indexOfTrack, select] = useState(0);
  const blindMap = id === 'p01' && index >= 3 && index <= 4;
  const [shown, reveal] = useState(
    () =>
      (!blindMap && !blindMeter && !(id === 'p15' && index < 3)) ||
      /^#(?:ink|excerpt)-(?:intro|detail|example|action)-/.test(location.hash),
  );
  useEffect(() => {
    if (narrated) reveal(true);
  }, [narrated]);
  const request = useRef<HTMLDivElement>(null);
  const reading = useRef<HTMLDivElement>(null);
  const key = index + '-' + mark.task;
  const ordinal = (index - 1) * 2 + mark.task;
  const isLast = index === count;
  const practice = mark.panel === 'practice',
    quiz = mark.panel === 'task';
  const to = (number: number) => {
    player.stop();
    write({ chapter: number, sheet: 1, task: 1, panel: 'read', finished: false }, true);
  };
  const open = (panel: string, task = 1) => {
    player.stop();
    const leaving = panel === 'read';
    if (!leaving && mark.panel === 'read') reading.current!.dataset.offset = String(scrollY);
    write({ panel, task, finished: false });
    requestAnimationFrame(() => {
      if (leaving) window.scrollTo({ top: Number(reading.current?.dataset.offset || 0), behavior: 'instant' });
      else {
        request.current?.focus({ preventScroll: true });
        request.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    });
  };
  const finish = () => {
    player.stop();
    write({ panel: 'read', finished: true }, true);
  };
  function save(choice: number, done: boolean) {
    const score = { ...mark.score };
    if (choice < 0) delete score[key];
    else score[key] = choice;
    const ids = mark.done.filter((t) => t !== ordinal);
    if (done) ids.push(ordinal);
    write({ score, done: ids });
  }
  const active = unit.audio[Number(player.cursor.key) - 1]?.markers?.[player.cursor.event] ?? -1;
  const fig = pulseFigure(chapter, indexOfTrack);
  const final = mark.finished;
  return (
    <div className="ac-main" ref={reading}>
      {final ? (
        <>
          <section className="ac-end">
            <div>
              <p className="eyebrow">Итог · {book.title}</p>
              <h2>
                Верных ответов — {mark.done.length} из {book.tasks}
              </h2>
              <p>
                {mark.done.length === book.tasks
                  ? 'Сыграйте последний пример без подсказки и завтра проверьте себя ещё раз.'
                  : 'Можно вернуться к заданиям, которые остались без верного ответа.'}
              </p>
              <div className="ac-pills">
                {Array.from({ length: book.tasks }, (_, i) => i + 1)
                  .filter((n) => !mark.done.includes(n))
                  .map((n) => (
                    <button
                      key={n}
                      onClick={() =>
                        write(
                          { finished: false, task: n % 2 ? 1 : 2, panel: 'task', chapter: Math.ceil(n / 2) },
                          true,
                        )
                      }
                    >
                      Задание {n}
                    </button>
                  ))}
              </div>
            </div>
            <aside>
              <p className="eyebrow">Следующая книга</p>
              <h3>{next.title}</h3>
              <a className="btn" href={next.read}>
                {began(next.id)
                  ? bookmark(next.id, next.chapters).finished
                    ? 'К итогам'
                    : 'Продолжить'
                  : 'Читать'}{' '}
                →
              </a>
            </aside>
          </section>
          <Notebook key={'final-' + index} chapter={chapter} expanded />
        </>
      ) : (
        <>
          {id === 'p01' && index === 1 && mark.panel === 'read' && (
            <Intro stopChapter={player.stop} chapterPlaying={!!player.cursor.key} />
          )}
          <BookTools chapter={chapter} player={player} key={'tools-' + index} />
          <div className="ac-lesson" data-chapter={index}>
            <header className="ac-heading">
              <p className="eyebrow">
                Раздел {pad(index)} / {pad(count)} · {book.series}
              </p>
              <h2>{word(unit.title)}</h2>
            </header>
            <p className="ac-intro">
              {blindMeter && !shown ? (
                'В двух записях по шесть одинаковых звуков. Длина такта и скорость не меняются. Попробуйте различить группировку на слух.'
              ) : (
                <StudyText chapter={chapter} section="intro" text={unit.prose[0]} />
              )}
            </p>
            <div className="ac-visual">
              {shown ? (
                <>
                  <ReaderChart fig={fig} active={active} selected={active} />
                  {id === 'p15' && index < 3 && <GridCopy draft={draft} />}
                  <Recordings
                    tracks={unit.audio}
                    player={player}
                    bar={unit.figure.kind === 'bar'}
                    onTrack={(i) => select(i)}
                  />
                </>
              ) : blindMeter ? (
                <div className="ac-blind">
                  <PulseChallenge
                    key={arrival?.audio || 'blind'}
                    initial={arrival?.audio === '1' ? 0 : arrival?.audio === '2' ? 1 : undefined}
                    chapter={chapter}
                    player={player}
                    reveal={(i) => {
                      select(i);
                      reveal(true);
                    }}
                  />
                </div>
              ) : blindMap ? (
                <div className="ac-blind">
                  <p className="label">Сначала попробуйте без подсказки</p>
                  <h3>{index === 3 ? 'Где ещё звучит A3?' : 'Семь точек для ноты ля'}</h3>
                  <Recordings tracks={unit.audio} player={player} />
                  <button type="button" className="ac-text" onClick={() => reveal(true)}>
                    Свериться с картой
                  </button>
                </div>
              ) : (
                <div className="ac-blind">
                  <p className="label">Диктант · без подсказки</p>
                  <h3>Запишите то, что услышите</h3>
                  <div className="sound-items">
                    {unit.audio.map((_, i) => (
                      <AudioButton
                        key={i}
                        id={String(i + 1)}
                        player={player}
                        label={i ? 'Вторая запись' : 'Сначала послушать'}
                      />
                    ))}
                  </div>
                  <GridInput draft={draft} />
                  <button
                    className="ac-text"
                    onClick={() => {
                      player.stop();
                      reveal(true);
                    }}
                  >
                    Показать ответ
                  </button>
                </div>
              )}
              {(blindMeter || (id === 'p15' && index < 3)) && shown && (
                <button
                  type="button"
                  className="ac-text"
                  onClick={() => {
                    player.stop();
                    reveal(false);
                  }}
                >
                  {blindMeter ? 'Послушать без подсказки' : 'Вернуться к черновику'}
                </button>
              )}
              {blindMap && shown && (
                <button type="button" className="ac-text" onClick={() => reveal(false)}>
                  Спрятать карту
                </button>
              )}
              <button className="ac-lab-open" onClick={() => open('practice')}>
                {unit.lab?.figure.kind === 'map' || unit.lab?.figure.kind === 'grips'
                  ? 'Открыть на грифе'
                  : 'Попробовать в тренажёре'}{' '}
                <span>↗</span>
              </button>
              {!practice && !quiz && player.error && <p role="alert">{player.error}</p>}
            </div>
            <div className="ac-explanation">
              {shown && bookPhoto[id + '.' + index] && <FieldPhoto code={bookPhoto[id + '.' + index]} fold />}
              {shown && (
                <p>
                  <StudyText chapter={chapter} section="detail" text={unit.prose[1]} />
                </p>
              )}
              {shown && (
                <div className="ac-note">
                  <h3>Разберём пример</h3>
                  <p>
                    <StudyText chapter={chapter} section="example" text={unit.example} />
                  </p>
                </div>
              )}
              {(!blindMeter || shown) && (
                <p className="ac-try">
                  <StudyText chapter={chapter} section="action" text={unit.tryIt} />
                </p>
              )}
              <button className="btn ink" onClick={() => open('task')}>
                К заданиям <span aria-hidden="true">↓</span>
              </button>
              {shown && (
                <p>
                  <a className="ac-text" href={'/school/coach/?book=' + chapter.id + '&chapter=' + index}>
                    Объяснить проще ↗
                  </a>
                </p>
              )}
            </div>
          </div>
          {shown && book.library && <LibraryMap book={book} index={index} open={to} />}
          {shown && lesson && (
            <p className="ac-related-index">
              <a data-video-lesson={lesson.number} href={lesson.href}>
                Видеоурок {lesson.number} · {lesson.title} ↗
              </a>
            </p>
          )}
          {shown && book.inAtlas && (
            <p className="ac-related-index">
              <a href={book.inAtlas.href}>В энциклопедии · {book.inAtlas.title} ↗</a>
            </p>
          )}
          {shown && id === 'p97' && unit.project?.score && (
            <Pocket
              score={unit.project.score}
              cycle={unit.project.cycle}
              chapter={index}
              key={index}
              player={player}
            />
          )}
          {shown && id === 'p96' && <Reading chapter={index} key={index} player={player} />}
          {shown && id === 'p95' && (
            <p>
              <a
                className="btn mini line"
                href={'/school/ear/?mode=degree&level=' + (index < 4 ? 0 : index < 12 ? 1 : 2)}
              >
                Узнать ступени на слух ↗
              </a>
            </p>
          )}
          {shown && id === 'p86' && <ImpulseLab player={player} chapter={index} key={index} />}
          {shown && unit.project?.cycle && id === 'p91' && (
            <Orchestra score={unit.project.cycle} key={index} chapter={index} player={player} />
          )}
          {shown && unit.project?.cycle && id === 'p89' && (
            <Session score={unit.project.cycle} key={index} chapter={index} player={player} />
          )}
          {shown && unit.project?.cycle && id === 'p78' && (
            <Scene score={unit.project.cycle} key={index} player={player} />
          )}
          {shown && unit.project?.score && <ChapterChart project={unit.project} stop={() => player.stop()} />}
          {unit.project?.hands && <HandView set={unit.project.hands} />}
          <Demo chapter={chapter} player={player} />
          <SheetPane
            mark={mark}
            write={write}
            chapter={chapter}
            book={book}
            player={player}
            onQuiz={() => open('task')}
          />
          <div
            className="ac-practice"
            tabIndex={-1}
            ref={request}
            hidden={!practice && !quiz}
            data-lab={mark.panel}
          >
            <div className="ac-tabs">
              <button aria-pressed={practice} onClick={() => open('practice')}>
                {book.tool}
              </button>
              {unit.tasks.map((_, i) => (
                <button key={i} aria-pressed={quiz && mark.task === i + 1} onClick={() => open('task', i + 1)}>
                  Задание {(index - 1) * 2 + i + 1}
                  {mark.done.includes((index - 1) * 2 + i + 1) ? ' ✓' : ''}
                </button>
              ))}
              <button onClick={() => open('read')} aria-label="Закрыть практику">
                Закрыть ×
              </button>
            </div>
            {practice && (
              <div className="ac-lab">
                <Workshop player={player} chapter={chapter} />
                <div className="ac-lab-bottom">
                  <button type="button" className="ac-text" onClick={() => open('read')}>
                    ← Вернуться к разбору
                  </button>
                  <button className="btn ink" type="button" onClick={() => open('task')}>
                    К заданиям →
                  </button>
                </div>
              </div>
            )}
            {quiz && (
              <Questions
                key={key}
                chapter={chapter}
                k={mark.task}
                saved={mark.score[key]}
                checked={mark.done.includes(ordinal)}
                save={save}
                player={player}
                back={() => open(mark.task === 1 ? 'read' : 'task', 1)}
                go={() => (mark.task === 1 ? open('task', 2) : isLast ? finish() : to(index + 1))}
              />
            )}
            {quiz && <ReportButton place={{type:'task', chapter:index, task:mark.task}} label="Ошибка в задании" />}
            {practice && <ReportButton place={{type:'practice', chapter:index}} label="Ошибка в практикуме" />}
            {quiz && mark.done.includes(index * 2) && mark.done.includes(index * 2 - 1) && (
              <a className="ac-text" href={'/school/review/?topic=' + chapter.id + '.' + index}>Проверка через 7 и 30 дней ↗</a>
            )}
            {player.error && <p role="alert">{player.error}</p>}
          </div>
          <Notebook key={'task-' + index} chapter={chapter} />
          <Watch video={unit.video} practice={() => open('practice')} />
          <div className="ac-next">
            <button type="button" disabled={index === 1} onClick={() => to(index - 1)}>
              ← Предыдущий раздел
            </button>
            <button type="button" onClick={() => (isLast ? finish() : to(index + 1))}>
              <span>{isLast ? 'Подвести итог' : book.contents[index]}</span> →
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function Reader(props: Props) {
  const sided=useLeft()&&!!leftFiles(props.book.id);
  const [paper, setPaper] = useState(1);
  const [print, setPrint] = useState<boolean | null>(null);
  useEffect(() => setPrint(new URLSearchParams(location.search).get('view') === 'print'), []);
  if (print === null)
    return (
      <p className="ac-loading" data-reader={props.book.id} role="status">
        Открываем издание…
      </p>
    );
  if (!print)
    return (
      <Appearance book={props.book.id}>
        <Corrections book={props.book}>
          <Study {...props} />
        </Corrections>
      </Appearance>
    );
  return (
    <Corrections book={props.book}>
      <section className="ac-print" data-reader={props.book.id}>
        <nav>
          <a href={`/read/${props.book.slug}/`}>← К разбору и заданиям</a>
          <span>Версия для печати{sided ? ' · для левшей' : ''}</span>
          <ReportButton place={{ type: 'print', page: paper }} label="Ошибка на странице PDF" />
        </nav>
        <PrintReader book={props.book} pageChanged={setPaper} />
      </section>
    </Corrections>
  );
}
function Study({ book, next }: Props) {
  const sided=useLeft()&&!!leftFiles(book.id);
  const label=useWording();
  const [mark, setMark] = useState<Bookmark | null>(null);
  const [chapter, receive] = useState<Chapter | null>(null);
  const [resume, setResume] = useState<Bookmark | null>(null);
  const [error, fail] = useState(''),
    [retry, attempt] = useState(0);
  const [saved, status] = useState(true);
  const [open, expand] = useState(false);
  const [arrival, land] = useState<Destination>();
  const [spoken, hear] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const latest = useRef<Bookmark | null>(null);
  const position = useRef<number | null>(null);
  const id = book.id;
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const previous = bookmark(id, book.contents.length);
    const day =
      id === 'p21' && params.has('day')
        ? book.paper?.find((p) => p.day === Number(params.get('day')))
        : undefined;
    const explicit = day?.chapter ?? Number(params.get('chapter') || params.get('page'));
    const active = explicit >= 1 && explicit <= book.contents.length && Number.isInteger(explicit);
    const start = active
      ? {
          ...previous,
          chapter: explicit,
          form:
            id === 'p20' && ['1', '2', '3'].includes(params.get('form') || '')
              ? Number(params.get('form'))
              : undefined,
          sheet: day?.leaf ?? Math.max(1, Math.trunc(Number(params.get('sheet')) || 1)),
          panel: 'read',
          task: 1,
          scroll: 0,
          finished: false,
        }
      : previous;
    const exercise = Number(params.get('task'));
    if (exercise === 1 || exercise === 2) {
      start.task = exercise;
      start.panel = 'task';
      start.finished = false;
    }
    if (params.get('practice') === '1') {
      start.panel = 'practice';
      start.finished = false;
    }
    if (active && (day || params.has('sheet'))) start.scroll = -1;
    if (began(id) && !active && !params.has('practice') && !params.has('task')) setResume(previous);
    latest.current = start;
    position.current = start.scroll;
    setMark(start);
    function store() {
      if (latest.current) saveMark(id, { ...latest.current, scroll: Math.round(scrollY) });
    }
    function onHide() {
      if (document.hidden) store();
    }
    window.addEventListener('pagehide', store);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', store);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [id]);
  const number = mark?.chapter;
  useEffect(() => {
    if (!number) return;
    const ctrl = new AbortController();
    fail('');
    void api<Chapter>(`/api/editions/${id}/chapters/${number}`, undefined, ctrl.signal)
      .then((data) => {
        if (ctrl.signal.aborted) return;
        receive(data);
        requestAnimationFrame(() => {
          const y = position.current;
          position.current = null;
          if (y === -1)
            panel.current
              ?.querySelector('[data-sheets]')
              ?.scrollIntoView({ behavior: 'instant', block: 'start' });
          else if (y !== null && y > 0) window.scrollTo({ top: y, behavior: 'instant' });
          else if (latest.current?.panel !== 'read' && !latest.current?.finished)
            panel.current
              ?.querySelector<HTMLElement>('.ac-practice')
              ?.scrollIntoView({ block: 'start', behavior: 'instant' });
          if (latest.current?.finished) window.dispatchEvent(new Event('dm-shelf-change'));
        });
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) fail(problem(e));
      });
    return () => ctrl.abort();
  }, [number, id, retry]);
  const write: SetMark = (patch, top = false) => {
    if (!mark) return;
    const item = {
      ...mark,
      ...(patch.chapter || patch.sheet ? { form: undefined } : {}),
      ...(patch.chapter && patch.chapter !== number ? { sheet: 1 } : {}),
      ...patch,
      scroll: top ? 0 : Math.round(scrollY),
    };
    if (patch.chapter && patch.chapter !== number) hear(0);
    if (patch.sheet || (patch.panel && patch.panel !== 'read') || patch.finished)
      window.dispatchEvent(new Event('dm:practice-sound'));
    if (patch.chapter || patch.sheet) land(undefined);
    latest.current = item;
    setMark(item);
    setResume(null);
    expand(false);
    const stored = saveMark(id, item);
    if (stored && patch.done) afterChapter(id, item.chapter, mark.done, item.done);
    status(stored);
    if (location.search) history.replaceState(history.state, '', location.pathname);
    if (top) {
      position.current = 0;
      requestAnimationFrame(() => {
        panel.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
        panel.current?.focus({ preventScroll: true });
        if (item.finished) window.dispatchEvent(new Event('dm-shelf-change'));
        if (number === item.chapter && item.panel === 'task')
          panel.current?.querySelector('.ac-practice')?.scrollIntoView({ behavior: 'instant' });
      });
    }
  };
  function visit(hit: Destination) {
    const { chapter, leaf, task, form } = hit;
    if (!hit.audio && leaf) return jump(chapter, leaf, form);
    write(
      { chapter, task: task || 1, panel: task ? 'task' : 'read', sheet: leaf || 1, form, finished: false },
      !hit.audio,
    );
    if (hit.audio) {
      position.current = null;
      land(hit);
    }
  }
  function jump(chapter: number, sheet: number, form?: number) {
    write({ chapter, sheet, form, panel: 'read', task: 1, finished: false });
    if (number !== chapter) position.current = -1;
    else
      requestAnimationFrame(() => {
        const target = panel.current?.querySelector<HTMLElement>('[data-sheets]');
        target?.scrollIntoView({ block: 'start', behavior: 'instant' });
        target?.focus({ preventScroll: true });
      });
  }
  return (
    <div className="ac-reader" ref={panel} tabIndex={-1} data-reader={id}>
      <header className="ac-ribbon">
        <div className="ac-order">
          <button type="button" aria-expanded={open} aria-controls="ac-sections" onClick={() => expand(!open)}>
            <span aria-hidden="true">☰</span> Оглавление
          </button>
          <span>
            {number || 1} из {book.contents.length}
          </span>
          <a
            className="ac-print-link"
            href={'?view=print' + (number && number > 1 ? '&paper=' + book.starts?.[number - 1] : '')}
          >
            Листать PDF
          </a>
        </div>
        <div className="ac-strip" role="group" aria-label="Разделы">
          {book.contents.map((s, i) => (
            <button
              key={s}
              title={label(s)}
              type="button"
              aria-label={'Раздел ' + (i + 1) + '. ' + label(s)}
              aria-current={number === i + 1 ? 'step' : undefined}
              onClick={() => write({ chapter: i + 1, task: 1, panel: 'read', finished: false }, true)}
            >
              <i className={mark?.done.includes(i * 2 + 1) && mark.done.includes(i * 2 + 2) ? 'read' : ''}></i>
            </button>
          ))}
        </div>
        <span className="ac-saved">
          {saved ? 'На этом устройстве' : 'Без сохранения'} · {mark?.done.length || 0}/{book.tasks}
        </span>
      </header>
      <div className="ac-files">
        <span>
          {book.pages} стр. · {book.tracks} WAV{sided?' · для левшей':''}
        </span>
        {book.paperBytes && (
          <a href={editionFile(id,sided,true)} download>
            Для печати · PDF {fileSize(sided?leftFiles(id)![1]:book.paperBytes)}
          </a>
        )}
        {chapter?.unit.project?.demo && (
          <a href={'?chapter=' + chapter.unit.project.demo.chapter + '&film=1#video-practice'}>
            Видеопрактика ↗
          </a>
        )}
        <a href={'/api/editions/' + id + '/notebook.pdf'} download>
          Рабочая тетрадь · PDF с QR
        </a>
        <a href="/school/glossary/">Музыкальный словарь ↗</a>
        <a className="book-revision" href={'/books/changes/' + (number ? '?chapter=' + number : '') + '#' + id}>История изменений ↗</a>
        {!!number && <AddToBook item={id+'.'+number}/>}
        {!!number && <ReportButton place={{type:'lesson',chapter:number}} />}
        {!!number && (
          <a href={'/school/teacher/?book=' + id + '&chapter=' + number}>В программу преподавателя ↗</a>
        )}
        <a href={'?chapter=' + book.contents.length + '&exam=1'}>Итоговая работа ↗</a>
        {book.audioBytes && (
          <a href={'/api/editions/' + id + '/audio.zip'} download>
            Скачать аудио · ZIP {fileSize(book.audioBytes)}
          </a>
        )}
      </div>
      {book.voice && number && !mark?.finished && (
        <Narration
          id={id}
          voice={book.voice}
          chapter={number}
          contents={book.contents}
          loaded={chapter?.index === number && !error}
          hasSheets={!!chapter?.unit.sheets.length}
          hasAudio={!!chapter?.unit.audio.length}
          blind={
            spoken !== number &&
            ((id === 'p01' && [3, 4].includes(number)) ||
              (id === 'p15' && number < 3) ||
              !!chapter?.unit.audio[0]?.grouping)
          }
          turn={(n) => write({ chapter: n, task: 1, panel: 'read', finished: false })}
          reveal={hear}
          exercise={() => jump(number, 1)}
        />
      )}
      {id === 'p20' && <Atlas go={(c) => jump(c.section, c.leaf, c.item + 1)} />}
      {id === 'p21' && (
        <DayPicker
          pages={book.paper || []}
          current={
            number === chapter?.index ? chapter?.unit.sheets[(mark?.sheet || 1) - 1]?.journal : undefined
          }
          jump={jump}
        />
      )}
      {open && (
        <Contents
          book={book}
          current={number}
          go={visit}
          close={() => {
            expand(false);
            panel.current?.querySelector<HTMLButtonElement>('.ac-order button')?.focus();
          }}
        />
      )}
      {resume && (
        <div className="ac-resume">
          <button
            type="button"
            onClick={() => {
              const y = resume.scroll;
              setResume(null);
              requestAnimationFrame(() => scrollTo({ top: y, behavior: 'instant' }));
            }}
          >
            Продолжить с места остановки · {resume.chapter}/{book.contents.length}
          </button>
          <button onClick={() => write({ chapter: 1, task: 1, panel: 'read', finished: false }, true)}>
            К началу
          </button>
        </div>
      )}
      {error ? (
        <div className="ac-problem" role="alert">
          {error}
          <div className="actions">
            <button className="btn ink" onClick={() => attempt((n) => n + 1)}>
              Повторить
            </button>
            <a className="ac-text" href={editionFile(id,sided)} download>
              Скачать PDF
            </a>
          </div>
        </div>
      ) : chapter && chapter.index === number && mark ? (
        <Section
          key={number}
          arrival={arrival}
          narrated={spoken === number}
          chapter={chapter}
          mark={mark}
          write={write}
          book={book}
          next={next}
        />
      ) : (
        <p role="status" className="ac-loading">
          Открываем раздел…
        </p>
      )}
    </div>
  );
}
