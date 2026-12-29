import {ReportButton} from './corrections/Correction';
import {useExcerpt} from './corrections/spot';
import {useLeft} from './orientation/useLeft';
import {written} from './orientation/text';
import hints from '../data/term-hints.json';
import { Voice } from './glossary/Voice';
import { urlFor } from './glossary/model';
import { Pen } from './reader/Appearance';
import { passage as passageAt, paint, colors, refId, inks, inkOf, type RangeMark, type Ink } from './reader/ink';
import { useEffect, useRef, useState, useContext } from 'react';
import { Handed } from './HandView';
import type { Player } from '../academy/usePlayer';
import type { Chapter } from '../academy/model';
import { renderPluck } from '../music/strings';
import { readNote, noteKey } from './notes';
import { storeLocal, today } from './local';
import type { Note, Term } from './notebook-model';
import {
  bandBooks,
  allBandBooks,
  styleBooks,
  studioBooks,
  harmonyBooks,
  drillBooks,
  stringBooks,
  rigBooks,
  tunerBooks,
} from './related';
import './notebook.css';

function useNote(chapter: Chapter) {
  const key = noteKey(chapter.id, chapter.index);
  const [note, set] = useState(() => readNote(key));
  const [fault, fail] = useState(false);
  useEffect(() => {
    const sync = (event: Event) => {
      if (event instanceof StorageEvent && event.key === key) set(readNote(key));
      if (event instanceof CustomEvent && event.detail.key === key) {
        set(event.detail.next);
        fail(event.detail.fault);
      }
    };
    set(readNote(key));
    window.addEventListener('dm:note', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('dm:note', sync);
      window.removeEventListener('storage', sync);
    };
  }, [key]);
  function patch(change: Partial<Note>) {
    const next = { ...note, ...change, updated: today() };
    const fault = !storeLocal(key, next);
    set(next);
    fail(fault);
    window.dispatchEvent(new CustomEvent('dm:note', { detail: { key, next, fault } }));
  }
  return { note, patch, fault };
}
export function playTermNotes(term: Pick<Term, 'notes' | 'name' | 'tone'>, ctx: AudioContext) {
  window.dispatchEvent(new Event('dm:practice-sound'));
  const bpm = term.notes.length > 6 ? 0.39 : 0.54;
  term.notes.forEach((midi, i) => {
    if (!midi) return;
    const signal = renderPluck({ midi, colour: term.tone || 'plain', label: term.name }, ctx.sampleRate);
    const sound = ctx.createBuffer(1, signal.length, ctx.sampleRate);
    sound.copyToChannel(signal, 0);
    const out = ctx.createBufferSource(),
      amp = ctx.createGain();
    out.buffer = sound;
    const at = ctx.currentTime + 0.05 + i * bpm;
    amp.gain.setValueAtTime(0.68, at);
    if (i + 1 !== term.notes.length) amp.gain.setTargetAtTime(0, at + bpm * 0.76, 0.03);
    out.connect(amp).connect(ctx.destination);
    out.start(at);
  });
}
export function Definition({ term, close }: { term: Term; close: () => void }) {
  const modal = useRef<HTMLDialogElement>(null),
    context = useRef<AudioContext | null>(null);
  const [failed, fail] = useState(false);
  useEffect(() => {
    modal.current?.showModal();
    return () => {
      void context.current?.close();
    };
  }, []);
  const entry = (hints as Record<string, string>)[term.name];
  const tones = term.notes.filter(Boolean),
    low = Math.min(...tones),
    range = Math.max(3, Math.max(...tones) - low);
  return (
    <dialog
      className="dm-definition"
      ref={modal}
      onClose={close}
      aria-label={term.name}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <button className="dm-done" type="button" onClick={close} aria-label="Закрыть словарь">
          ×
        </button>
        <p className="eyebrow">Словарь гитариста</p>
        <h3>{term.name}</h3>
        <p>{term.brief}</p>
        {entry && (
          <Voice
            id={entry}
            name={term.name}
            before={() => {
              void context.current?.close();
              context.current = null;
            }}
          />
        )}
        <svg viewBox="0 0 300 85" aria-label="Контур высоты звуков" role="img">
          {[12, 32, 52, 72].map((y) => (
            <path key={y} d={'M0 ' + y + 'h300'} stroke="currentColor" opacity=".2" />
          ))}
          {term.notes.map((n, i) => {
            const w = 300 / term.notes.length;
            return n ? (
              <rect
                key={i}
                x={w * i + 5}
                width={w - 10}
                height={9}
                y={64 - ((n - low) * 52) / range}
                rx="4"
                fill="#2142b2"
              />
            ) : (
              <path key={i} stroke="#333" d={'M' + (w * i + w / 2 - 6) + ' 42h12'} />
            );
          })}
        </svg>
        <p>{term.listen}</p>
        <button
          className="btn ink"
          type="button"
          onClick={async () => {
            try {
              void context.current?.close();
              const ctx = new AudioContext();
              context.current = ctx;
              await ctx.resume();
              if (context.current === ctx && ctx.state === 'running') playTermNotes(term, ctx);
            } catch {
              fail(true);
            }
          }}
        >
          ▶ Послушать пример
        </button>
        {entry && (
          <a className="dm-open-entry" href={urlFor(entry)}>
            Статья и упражнения ↗
          </a>
        )}
        {failed && <p role="alert">Звук недоступен в этом браузере.</p>}
      </div>
    </dialog>
  );
}
function annotated(text: string, terms: Term[], select: (term: Term) => void) {
  return text.split(/([а-яё]+)/gi).map((word, i) => {
    if (!word || i % 2 === 0) return word;
    const lower = word.toLowerCase();
    const term = terms.find((t) =>
      t.words.some((w) => (t.words.length > 1 ? lower === w : lower.startsWith(w))),
    );
    return term ? (
      <button
        key={i}
        className="dm-word"
        title={'Словарь · ' + term.name}
        type="button"
        onClick={() => {
          if (!window.getSelection()?.toString()) select(term);
        }}
      >
        {word}
      </button>
    ) : (
      word
    );
  });
}
export function StudyText({ chapter, section, text }: { chapter: Chapter; section: string; text: string }) {
  const { note, patch, fault } = useNote(chapter);
  const { ink, setInk } = useContext(Pen);
  const [restore, remember] = useState<RangeMark[]>();
  const [message, warn] = useState('');
  const [selection, select] = useState<[number, number]>();
  const [term, explain] = useState<Term>();
  const box = useRef<HTMLSpanElement>(null);
  const mirrored=useLeft();
  const passage=written(text,mirrored);
  const ranges = note.highlights[section] ?? [];
  const found = passageAt(chapter, section);
  useExcerpt(box, section, text, mirrored, chapter.index, JSON.stringify(ranges));
  const terms = chapter.unit.project?.terms ?? [];
  const elements: React.ReactNode[] = [];
  let p = 0;
  for (const range of ranges) {
    const [start, end] = range;
    if (start < p || end > text.length) continue;
    elements.push(
      <span key={p + 'text'}>{annotated(passage.slice(p, start), terms, explain)}</span>,
      <mark id={refId(section, start)} data-ink={inkOf(range)} tabIndex={-1} key={p + 'mark'}>
        {annotated(passage.slice(start, end), terms, explain)}
      </mark>,
    );
    p = end;
  }
  elements.push(<span key={p + 'text'}>{annotated(passage.slice(p), terms, explain)}</span>);
  function capture() {
    const s = window.getSelection();
    if (
      !box.current ||
      !s ||
      !s.rangeCount ||
      s.isCollapsed ||
      !box.current.contains(s.anchorNode) ||
      !box.current.contains(s.focusNode)
    ) {
      select(undefined);
      return;
    }
    const range = s.getRangeAt(0);
    const before = document.createRange();
    before.selectNodeContents(box.current);
    before.setEnd(range.startContainer, range.startOffset);
    const left = before.toString().length,
      right = left + range.toString().length;
    if (right > left && right <= passage.value.length && passage.source(right)>passage.source(left)) select([passage.source(left), passage.source(right)]);
  }
  useEffect(() => {
    document.addEventListener('selectionchange', capture);
    return () => document.removeEventListener('selectionchange', capture);
  }, [text,mirrored]);
  useEffect(() => {
    if (!location.hash.startsWith('#ink-' + section + '-')) return;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(location.hash.slice(1));
      if (target && box.current?.contains(target)) {
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'center', behavior: 'instant' });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [chapter.index, section]);
  function apply(color: Ink | null) {
    if (!selection) return;
    if (color) setInk(color);
    const result = paint(ranges, selection, color);
    if (!result) {
      warn('В одном абзаце помещается 50 пометок. Объедините соседние или сотрите одну.');
      return;
    }
    change(result);
  }
  function change(value: RangeMark[], undo = false) {
    warn('');
    remember(undo ? undefined : ranges);
    patch({ highlights: { ...note.highlights, [section]: value } });
    window.getSelection()?.removeAllRanges();
    select(undefined);
  }
  return (
    <>
      <span className="dm-bodytext" data-passage={section} ref={box}>
        {elements}
      </span>
      {selection && (
        <span
          className="rd-paint"
          role="group"
          aria-label="Выделение текста"
          onPointerDown={(e) => e.preventDefault()}
        >
          <button className="dm-marker" type="button" data-ink={ink} onClick={() => apply(ink)}>
            Выделить маркером
          </button>
          {colors
            .filter((k) => k !== ink)
            .map((k) => (
              <button type="button" key={k} className="dm-marker" data-ink={k} onClick={() => apply(k)}>
                {inks[k]}
              </button>
            ))}
          {found && <ReportButton
            place={found.leaf ? {type:'sheet',chapter:chapter.index,sheet:found.leaf} : {type:'lesson',chapter:chapter.index}}
            excerpt={{section,from:selection[0],end:selection[1],name:found.name,text:passage.slice(selection[0],Math.min(selection[1],selection[0]+360))+(selection[1]-selection[0]>360?'…':'')}}
            label="Ошибка во фрагменте" />}
          {ranges.some(([a, b]) => b > selection[0] && a < selection[1]) && (
            <button className="dm-marker dm-undo" type="button" onClick={() => apply(null)}>
              Стереть на отрезке
            </button>
          )}
        </span>
      )}
      {ranges.length > 0 && (
        <button className="dm-marker dm-undo" type="button" onClick={() => change([])}>
          Снять выделение в абзаце
        </button>
      )}
      {restore && (
        <button className="dm-marker dm-undo" type="button" onClick={() => change(restore, true)}>
          Отменить правку маркера
        </button>
      )}
      {(message || fault) && <span role="alert">{message || 'Пометка не сохранена на устройстве.'}</span>}
      {term && <Definition term={term} close={() => explain(undefined)} />}
    </>
  );
}

