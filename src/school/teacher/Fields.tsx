import {useWording} from '../orientation/useLeft';
import { useState } from 'react';
import { useContent } from './data';
import { recordAt, type Step, type Volume } from './model';
type Props = {
  books: Volume[];
  s: Step;
  index: number;
  patch: (next: Partial<Step>) => void;
  print: () => void;
};
function Count({
  label,
  value,
  max,
  save,
}: {
  label: string;
  value: number;
  max: number;
  save: (n: number) => void;
}) {
  const [raw, edit] = useState<string>();
  return (
    <label>
      {label}
      <input
        type="number"
        min={1}
        max={max}
        inputMode="numeric"
        value={raw ?? value}
        onChange={(e) => {
          const str = e.target.value,
            n = Number(str);
          edit(str);
          if (n >= 1 && n <= max && Number.isInteger(n)) save(n);
        }}
        onBlur={() => {
          if (raw && Number.isFinite(+raw)) save(Math.min(max, Math.max(1, Math.round(+raw))));
          edit(undefined);
        }}
      />
    </label>
  );
}
export function Fields({ books, s, index, patch, print }: Props) {
  const word=useWording();
  const { data, message, reload } = useContent([s], false);
  const lesson = data[0]?.chapter.unit,
    entry = recordAt(books, s)!;
  const question = lesson?.tasks[s.quiz - 1];
  return (
    <div className="tc-fields">
      <div className="tc-between">
        <span className="dm-tag">
          {entry.book.id.toUpperCase()} · Глава {s.chapter} · С. {entry.page}
        </span>
        <a className="tc-line" href={entry.url} target="_blank" rel="noreferrer">
          Глава ↗
        </a>
      </div>
      <p>{entry.book.title}</p>
      <div className="tc-schedule">
        <label>
          Этап
          <input
            placeholder={'Занятие ' + (index + 1)}
            maxLength={54}
            value={s.period}
            onChange={(e) => patch({ period: e.target.value })}
          />
        </label>
        <label>
          Срок сдачи
          <input
            type="date"
            value={s.due}
            min="0001-01-01"
            max="9999-12-31"
            onChange={(e) => {
              if (e.target.validity.valid) patch({ due: e.target.value });
            }}
          />
        </label>
        <Count label="Минут за раз" value={s.minutes} max={180} save={(minutes) => patch({ minutes })} />
        <Count label="Сколько раз" value={s.sessions} max={31} save={(sessions) => patch({ sessions })} />
      </div>
      {message && (
        <p role="alert">
          {message}{' '}
          <button className="tc-line" onClick={reload}>
            Повторить
          </button>
        </p>
      )}
      <label>
        Домашнее задание
        <textarea
          maxLength={480}
          rows={3}
          value={s.task}
          placeholder="Опишите, что нужно сделать"
          onChange={(e) => patch({ task: e.target.value })}
        />
      </label>
      {lesson ? (
        <div className="tc-source">
          <strong>Из книги</strong> {word(lesson.tryIt)}
          <div>
            {s.task.trim() ? (
              <button className="tc-line" onClick={() => patch({ task: '' })}>
                Вернуть задание из книги
              </button>
            ) : (
              <button className="tc-line" onClick={() => patch({ task: lesson.tryIt })}>
                Взять за основу
              </button>
            )}
          </div>
          {!s.task.trim() && <p>Это задание попадёт в комплект, пока поле выше пустое.</p>}
        </div>
      ) : (
        !message && <p role="status">Открываем упражнение из главы…</p>
      )}
      <label>
        Как проверить результат
        <textarea
          maxLength={300}
          rows={2}
          placeholder="Например, два чистых перехода на скорости 60 ударов в минуту"
          value={s.pass}
          onChange={(e) => patch({ pass: e.target.value })}
        />
      </label>
      <label>
        Контрольный вопрос
        <select value={s.quiz} onChange={(e) => patch({ quiz: Number(e.target.value) as Step['quiz'] })}>
          <option value="0">Без вопроса</option>
          {[1, 2].map((n) => (
            <option key={n} value={n}>
              Вопрос {n}
              {lesson?.tasks[n - 1]?.ear ? ' · на слух' : ''}
            </option>
          ))}
        </select>
      </label>
      {question && (
        <p className="tc-source">
          {word(question.ask)}{' '}
          <a className="tc-line" href={entry.url + '&task=' + s.quiz} target="_blank" rel="noreferrer">
            Открыть вопрос ↗
          </a>
        </p>
      )}
      <label>
        Личная заметка преподавателя
        <textarea
          rows={2}
          value={s.note}
          placeholder="Останется в вашей копии"
          maxLength={500}
          onChange={(e) => patch({ note: e.target.value })}
        />
      </label>
      <a className="tc-line tc-return" href="#tc-catalogue">
        Добавить следующую главу ↑
      </a>
      <div className="tc-between">
        <label className="tc-check">
          <input type="checkbox" checked={s.done} onChange={(e) => patch({ done: e.target.checked })} />{' '}
          Выполнено
        </label>
        <button className="tc-line" onClick={print}>
          Лист для ученика ↗
        </button>
      </div>
    </div>
  );
}
