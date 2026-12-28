import { useEffect, useState } from 'react';
import type { BookDetails } from './model';
type Entry = { date: string; tempo: string; rating: string; remark: string; clean: string; attempts: string };
const key = (day: number) => 'dm.practice.p21.' + day;
const cycleKey = (cycle: number) => 'dm.practice.p21.goal.' + cycle;
const updated = 'dm-journal-change';
const ratings = ['Пока трудно', 'С подсказкой', 'Самостоятельно', 'Без ошибок дважды'];
const cycles = [1, 2, 3];
function read(day: number): Entry {
  const blank = { date: '', tempo: '', rating: '', remark: '', clean: '', attempts: '' };
  try {
    const saved = JSON.parse(localStorage.getItem(key(day)) || 'null');
    if (saved) {
      for (const k of Object.keys(blank) as (keyof Entry)[])
        if (typeof saved[k] === 'string') blank[k] = saved[k];
      if (!ratings.includes(blank.rating)) blank.rating = '';
    }
  } catch {
    /* The print journal works without local storage. */
  }
  return blank;
}
function goal(cycle: number) {
  try {
    return localStorage.getItem(cycleKey(cycle)) || '';
  } catch {
    return '';
  }
}
const all = () => Array.from({ length: 90 }, (_, i) => read(i + 1));
const result = (v: Entry) =>
  [
    v.date,
    v.tempo && v.tempo + ' уд/мин',
    v.clean && v.attempts && v.clean + ' из ' + v.attempts + ' чисто',
    v.rating,
  ]
    .filter(Boolean)
    .join(' · ');
const isFilled = (v: Entry) => Object.values(v).some(Boolean);

