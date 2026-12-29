import {validTextbook} from './textbook/model';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  applyLocal,
  backup,
  collect,
  conflict,
  differences,
  prepare,
  selected,
  SyncError,
  unpack,
  type Change,
  type Choice,
  type Local,
} from './sync-data';
import { isRecord, kind, syncLimit } from './sync-schema';
import './sync.css';

type Review = {
  local: Local;
  rows: Change[];
  updated: string;
  hasText: boolean;
};
const labels: Record<string, string> = {
  'dm.pathway.v1':'Карта обучения и итоговые работы',
  'dm.unbox.v1':'Подготовка к первому занятию',
  'dm.reader.v1':'Тема, шрифт и маркер читалки',
  'dm.stand.v1':'Настройки пюпитра',
  'dm.monitor.v1':'Поправка входной задержки',
  'dm.ear.queue.v1':'Повторение в слуховом практикуме',
  'dm.band.marks.v1':'Избранные пьесы и освоенные партии',
  'dm.runway.v1':'Рекорды игры «Линия атаки»',
  'dm.month.v1': 'Первые 30 дней',
  'dm.workbooks.v1': 'Место чтения в тетрадях',
  'dm.shelf.v1': 'Книги и тетради на полке',
  'dm.intro.v1': 'Вводное занятие',
  'dm.recall.v1': 'Проверки через 7 и 30 дней',
  'dm.lessons.v1': 'Завершённые уроки',
  'dm.recent.v1': 'Последний урок',
  'dm.practice.v1': 'Результаты тренажёров',
  'dm.school.profile.v1': 'Настройки плана',
  'dm.school.log.v1': 'История занятий',
  'dm.school.saved.v1': 'Избранное',
  'dm.school.run.v1': 'Попытки в мастерских',
  'dm.awards.v1': 'Добровольные испытания',
  'dm.school.programs.v1': 'Этапы учебных программ',
};
function label(key: string) {
  const id = key.split('.').at(-1)!;
  switch (kind(key)) {
    case 'volume': return 'Мой учебник · '+id.slice(-5);
    case 'note':
      return key.split('.')[3].toUpperCase() + ' · раздел ' + id + ' · мои отметки';
    case 'bookmark':
      return id.toUpperCase() + ' · место чтения';
    case 'journal':
      return 'Дневник · день ' + id;
    case 'goal':
      return 'Цель цикла ' + id;
    default:
      return labels[key];
  }
}
const lang: Record<string, string> = {
  start: 'первые шаги',
  rhythm: 'ритм',
  chords: 'аккорды',
  ear: 'слух',
  solo: 'соло',
  sound: 'звук',
  writing: 'сочинение',
  stage: 'сцена',
  acoustic: 'акустика',
  classical: 'классика',
  electric: 'электрогитара',
  bass: 'бас-гитара',
  none: 'без инструмента',
  technique: 'техника',
  theory: 'теория',
  improv: 'импровизация',
  notes: 'ноты',
  diagnostic: 'диагностика',
  intervals: 'интервалы',
  basic: 'основы',
  plus: 'сложнее',
  read: 'чтение',
  task: 'задания',
  practice: 'практика',
};
const word = (v: unknown) => lang[String(v)] ?? String(v);
const counts = (v: unknown) => (isRecord(v) ? Object.keys(v).length : 0);
const when = (date: string) =>
  new Date(date).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