export function BookTools({ chapter, player }: { chapter: Chapter; player: Player }) {
  const genre =
    !allBandBooks.includes(chapter.id) &&
    Object.entries(styleBooks).find(([, ids]) => ids.includes(chapter.id))?.[0];
  const trackSession = ['p45', 'p46'].includes(chapter.id);
  const { note, patch, fault } = useNote(chapter);
  const [term, explain] = useState<Term>();
  const terms = chapter.unit.project?.terms ?? [];
  const notes = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (location.hash === '#my-note' && notes.current) {
      notes.current.open = true;
      requestAnimationFrame(() => notes.current?.scrollIntoView());
    }
  }, []);
  return (
    <div className="dm-book-tools">
      <Handed />
      <details>
        <summary>Заняться практикой</summary>
        <div className="dm-book-practices">
          <a href={'/school/practice/?book=' + chapter.id + '&chapter=' + chapter.index}>Репетиция по TAB ↗</a>
          <a href={'/school/coach/?book=' + chapter.id + '&chapter=' + chapter.index + '&mode=short'}>
            Спросить по главе ↗
          </a>
          <a href="/school/doctor/">Разобрать ошибку ↗</a>
          {tunerBooks.includes(chapter.id) && <a href="/school/tuner/">Настроить гитару ↗</a>}
          {drillBooks.includes(chapter.id) && <a href="/school/drills/">Ритм и слух ↗</a>}
          {harmonyBooks.includes(chapter.id) && <a href="/school/harmony/">Мастерская гармонии ↗</a>}
          {['p01', 'p24', 'p25', 'p26', 'p39', 'p40', 'p49', 'p50', 'p79'].includes(chapter.id) && (
            <a href="/school/parts/">Разобрать электрогитару в 3D ↗</a>
          )}
          {stringBooks.includes(chapter.id) && <a href="/school/setup/">Настройка инструмента ↗</a>}
          {stringBooks.includes(chapter.id) && <a href="/school/strings/">Лаборатория струны ↗</a>}
          {['p44', 'p45', 'p46', 'p48', 'p79', 'p85', 'p97', 'p98'].includes(chapter.id) && (
            <a href="/school/chain/">Схема подключения ↗</a>
          )}
          {(rigBooks.includes(chapter.id) || stringBooks.includes(chapter.id)) && (
            <a href="/school/compare/">Библиотека тембров ↗</a>
          )}
          {rigBooks.includes(chapter.id) && <a href="/school/rig/">Сравнить эффекты ↗</a>}
          {bandBooks.includes(chapter.id) && (
            <a href={'/school/band/' + (genre ? '?style=' + genre : '')}>Игра с группой ↗</a>
          )}
          {studioBooks.includes(chapter.id) && (
            <a href={'/school/studio/' + (trackSession ? '?source=' + chapter.id : '')}>Моя студия ↗</a>
          )}
          <a href={'/school/offline/?book=' + chapter.id}>Сохранить без сети ↗</a>
          <a href="/tools/">Все тренажёры ↗</a>
        </div>
      </details>
      <label className="dm-timbre">
        Тембр{' '}
        <select value={player.timbre} onChange={(e) => player.tone(e.target.value as typeof player.timbre)}>
          <option value="model">Учебный синтез</option>
          <option value="nylon">Нейлон · сэмплы</option>
          <option value="electric">Электрогитара · сэмплы</option>
        </select>
      </label>
      <button
        className="dm-save"
        type="button"
        aria-pressed={note.saved}
        onClick={() => patch({ saved: !note.saved })}
      >
        {note.saved ? '★ В избранном' : '☆ Сохранить раздел'}
      </button>
      <details id="my-note" ref={notes}>
        <summary>{note.body ? 'Моя заметка' : 'Добавить заметку'}</summary>
        <div>
          <label>
            Заметка к разделу {chapter.index}
            <textarea
              rows={4}
              placeholder="На какой струне сложнее? С какого темпа продолжить?"
              maxLength={3000}
              value={note.body}
              onChange={(e) => patch({ body: e.target.value })}
            />
          </label>
          <small>
            Заметки сохраняются в этом браузере. Выделите фразу в разборе, чтобы отметить её цветом.
          </small>
        </div>
      </details>
      {!!terms.length && (
        <details>
          <summary>Словарь · {terms.length}</summary>
          <div>
            {terms.map((t) => (
              <button type="button" className="dm-gloss" key={t.name} onClick={() => explain(t)}>
                {t.name}
              </button>
            ))}
          </div>
        </details>
      )}
      {fault && <p role="alert">Браузер не сохранил изменения. Скопируйте заметку перед выходом.</p>}
      {term && <Definition term={term} close={() => explain(undefined)} />}
    </div>
  );
}
export function Notebook({ chapter, expanded = false }: { chapter: Chapter; expanded?: boolean }) {
  const { note, patch, fault } = useNote(chapter);
  const ref = useRef<HTMLDetailsElement>(null);
  const project = chapter.unit.project;
  useEffect(() => {
    if (ref.current && project?.exam && new URLSearchParams(location.search).get('exam') === '1') {
      ref.current.open = true;
      const timer = window.setTimeout(() => {
        ref.current?.querySelector('summary')?.focus({ preventScroll: true });
        ref.current?.scrollIntoView({ block: 'start' });
      }, 160);
      return () => clearTimeout(timer);
    }
  }, [chapter.index]);
  if (!project) return null;
  const { exam, check, next } = project;
  return (
    <section className="dm-tasks" aria-label="Практика к главе">
      <details>
        <summary>Домашнее задание {note.homework ? '✓' : ''}</summary>
        <div className="dm-work">
          <p>{project.assignment}</p>
          <h4>Контрольная попытка</h4>
          <p>{project.repeat}</p>
          <label>
            <input
              type="checkbox"
              checked={note.homework}
              onChange={(e) => patch({ homework: e.target.checked })}
            />
            Выполнил самостоятельно
          </label>
          <a href={'/api/editions/' + chapter.id + '/notebook.pdf'} download>
            Скачать рабочую тетрадь · лист {chapter.index} ↓
          </a>
        </div>
      </details>
      {['p45', 'p46'].includes(chapter.id) && (
        <details>
          <summary>Дорожки для работы в студии · {chapter.id === 'p45' ? '4' : '8'} WAV</summary>
          <div className="dm-work">
            <h4>{chapter.id === 'p45' ? 'Два движения навстречу' : 'Переулок'}</h4>
            <p>
              {chapter.id === 'p45'
                ? 'Бас, ответы, счёт и контрольная смесь к главе 24.'
                : 'Два дубля мелодии, три партии сопровождения, повторы, счёт и контрольная смесь.'}{' '}
              Импортируйте от нуля без растяжения. Включайте REF отдельно для сверки.
            </p>
            <small>
              80 BPM · 4/4 · 27 секунд · PCM 24 кГц, 16 бит. Авторское упражнение из записанных отдельных нот.
            </small>
            <a href={'/school/studio/?source=' + chapter.id}>Открыть дорожки в студии ↗</a>
            <a href={'/api/editions/' + chapter.id + '/tracks.zip'} download>
              Скачать дорожки и инструкцию · ZIP ↓
            </a>
          </div>
        </details>
      )}
      {!!project.sources?.length && (
        <details>
          <summary>Источники и инструкции · {project.sources.length}</summary>
          <div className="dm-work">
            <small>
              Дополнительные материалы к книге на сайтах производителей и организаций. Откроются в новой
              вкладке.
            </small>
            {project.sources.map(([name, href]) => (
              <p key={href}>
                <a rel="noopener noreferrer" target="_blank" href={href}>
                  {name} ↗
                </a>
              </p>
            ))}
          </div>
        </details>
      )}
      {check && (
        <details>
          <summary>Промежуточная проверка {note.pass ? '✓' : ''}</summary>
          <div className="dm-work">
            <p>{check.task}</p>
            <details>
              <summary>Проверить результат</summary>
              <p>{check.pass}</p>
              <label>
                <input
                  type="checkbox"
                  checked={note.pass}
                  onChange={(e) => patch({ pass: e.target.checked })}
                />
                Получилось без подсказки
              </label>
            </details>
          </div>
        </details>
      )}
      {exam && (
        <details className="dm-final" ref={ref} open={expanded || undefined}>
          <summary>
            Итоговая работа · {exam.title} {exam.criteria.every((_, i) => note.checked.includes(i)) ? '✓' : ''}
          </summary>
          <div className="dm-work">
            <p>{exam.setup}</p>
            <h4>{exam.task}</h4>
            <ol>
              {exam.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <details>
              <summary>
                Как проверить себя · {exam.criteria.filter((_, i) => note.checked.includes(i)).length} из{' '}
                {exam.criteria.length}
              </summary>
              {exam.criteria.map((rule, i) => (
                <label key={i}>
                  <input
                    type="checkbox"
                    checked={note.checked.includes(i)}
                    onChange={(e) =>
                      patch({
                        checked: e.target.checked ? [...note.checked, i] : note.checked.filter((k) => k !== i),
                      })
                    }
                  />
                  {rule}
                </label>
              ))}
              <small>Отметки отражают вашу оценку исполнения.</small>
            </details>
            {exam.errors.map((e) => (
              <details key={e.symptom}>
                <summary>{e.symptom}</summary>
                <p>{e.fix}</p>
              </details>
            ))}
            <h4>Сыграйте в новых условиях</h4>
            <p>{exam.transfer}</p>
            {next && (
              <>
                <h4>Связь с другой книгой</h4>
                <p>{exam.related.why}</p>
                <a href={next.href}>
                  {next.title} · гл. {exam.related.chapter} ↗
                </a>
              </>
            )}
          </div>
        </details>
      )}
      {fault && <p role="alert">Отметки действуют до перезагрузки.</p>}
    </section>
  );
}
