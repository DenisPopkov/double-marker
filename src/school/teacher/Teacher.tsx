import { useWording } from '../orientation/useLeft';
import { useEffect, useState, useMemo, useRef } from 'react';
import { countText } from '../../data/topics';
import { download } from '../practice/recording';
import { Choose } from './Choose';
import { Fields } from './Fields';
import { Papers, PlanPages } from './Papers';
import { Pupil } from './Pupil';
import {
  blank,
  corrected,
  deskKey,
  emptyDesk,
  exportPlan,
  fileLimit,
  fromSample,
  fromSearch,
  homeworkTime,
  importPlan,
  maxSteps,
  move,
  number,
  parseDesk,
  period,
  recordAt,
  step,
  titleOf,
  type Basis,
  type Desk,
  type Selection,
  type Syllabus,
  type Volume,
} from './model';
import '../school.css';
import './teacher.css';

type Mode = 'build' | 'student' | 'print';
type Box = 'start' | 'files' | 'remove' | '';
type Props = { books: Volume[]; samples: Basis[] };
const summary = (v: Syllabus) =>
  countText(v.steps.length, 'занятие', 'занятия', 'занятий') + ' · ' + homeworkTime(v) + ' мин';
const blankPlan = (p: Syllabus) => !p.title && !p.goal && !p.group && !p.steps.length;
export function Teacher({ books, samples }: Props) {
  const word = useWording();
  const [desk, set] = useState(emptyDesk),
    [active, open] = useState(-1);
  const [seed, choose] = useState<Selection>();
  const [mode, view] = useState<Mode>('build'),
    [box, drawer] = useState<Box>('');
  const [template, select] = useState(samples[0].id);
  const [started, start] = useState(false),
    [stored, status] = useState(true);
  const [conflict, warn] = useState(false),
    [message, tell] = useState(''),
    [bad, error] = useState('');
  const [incoming, preview] = useState<ReturnType<typeof importPlan>>();
  const [named, name] = useState(false),
    [just, one] = useState<number>();
  const [undo, stash] = useState<{ plan: Syllabus; index: number }>();
  const seen = useRef<string | null>(null);
  const main = useRef<HTMLDivElement>(null);
  const total = useMemo(() => books.reduce((n, v) => n + v.chapters.length, 0), [books]);
  const current = desk.plans[desk.active];
  const reset = () => {
    open(-1);
    view('build');
    drawer('');
    preview(undefined);
    stash(undefined);
    name(false);
    error('');
    tell('');
  };
  function read() {
    try {
      const raw = localStorage.getItem(deskKey);
      const existing = raw && parseDesk(JSON.parse(raw), books);
      if (raw && !existing) throw Error();
      set(existing || emptyDesk());
      seen.current = raw;
      warn(false);
      status(true);
      reset();
    } catch {
      status(false);
      error('Не удалось прочитать сохранённые программы. Можно продолжать в этой вкладке и скачать копию.');
    }
  }
  useEffect(() => {
    read();
    choose(fromSearch(new URLSearchParams(location.search), books));
    start(true);
    const detect = (e: StorageEvent) => {
      if ((!e.key || e.key === deskKey) && e.newValue !== seen.current) warn(true);
    };
    window.addEventListener('storage', detect);
    return () => window.removeEventListener('storage', detect);
  }, []);
  function update(next: Desk, force = false) {
    set(next);
    try {
      const content = JSON.stringify(next);
      if (!force && localStorage.getItem(deskKey) !== seen.current) {
        warn(true);
        status(false);
        return;
      }
      localStorage.setItem(deskKey, content);
      seen.current = content;
      warn(false);
      status(true);
    } catch {
      status(false);
    }
  }
  function change(plan: Syllabus) {
    stash(undefined);
    tell('');
    update({ ...desk, plans: desk.plans.map((v, i) => (i === desk.active ? plan : v)) });
  }
  function changeView(next: Mode, idx?: number) {
    one(idx);
    view(next);
    drawer('');
    tell('');
    error('');
    requestAnimationFrame(() => main.current?.scrollIntoView({ block: 'start' }));
  }
  function create(plan: Syllabus, student = false) {
    const plans = blankPlan(current)
      ? desk.plans.map((v, i) => (i === desk.active ? plan : v))
      : [...desk.plans, plan];
    const index = blankPlan(current) ? desk.active : plans.length - 1;
    reset();
    update({ plans, active: index });
    open(plan.steps.length ? 0 : -1);
    if (student) view('student');
    tell('Открыта программа «' + titleOf(plan) + '».');
  }
  function deletePlan() {
    const plans = desk.plans.filter((_, n) => n !== desk.active);
    reset();
    update(plans.length ? { plans, active: Math.min(desk.active, plans.length - 1) } : emptyDesk());
    tell('Программа удалена с этого устройства.');
  }
  function history(plan: Syllabus, idx: number, info: string) {
    change(plan);
    stash({ plan: current, index: active });
    open(idx);
    tell(info);
    error('');
  }
  function add(list: Selection[], where = current.steps.length) {
    if (list.length + current.steps.length > maxSteps) {
      error('В этой программе уже много глав. Начните следующую программу.');
      return;
    }
    const items = current.steps.slice();
    items.splice(where, 0, ...list.map(step));
    const idx = where;
    history(
      { ...current, steps: items },
      idx,
      'Добавлено ' +
        countText(list.length, 'занятие', 'занятия', 'занятий') +
        '. Номер в плане · ' +
        (idx + 1) +
        '.',
    );
    choose(undefined);
    requestAnimationFrame(() => {
      const el = document.getElementById('tc-step-' + idx);
      if (el && el.getBoundingClientRect().top > window.innerHeight - 120 && window.innerWidth >= 980)
        el.scrollIntoView({ block: 'center' });
    });
  }
  function reposition(i: number, j: number) {
    history(
      { ...current, steps: move(current.steps, i, j) },
      active === i ? j : active === j ? i : active,
      'Занятие перемещено на позицию ' + (j + 1) + '.',
    );
    requestAnimationFrame(() =>
      document
        .getElementById('tc-step-' + j)
        ?.querySelector('button')
        ?.focus(),
    );
  }
  function erase(i: number) {
    history(
      { ...current, steps: current.steps.filter((_, n) => n !== i) },
      active === i ? -1 : active > i ? active - 1 : active,
      'Занятие убрано из плана.',
    );
  }
  async function load(file: File) {
    preview(undefined);
    error('');
    tell('');
    try {
      if (file.size > fileLimit) throw Error('Выберите программу объёмом до 4 МБ.');
      preview(importPlan(await file.text(), books));
    } catch (e) {
      error(e instanceof Error && /^[А-ЯЁ]/.test(e.message) ? e.message : 'Не удалось открыть файл программы.');
    }
  }
  function save(copy: boolean) {
    try {
      const data = exportPlan(current, copy, named);
      if (new Blob([data]).size > fileLimit) throw Error();
      download(
        new Blob([data], { type: 'application/json;charset=UTF-8' }),
        copy ? 'double-marker-teacher.json' : 'double-marker-homework.json',
      );
      error('');
      tell(
        copy
          ? 'Копия с личными записями подготовлена. Храните её у себя.'
          : 'Подготовлен файл ученика без личных заметок и отметок.',
      );
    } catch {
      error('Не удалось подготовить файл. Проверьте даты и длину программы.');
    }
  }
  function panel(k: Box) {
    drawer(box === k ? '' : k);
    name(false);
    tell('');
    error('');
    preview(undefined);
  }
  return (
    <div className="dm-school tc-app">
      <header className="dm-band dark grain">
        <div className="wrap">
          <div>
            <p className="dm-tag">Методическая мастерская · {books.length} книг</p>
            <h1>
              Режим <em>преподавателя</em>
            </h1>
            <p>
              Соберите программу из {total.toLocaleString('ru-RU')} глав. Назначьте ученику работу на дом и
              распечатайте комплект с упражнениями.
            </p>
            <div className="tc-shortcuts">
              <a className="dm-under" href="/programs/">
                Готовые программы ↗
              </a>
              <a className="dm-under" href="/school/ear/cards/">
                Задания на слух для печати ↗
              </a>
            </div>
          </div>
          <div className="tc-medal" aria-hidden="true">
            <span>
              <img src="/assets/cut-p42.webp" width="260" height="260" alt="" />
            </span>
          </div>
        </div>
      </header>
      <div className="wrap tc-work" data-own-controls="">
        {!started ? (
          <p role="status">Открываем ваши программы…</p>
        ) : (
          <>
            <section className="tc-library" aria-label="Мои программы">
              <div className="tc-top">
                <label>
                  Мои программы
                  <select
                    value={desk.active}
                    onChange={(e) => {
                      reset();
                      update({ ...desk, active: Number(e.target.value) });
                    }}
                  >
                    {desk.plans.map((v, i) => (
                      <option value={i} key={i}>
                        {number(i + 1)} · {titleOf(v)}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="btn mini ink" disabled={blankPlan(current)} onClick={() => create(blank())}>
                  ＋ Новая
                </button>
                <button className="tc-action" aria-expanded={box === 'start'} onClick={() => panel('start')}>
                  Из шаблона
                </button>
                <button className="tc-action" aria-expanded={box === 'files'} onClick={() => panel('files')}>
                  Файлы программы
                </button>
                <button className="tc-line" onClick={() => panel('remove')} aria-expanded={box === 'remove'}>
                  Удалить
                </button>
              </div>
              {box === 'start' && (
                <div className="tc-panel">
                  <h2>Готовая основа</h2>
                  <p>
                    В новую копию попадут этапы, упражнения и критерии самопроверки. Любой пункт можно изменить.
                  </p>
                  <label>
                    Шаблон программы
                    <select value={template} onChange={(e) => select(e.target.value)}>
                      {samples.map((p) => (
                        <option value={p.id} key={p.id}>
                          {p.title} · {p.stages.length} эт.
                        </option>
                      ))}
                    </select>
                  </label>
                  <p>{samples.find((p) => p.id === template)?.goal}</p>
                  <button
                    className="btn mini"
                    onClick={() => create(fromSample(samples.find((p) => p.id === template)!))}
                  >
                    Создать по шаблону
                  </button>
                </div>
              )}
              {box === 'remove' && (
                <div className="tc-panel">
                  <h2>Удалить «{titleOf(current)}»?</h2>
                  <p>
                    Этапы и личные заметки этой программы исчезнут из браузера. Для сохранения можно скачать
                    копию.
                  </p>
                  <div className="tc-actions">
                    <button className="btn mini ink" onClick={() => drawer('')}>
                      Оставить
                    </button>
                    <button className="tc-line" onClick={() => save(true)}>
                      Скачать мою копию
                    </button>
                    <button className="tc-line" onClick={deletePlan}>
                      Удалить программу
                    </button>
                  </div>
                </div>
              )}
              {box === 'files' && (
                <section className="tc-panel tc-files">
                  <h2>Передать программу</h2>
                  <p>
                    Ученик сможет открыть JSON на этой странице, пройти занятия и отмечать результат. В файл для
                    ученика не попадут ваши заметки и отметки. Для чтения без сайта откройте «Комплект» и
                    сохраните HTML.
                  </p>
                  {current.group && (
                    <label className="tc-check">
                      <input type="checkbox" checked={named} onChange={(e) => name(e.target.checked)} />{' '}
                      Включить подпись «{current.group}» в файл ученика
                    </label>
                  )}
                  <div className="tc-actions">
                    <button
                      className="btn mini ink"
                      disabled={!current.steps.length}
                      onClick={() => save(false)}
                    >
                      JSON для ученика ↓
                    </button>
                    <button className="tc-line" onClick={() => save(true)}>
                      Скачать мою копию
                    </button>
                    <button
                      className="tc-line"
                      onClick={() =>
                        create({ ...current, title: (titleOf(current) + ' · копия').slice(0, 96) })
                      }
                    >
                      Создать дубликат
                    </button>
                  </div>
                  <p className="dm-caption">
                    В вашей копии сохраняются и личные записи. Оба файла можно прочитать как обычный текст.
                    Проверьте содержимое перед передачей.
                  </p>
                  <label>
                    Открыть программу из JSON
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void load(f);
                      }}
                    />
                  </label>
                  {incoming && (
                    <div className="tc-import">
                      <b>
                        {titleOf(incoming.program)} · {summary(incoming.program)}
                      </b>
                      <p>
                        {incoming.kind === 'teacher' ? 'Личная копия.' : 'Задание для ученика.'} Текущая работа
                        сохранится отдельной программой.
                      </p>
                      <div className="tc-actions">
                        <button
                          className="btn mini"
                          onClick={() => create(incoming.program, incoming.kind === 'student')}
                        >
                          Открыть отдельной программой
                        </button>
                        <button className="tc-line" onClick={() => preview(undefined)}>
                          Отмена
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              )}
              <p className="tc-save" role="status">
                {stored && !conflict ? 'В этом браузере · автосохранение' : 'Изменения только в этой вкладке'}
                {message ? ' · ' + message : ''}
              </p>
              {bad && <p role="alert">{bad}</p>}
              {conflict && (
                <div role="alert" className="tc-panel">
                  <p>Программы менялись в другой вкладке. Скачайте нужную копию, затем выберите версию.</p>
                  <div className="tc-actions">
                    <button className="tc-action" onClick={read}>
                      Прочитать сохранённую
                    </button>
                    <button className="tc-line" onClick={() => update(desk, true)}>
                      Сохранить эту версию поверх другой
                    </button>
                  </div>
                </div>
              )}
              {!stored && !conflict && (
                <p role="alert">
                  Браузер не сохранил изменения. Откройте «Файлы программы» и скачайте копию перед уходом со
                  страницы.
                </p>
              )}
            </section>
            {mode !== 'print' && !!current.steps.length && (
              <section className="tc-warn tc-paper js-lens-skip" aria-hidden="true" inert>
                <PlanPages plan={current} books={books} start={0} steps={current.steps} name="" />
              </section>
            )}
            <div ref={main} className="tc-switch">
              <div role="group" aria-label="Режим работы">
                {(
                  [
                    ['build', 'Конструктор'],
                    ['student', 'Ученик'],
                    ['print', 'Комплект'],
                  ] as const
                ).map(([id, label]) => (
                  <button key={id} aria-pressed={mode === id} onClick={() => changeView(id)}>
                    {label}
                  </button>
                ))}
              </div>
              <b>{summary(current)}</b>
            </div>
            {mode === 'build' ? (
              <div className="tc-layout">
                <Choose books={books} add={add} seed={seed} latest={active} />
                <section className="tc-builder" aria-labelledby="tc-plan" id="my-syllabus">
                  <p className="dm-tag">02 · Домашние задания</p>
                  <h2 id="tc-plan">Ваш план</h2>
                  <div className="tc-title">
                    <label>
                      Название программы
                      <input
                        type="text"
                        value={current.title}
                        placeholder="Например, первые четыре аккорда"
                        maxLength={96}
                        onChange={(e) => change({ ...current, title: e.target.value })}
                      />
                    </label>
                    <label>
                      Ученик или группа
                      <input
                        type="text"
                        autoComplete="off"
                        placeholder="Можно без имени"
                        value={current.group}
                        maxLength={54}
                        onChange={(e) => change({ ...current, group: e.target.value })}
                      />
                    </label>
                  </div>
                  <label>
                    Цель программы
                    <textarea
                      maxLength={400}
                      rows={2}
                      placeholder="Что ученик сможет сыграть или объяснить к концу программы"
                      value={current.goal}
                      onChange={(e) => change({ ...current, goal: e.target.value })}
                    />
                  </label>
                  <div className="tc-between">
                    <span>
                      Выполнено {current.steps.filter((s) => s.done).length} из {current.steps.length}
                    </span>
                    {undo && (
                      <button
                        className="tc-line"
                        onClick={() => {
                          change(undo.plan);
                          open(undo.index);
                          stash(undefined);
                          tell('Изменение отменено.');
                        }}
                      >
                        Отменить изменение плана
                      </button>
                    )}
                  </div>
                  {!current.steps.length && (
                    <div className="tc-empty">
                      <h3>Первое занятие</h3>
                      <p>
                        Нажмите «+» у нужной главы. Добавьте ещё одну, чтобы связать теорию и практику. Порядок
                        можно менять.
                      </p>
                      <button className="tc-line" onClick={() => create(fromSample(samples[0]))}>
                        Начать с «{samples[0].title}» ↗
                      </button>
                    </div>
                  )}
                  <ol className="tc-plan">
                    {current.steps.map((s, i) => {
                      const record = recordAt(books, s)!;
                      return (
                        <li
                          key={i}
                          id={'tc-step-' + i}
                          data-active={active === i}
                          data-course-entry={s.book + '.' + s.chapter}
                        >
                          <div className="tc-step">
                            <button
                              className="tc-open"
                              aria-expanded={active === i}
                              onClick={() => open(active === i ? -1 : i)}
                            >
                              <b>{s.done ? '✓' : number(i + 1)}</b>
                              <span>
                                <small>
                                  {period(s, i)} · {s.sessions} × {s.minutes} мин
                                </small>
                                <strong>{word(record.title)}</strong>
                              </span>
                            </button>
                            <div role="group" aria-label={'Занятие ' + (i + 1)}>
                              <button
                                title="Выше"
                                aria-label={'Поднять занятие ' + (i + 1)}
                                disabled={!i}
                                onClick={() => reposition(i, i - 1)}
                              >
                                ↑
                              </button>
                              <button
                                title="Ниже"
                                aria-label={'Опустить занятие ' + (i + 1)}
                                disabled={i === current.steps.length - 1}
                                onClick={() => reposition(i, i + 1)}
                              >
                                ↓
                              </button>
                              <button
                                title="Убрать из плана"
                                aria-label={'Убрать занятие ' + (i + 1)}
                                onClick={() => erase(i)}
                              >
                                ×
                              </button>
                            </div>
                          </div>
                          {active === i && (
                            <Fields
                              key={s.book + s.chapter}
                              books={books}
                              s={s}
                              index={i}
                              patch={(patch) => change(corrected(current, i, patch))}
                              print={() => changeView('print', i)}
                            />
                          )}
                        </li>
                      );
                    })}
                  </ol>
                  {!!current.steps.length && (
                    <div className="tc-actions">
                      <button className="btn ink" onClick={() => changeView('print')}>
                        Подготовить комплект ↗
                      </button>
                      <button className="tc-line" onClick={() => changeView('student')}>
                        Глазами ученика
                      </button>
                    </div>
                  )}
                </section>
              </div>
            ) : !current.steps.length ? (
              <div className="tc-empty">
                <h2>Сначала добавьте главу</h2>
                <button className="tc-line" onClick={() => changeView('build')}>
                  К конструктору
                </button>
              </div>
            ) : mode === 'student' ? (
              <Pupil
                plan={current}
                books={books}
                mark={(i) => change(corrected(current, i, { done: !current.steps[i].done }))}
                print={(i) => changeView('print', i)}
              />
            ) : (
              <Papers key={just ?? -1} plan={current} books={books} only={just} />
            )}
          </>
        )}
      </div>
    </div>
  );
}