function description(key: string, value: unknown): string {
  if (validTextbook(value,key)) return [value.title,value.goal,...value.pages.map((p,i)=>[i+1,p.title||p.ref,p.note,p.done?'Готово':''].filter(Boolean).join(' · '))].join('\n');
  if (Array.isArray(value)) {
    if (key === 'dm.school.run.v1')
      return (
        value
          .map((e) =>
            [
              when(new Date(e.at).toISOString()),
              e.exercise,
              e.detail,
              e.score !== undefined ? e.score + '%' : '',
            ]
              .filter(Boolean)
              .join(' · '),
          )
          .join('\n') || 'Нет записей'
      );
    if (key === 'dm.school.log.v1')
      return (
        value
          .map((e) => [e.date, word(e.skill), e.minutes + ' мин', e.quality + '/3', e.source].join(' · '))
          .join('\n') || 'Нет записей'
      );
    if (key === 'dm.practice.v1')
      return (
        value
          .map((e) =>
            [when(new Date(e.at).toISOString()), word(e.mode), word(e.level), e.points + '/' + e.total].join(
              ' · ',
            ),
          )
          .join('\n') || 'Нет попыток'
      );
    return value.length ? value.join(', ') : 'Пусто';
  }
  if (key === 'dm.recall.v1') return 'Тем с датой завершения — ' + counts(value);
  if (!isRecord(value)) return String(value ?? '');
  if (key === 'dm.workbooks.v1')
    return Object.entries(value)
      .map(([id, mark]) => id + ' · ' + mark)
      .join(', ');
  if (key === 'dm.school.profile.v1')
    return [
      word(value.goal),
      value.minutes + ' мин',
      word(value.instrument),
      value.hand === 'left' ? 'левша' : 'правша',
      'уровень ' + value.level,
    ].join(' · ');
  if(key==='dm.pathway.v1')return 'Навыков '+counts(value.done)+' из 49 · итоговых работ '+counts(value.exams)+' из 7';
  if (key === 'dm.awards.v1') {
    const all = Object.values(value);
    const active = all.filter((v) => v === 'active').length;
    return 'В работе · ' + active + '. Получено наград · ' + (all.length - active);
  }
  if (key === 'dm.month.v1') {
    const days = isRecord(value.done)
      ? Object.entries(value.done).map(([day, date]) => 'День ' + day + ' · ' + date)
      : [];
    const checks = isRecord(value.checks)
      ? Object.entries(value.checks)
          .filter(([, steps]) => Array.isArray(steps) && steps.length)
          .map(([day, steps]) => 'День ' + day + ' · шаги ' + (steps as number[]).map((i) => i + 1).join(', '))
      : [];
    return [
      'День ' + value.day + ' · ' + word(value.instrument) + ' · пройдено ' + counts(value.done),
      ...days,
      ...checks,
    ].join('\n');
  }
  if (key === 'dm.intro.v1')
    return [
      word(value.instrument),
      value.left ? 'левша' : 'правша',
      value.done
        ? 'готово · ' + word(value.completedWith ?? value.instrument)
        : 'шаг ' + (Number(value.step) + 1),
      Array.isArray(value.heard) && value.heard.length ? 'струны ' + value.heard.join(', ') : '',
    ]
      .filter(Boolean)
      .join(' · ');
  if (kind(key) === 'bookmark')
    return [
      'Раздел ' + value.chapter,
      word(value.panel),
      value.sheet ? 'лист ' + value.sheet : '',
      value.form ? 'форма ' + value.form : '',
      'задание ' + value.task,
      'позиция ' + value.scroll,
      value.finished ? 'прочитано' : '',
      Array.isArray(value.done) && value.done.length ? 'решено ' + value.done.join(', ') : '',
    ]
      .filter(Boolean)
      .join(' · ');
  if (kind(key) === 'journal')
    return (
      [
        [
          value.date,
          value.tempo ? value.tempo + ' уд/мин' : '',
          value.rating,
          value.clean || value.attempts ? (value.clean || 0) + ' из ' + (value.attempts || '—') : '',
        ]
          .filter(Boolean)
          .join(' · '),
        value.remark,
      ]
        .filter(Boolean)
        .join('\n') || 'Без отметок'
    );
  if (kind(key) === 'note') {
    const marked = isRecord(value.highlights) ? Object.values(value.highlights).flat().length : 0;
    return [
      [
        value.updated,
        value.saved ? 'избранное' : '',
        value.homework ? 'домашнее задание' : '',
        value.pass ? 'зачёт' : '',
        Array.isArray(value.checked) && value.checked.length
          ? 'критерии ' + value.checked.map((n) => n + 1).join(', ')
          : '',
        marked ? 'выделений ' + marked : '',
      ]
        .filter(Boolean)
        .join(' · '),
      value.body,
    ]
      .filter(Boolean)
      .join('\n');
  }
  return '';
}
function Changes({ row, choice, onSelect }: { row: Change; choice: Choice; onSelect: (c: Choice) => void }) {
  const group = useId();
  const options: Partial<Record<Choice, string>> = {
    incoming: 'Взять из файла',
    ...(row.merge !== undefined ? { merge: 'Объединить на устройстве' } : {}),
    skip: conflict(row) ? 'Оставить как есть' : 'Пропустить',
  };
  return (
    <div className="dm-sync-record">
      <div>
        <b>{label(row.key)}</b>
        {conflict(row) && <span className="dm-sync-badge">Разные версии</span>}
        <details>
          <summary>Посмотреть записи</summary>
          {[
            [row.local, 'На устройстве'],
            [row.incoming, 'В файле'],
            [row.merge, 'После объединения'],
          ].map(
            ([value, caption]) =>
              value !== undefined && (
                <div key={String(caption)}>
                  <b>{String(caption)}</b>
                  <p>{description(row.key, value)}</p>
                </div>
              ),
          )}
        </details>
      </div>
      <label htmlFor={group}>
        <span className="sr-only">Действие для записи «{label(row.key)}»</span>
        <select id={group} value={choice} onChange={(e) => onSelect(e.currentTarget.value as Choice)}>
          {Object.entries(options).map(([value, title]) => (
            <option key={value} value={value}>
              {title}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
function signal(keys: string[]) {
  for (const key of keys) window.dispatchEvent(new CustomEvent('dm:learn', { detail: { key } }));
  window.dispatchEvent(new CustomEvent('dm:sync', { detail: { keys } }));
  window.dispatchEvent(new Event('dm-journal-change'));
  window.dispatchEvent(new Event('dm-shelf-change'));
}

export function Sync() {
  const [review, setReview] = useState<Review>();
  const [choices, choose] = useState<Record<string, Choice>>({});
  const [text, include] = useState(false);
  const [status, say] = useState('');
  const [warning, alert] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const pending = useRef<AbortController | null>(null);
  const mounted = useRef(false);
  function clear() {
    setReview(undefined);
    choose({});
    alert('');
    say('');
  }
  useEffect(() => {
    mounted.current = true;
    const clearReview = () => {
      pending.current?.abort();
      clear();
      include(false);
    };
    const invalidate = (event: Event) => {
      const key = event instanceof StorageEvent ? event.key : (event as CustomEvent).detail?.key;
      if (!review || busy || pending.current || (key && !kind(key))) return;
      setReview(undefined);
      alert('Данные изменились в браузере. Перед переносом сверьте их ещё раз.');
    };
    window.addEventListener('storage', invalidate);
    window.addEventListener('dm:learn', invalidate);
    window.addEventListener('pagehide', clearReview);
    return () => {
      mounted.current = false;
      window.removeEventListener('storage', invalidate);
      window.removeEventListener('dm:learn', invalidate);
      window.removeEventListener('pagehide', clearReview);
    };
  }, [review, busy]);
  useEffect(
    () => () => {
      pending.current?.abort();
    },
    [],
  );
  const pull = useMemo(() => prepare(review?.rows ?? [], choices), [review, choices]);
  const count = Object.keys(pull).length;
  const conflictCount = review?.rows.filter(conflict).length ?? 0;
  async function run(action: (c: AbortController) => Promise<void>) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    say('');
    alert('');
    try {
      await action(controller);
    } catch (error) {
      if (controller.signal.aborted || !mounted.current) return;
      if (error instanceof SyncError) {
        setReview(undefined);
        alert(error.message);
      } else if (error instanceof DOMException)
        alert('Браузер не дал доступ к хранилищу или файлу. Проверьте разрешения.');
      else alert('Не удалось завершить сверку. Выберите файл ещё раз.');
    } finally {
      pending.current = null;
      if (mounted.current) setBusy(false);
    }
  }
  function open(file: File) {
    return run(async (c) => {
      clear();
      if (file.size > syncLimit) throw new SyncError('Для переноса подходит JSON объёмом до 4 МБ.');
      const local = collect(localStorage, text);
      const data = await file.text();
      if (c.signal.aborted) return;
      const other = unpack(data, text);
      setReview({
        local,
        rows: differences(local, other.items),
        updated: other.updated,
        hasText: other.hasText,
      });
    });
  }
  function save() {
    if (!review || !count) return;
    return run(async () => {
      const imported = applyLocal(localStorage, review.local, pull);
      clear();
      signal(imported);
      say('Из файла перенесено записей на устройство — ' + count + '.');
    });
  }
  function exportFile() {
    return run(async () => {
      const local = collect(localStorage, text);
      if (!Object.keys(local.items).length) throw new SyncError('Подходящих записей для экспорта пока нет.');
      const data = backup(local.items, text);
      const link = document.createElement('a');
      const url = URL.createObjectURL(new Blob([data], { type: 'application/json;charset=utf-8' }));
      link.href = url;
      link.download = 'double-marker-progress-' + new Date().toISOString().slice(0, 10) + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      say(
        'Подготовлено записей — ' +
          Object.keys(local.items).length +
          '. Файл JSON храните у себя.' +
          (local.blocked.length
            ? ' Пропущено некорректных или защищённых записей — ' + local.blocked.length + '.'
            : ''),
      );
    });
  }
  return (
    <section className="dm-sync" aria-labelledby="dm-sync-heading" aria-busy={busy}>
      <h2 id="dm-sync-heading">Перенести прогресс</h2>
      <p>
        Скачайте файл JSON и откройте его здесь на другом устройстве. В нём будут полка, закладки, выделения,
        история занятий и отметки о прохождении уроков и программ.
      </p>
      <label className="dm-sync-opt">
        <input
          type="checkbox"
          checked={text}
          disabled={busy}
          onChange={(e) => {
            clear();
            include(e.currentTarget.checked);
          }}
        />
        Включить мои заметки, цели, комментарии дневника, результаты мастерских и личные учебники
      </label>
      <p className="dm-caption">
        {text
          ? 'Заметки попадут в файл открытым текстом. Храните его у себя.'
          : 'Тексты заметок останутся на устройстве.'}{' '}
        В копию входят только данные занятий. Для личных учебников сохраняются состав и пометки. Тексты изданий, выбранные ответы и звук в неё не входят.
      </p>
      <div className="dm-sync-controls">
        <button className="btn ink" type="button" onClick={exportFile} disabled={busy}>
          Скачать JSON
        </button>
        <button type="button" onClick={() => input.current?.click()} disabled={busy}>
          Загрузить JSON
        </button>
        <input
          hidden
          type="file"
          accept=".json,application/json"
          ref={input}
          aria-label="Выбрать файл прогресса"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = '';
            if (file) void open(file);
          }}
        />
      </div>
      <p className="dm-caption">
        Сверка проходит в браузере. Вы увидите различия и сами выберете, какие записи перенести.
      </p>
      {status && (
        <p className="dm-sync-ok" role="status">
          {status}
        </p>
      )}
      {busy && <p role="status">Проверяем записи…</p>}
      {warning && (
        <div role="alert" className="dm-sync-warn">
          {warning}
        </div>
      )}
      {review && (
        <div className="dm-sync-review">
          <h3>Сверка с файлом</h3>
          <p role="status">
            Копия от {when(review.updated)}.{' '}
            {review.rows.length ? 'Различий — ' + review.rows.length + '.' : 'Нет различий для переноса.'}
          </p>
          {!text && review.hasText && (
            <p className="dm-caption">В копии есть личные заметки. Их текст исключён из сверки.</p>
          )}
          {review.local.blocked.length > 0 && (
            <p className="dm-sync-warn">
              Пропущены некорректные и защищённые записи. Проверьте их вручную.{' '}
              {review.local.blocked.map(label).join(', ')}.
            </p>
          )}
          {conflictCount > 0 && (
            <p className="dm-sync-warn">
              Разных версий одной записи — {conflictCount}. Они останутся как есть, пока вы не выберете нужную.
              При замене предыдущая версия исчезнет. Сохраните файл перед переносом.
            </p>
          )}
          {review.rows.length > 0 && (
            <>
              <div className="dm-sync-list">
                {review.rows.map((row) => (
                  <Changes
                    key={row.key}
                    row={row}
                    choice={selected(row, choices)}
                    onSelect={(choice) => choose((current) => ({ ...current, [row.key]: choice }))}
                  />
                ))}
              </div>
              <p aria-live="polite" className="dm-caption">
                Выбрано записей для переноса — {count}.
              </p>
            </>
          )}
          <div className="dm-sync-controls">
            {review.rows.length > 0 && (
              <button type="button" className="btn ink" onClick={save} disabled={busy || !count}>
                Применить из файла
              </button>
            )}
            <button type="button" onClick={clear} disabled={busy}>
              Закрыть сверку
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