export function DayPicker({
  pages,
  current,
  jump,
}: {
  pages: NonNullable<BookDetails['paper']>;
  current?: number;
  jump: (chapter: number, sheet: number) => void;
}) {
  const [entries, refresh] = useState(all);
  useEffect(() => {
    const sync = () => refresh(all());
    window.addEventListener(updated, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(updated, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  const days = pages.filter((p) => p.day && p.leaf);
  const next = entries.findIndex((v) => !v.rating) + 1;
  const go = (day: number) => {
    const p = days.find((v) => v.day === day);
    if (p?.leaf) jump(p.chapter, p.leaf);
  };
  return (
    <nav className="journal-map" aria-label="План на 90 дней">
      <div className="journal-jump">
        <label>
          Занятие
          <select
            aria-label="Перейти к дню"
            value={current || 0}
            onChange={(e) => go(Number(e.currentTarget.value))}
          >
            <option value={0} disabled>
              Выберите день
            </option>
            {cycles.map((cycle) => (
              <optgroup key={cycle} label={'Цикл ' + cycle}>
                {days.slice(30 * (cycle - 1), 30 * cycle).map((d) => (
                  <option key={d.day} value={d.day}>
                    {entries[d.day! - 1].rating ? '✓ ' : ''}
                    {d.title}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <button type="button" className="ac-text" onClick={() => go(next || 90)}>
          {next ? 'Открыть день ' + next + ' →' : 'К итогам 90-го дня →'}
        </button>
      </div>
      <details>
        <summary>Мои занятия · {entries.filter((v) => v.rating).length} из 90</summary>
        <p>
          Отметка появится после выбора оценки. После перерыва вернитесь к ближайшему незавершённому занятию.
        </p>
        {cycles.map((cycle) => {
          const end = cycle * 30,
            start = end - 30;
          const records = entries.slice(start, end);
          return (
            <div className="journal-period" key={cycle}>
              <div>
                <strong>Цикл {cycle}</strong>
                <span>{records.filter((v) => v.rating).length} / 30</span>
              </div>
              {goal(cycle) && <p>{goal(cycle)}</p>}
              <div className="journal-grid">
                {records.map((v, i) => {
                  const d = start + i + 1;
                  return (
                    <button
                      type="button"
                      key={d}
                      aria-label={days[d - 1].title + ' · ' + (result(v) || 'Без отметки')}
                      aria-current={d === current ? 'step' : undefined}
                      className={v.rating ? 'recorded' : ''}
                      onClick={() => go(d)}
                    >
                      {d}
                      {v.rating && <sup>✓</sup>}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
        <div className="journal-comparison">
          {[1, 30, 60, 90].map((n) => (
            <button type="button" key={n} onClick={() => go(n)}>
              <b>День {n}</b> {result(entries[n - 1]) || 'Добавить результат'}
            </button>
          ))}
        </div>
      </details>
    </nav>
  );
}
export function Journal({ day }: { day: number }) {
  const cycle = Math.ceil(day / 30);
  const [value, change] = useState(() => read(day)),
    [stored, flag] = useState(true);
  const [target, edit] = useState(() => goal(cycle)),
    [saved, report] = useState(true);
  function store(key: string, text: string) {
    try {
      if (text) localStorage.setItem(key, text);
      else localStorage.removeItem(key);
      window.dispatchEvent(new Event(updated));
      return true;
    } catch {
      return false;
    }
  }
  const field = (name: keyof Entry, data: string) => {
    const entry = { ...value, [name]: data };
    change(entry);
    flag(store(key(day), isFilled(entry) ? JSON.stringify(entry) : ''));
  };
  function download() {
    const entries = all();
    entries[day - 1] = value;
    const text = ['Двойная метка · мой дневник занятий'];
    for (const i of cycles) {
      const aim = i === cycle ? target : goal(i);
      const logs = entries.slice(i * 30 - 30, i * 30);
      if (!aim && !logs.some(isFilled)) continue;
      text.push('', 'Цикл ' + i + ' · отмечено ' + logs.filter((l) => l.rating).length + ' из 30');
      if (aim) text.push('Цель — ' + aim);
      for (const [j, v] of logs.entries()) {
        if (!isFilled(v)) continue;
        text.push('', 'День ' + (i * 30 - 29 + j) + ' · ' + (result(v) || 'без оценки'));
        if (v.remark) text.push(v.remark);
      }
    }
    const file = new Blob(['\uFEFF' + text.join('\r\n') + '\r\n'], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = 'guitar-journal.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }
  const invalid = !!(value.clean && value.attempts && Number(value.clean) > Number(value.attempts));
  return (
    <section className="ac-journal">
      <h4>День {day} · мой результат</h4>
      <label>
        Цель цикла {cycle}
        <input
          type="text"
          maxLength={200}
          value={target}
          placeholder="Например, четыре ровных повтора при 60 уд/мин"
          onChange={(e) => {
            edit(e.target.value);
            report(store(cycleKey(cycle), e.target.value));
          }}
        />
      </label>
      <div className="day-data">
        <label>
          Дата
          <input type="date" value={value.date} onChange={(e) => field('date', e.target.value)} />
        </label>
        <label>
          Темп
          <input
            type="text"
            inputMode="numeric"
            maxLength={3}
            placeholder="уд/мин"
            value={value.tempo}
            onChange={(e) => field('tempo', e.target.value.replace(/\D/g, ''))}
          />
        </label>
        <label>
          Оценка
          <select value={value.rating} onChange={(e) => field('rating', e.target.value)}>
            {['', ...ratings].map((t) => (
              <option key={t} value={t}>
                {t || 'Выбрать'}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="journal-count">
        <label>
          Чистых повторов
          <input
            aria-invalid={invalid}
            type="text"
            inputMode="numeric"
            maxLength={3}
            value={value.clean}
            onChange={(e) => field('clean', e.target.value.replace(/\D/g, ''))}
          />
        </label>
        <label>
          Всего попыток
          <input
            type="text"
            inputMode="numeric"
            maxLength={3}
            value={value.attempts}
            onChange={(e) => field('attempts', e.target.value.replace(/\D/g, ''))}
          />
        </label>
      </div>
      {invalid && <p role="alert">Чистых повторов больше, чем попыток. Проверьте оба числа.</p>}
      <label>
        Что повторить
        <textarea
          rows={2}
          maxLength={600}
          value={value.remark}
          onChange={(e) => field('remark', e.target.value)}
        />
      </label>
      <div>
        <small role="status">
          {stored && saved
            ? 'Записи хранятся в этом браузере'
            : 'Не удалось сохранить в браузере. Скачайте записи сейчас.'}
        </small>{' '}
        <button className="ac-text" type="button" onClick={download}>
          Скачать мои записи
        </button>
      </div>
    </section>
  );
}
