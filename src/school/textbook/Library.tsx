import { useEffect, useRef, useState, type ReactNode, type SubmitEvent } from 'react';
import { stageRef, type Index } from './catalog';
import {
  bookBytes,
  colors,
  limit,
  makeBook,
  progress,
  receiveDraft,
  safeText,
  type Hue,
  type Textbook,
} from './model';

export const starters = [
  {
    title: 'Первый чистый звук',
    goal: 'Сесть с гитарой, найти нужную струну и сыграть чистую ноту медиатором.',
    color: 'sun',
    refs: ['sound-01', 'hands-02', 'guitars-02', 'word.pick', 'hands-05', 'p01.1', 'p01.1.1', 'p01.1.q1'],
  },
  {
    title: 'Слышать пульс',
    goal: 'Прочитать такт и удержать пульс, пока звучит вторая гитара.',
    color: 'sea',
    refs: ['word.pulse', 'rhythm-01', 'rhythm-02', 'p02.2', 'p02.2.1', 'p07.6.q2'],
  },
  {
    title: 'Звук электрогитары',
    goal: 'Подключить гитару к комбику, сравнить чистый звук с перегрузом и выровнять громкость.',
    color: 'clay',
    refs: ['guitars-05', 'cables-01', 'practice-350', 'amps-05', 'word.overdrive', 'pedals-02'],
  },
] satisfies { title: string; goal: string; color: Hue; refs: string[] }[];
export function Dialog({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const holder = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = holder.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={holder}
      aria-labelledby="tv-dialog-title"
      className={'tv-modal' + (wide ? ' tv-wide' : '')}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="tv-head">
        <h2 id="tv-dialog-title">{title}</h2>
        <button className="tv-x" type="button" aria-label="Закрыть" onClick={close}>
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Artwork({ hue = 'sun' }: { hue?: Hue }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 360 368" className="tv-art" data-hue={hue}>
      <g transform="translate(120 47) rotate(12 100 134)" stroke="#18191b" strokeWidth="2.5">
        <rect width="194" height="269" x="3" y="8" rx="4" fill="#18191b" />
        <rect width="194" height="269" y="4" rx="4" fill="#fff9e8" />
        <rect width="194" height="269" y="-3" rx="4" fill="#668cff" />
        <path d="M146-2v268" strokeWidth="13" />
      </g>
      <g transform="translate(81 37) rotate(2 102 141)" stroke="#18191b" strokeWidth="2.5">
        <rect width="204" height="281" x="3" y="8" rx="3" fill="#18191b" />
        <rect width="204" height="281" y="4" rx="3" fill="#fff9e8" />
        <rect width="204" height="281" y="-3" rx="3" fill="#ff6236" />
        <path d="M18-2v280 M161-2v280" />
      </g>
      <g transform="translate(37 33) rotate(-9 108 145)" stroke="#17191c" strokeWidth="2.5">
        <path fill="#17191c" d="M6 2H216L223 12V299H6Z" />
        <rect width="215" height="290" x="3" y="5" rx="3" fill="#fffae8" />
        <rect width="215" height="290" rx="3" fill="var(--jacket)" />
        <path d="M18 0v290 M200 0v290" strokeWidth="1.5" />
        <path d="M28 30H188H28V110H188" fill="none" />
        <path d="M39 47H170M39 63H152M39 79H108" strokeWidth="9" />
        <path d="M39 95H86" strokeWidth="2" />
        <circle cx="135" cy="197" r="62" fill="none" />
        <circle cx="135" cy="197" r="55" fill="#17191c" />
        <path d="M0 172H80V222H0Z" fill="#17191c" />
        <path
          d="M0 178H173M0 186H173M0 194H173M0 201H173M0 208H173M0 215H173"
          stroke="#fff9e8"
          strokeWidth="1.5"
        />
        <path d="M173 174v46" stroke="#fff9e8" strokeWidth="5" />
        <circle cx="37" cy="263" r="5" />
        <circle cx="54" cy="263" r="5" />
      </g>
    </svg>
  );
}
export function BookForm({
  draft,
  heading,
  submit,
  ok,
  close,
  info,
}: {
  draft: Textbook;
  heading: string;
  submit: string;
  ok: (book: Textbook) => void;
  close: () => void;
  info?: string;
}) {
  const [title, name] = useState(draft.title),
    [goal, aim] = useState(draft.goal),
    [color, choose] = useState(draft.color);
  const [message, tell] = useState('');
  function commit(e: SubmitEvent) {
    e.preventDefault();
    if (!title.trim() || !safeText(title, 80) || !safeText(goal, 240))
      return tell('Нужно название. Уберите из полей длинные ссылки или данные доступа.');
    ok({ ...draft, title: title.trim(), goal: goal.trim(), color });
  }
  return (
    <Dialog title={heading} close={close}>
      <form onSubmit={commit} className="tv-form">
        {info && <p>{info}</p>}
        <label>
          Название
          <input
            value={title}
            placeholder="Мои занятия"
            maxLength={80}
            onChange={(e) => name(e.target.value)}
            required
          />
        </label>
        <label>
          Цель <span className="tv-hint">· по желанию</span>
          <textarea value={goal} onChange={(e) => aim(e.target.value)} maxLength={240} rows={3} />
        </label>
        <fieldset>
          <legend>Цвет обложки</legend>
          <div className="tv-row">
            {(Object.keys(colors) as Hue[]).map((c) => (
              <label key={c} className="tv-hue" data-hue={c}>
                <input type="radio" name="color" checked={color === c} onChange={() => choose(c)} />
                {colors[c]}
              </label>
            ))}
          </div>
        </fieldset>
        {!!draft.pages.length && <p>Записей в подборке · {draft.pages.length}</p>}
        {message && <p role="alert">{message}</p>}
        <button className="tv-btn tv-dark" type="submit">
          {submit}
        </button>
      </form>
    </Dialog>
  );
}

type HomeProps = {
  index: Index;
  known: Set<string>;
  saved: string[];
  books: Textbook[];
  entry: string;
  open: (book: Textbook, fresh?: boolean) => void;
};
export function Library({ index, known, saved, books, entry, open }: HomeProps) {
  const [program, select] = useState(index.programs.find((p) => p.id === entry)?.id ?? index.programs[0].id);
  const [proposal, propose] = useState<{ draft: Textbook; file?: boolean; info?: string }>();
  const [error, warn] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const course = index.programs.find((p) => p.id === program)!;
  function fromProgram() {
    propose({
      draft: makeBook(
        course.title,
        course.stages.map((_, i) => stageRef(program, i)),
        course.goal,
        'sea',
      ),
      info: 'Задания и критерии каждого этапа войдут вместе с главами.',
    });
  }
  function fromSaved() {
    propose({
      draft: makeBook('На репетицию', saved.slice(0, limit), '', 'clay'),
      info:
        'Включены избранные упражнения, главы с пометками и термины. Личные заметки в учебник не копируются.' +
        (saved.length > limit
          ? ' В первый том попадут первые ' +
            limit +
            ' записей из ' +
            saved.length +
            '. Выбрать другие материалы можно через фильтр «Моё избранное».'
          : ''),
    });
  }
  useEffect(() => {
    if (entry === program) fromProgram();
    if (entry === 'saved') {
      if (saved.length) fromSaved();
      else warn('Пока нет избранных материалов. Нажмите «На репетицию» в уроке или добавьте главу в закладки.');
    }
  }, []);
  async function upload(file: File) {
    try {
      if (file.size > bookBytes) throw Error('Файл больше 512 КБ.');
      const draft = receiveDraft(await file.text(), known);
      warn('');
      propose({
        draft,
        file: true,
        info:
          'Добавится отдельная копия. Личных пометок · ' +
          draft.pages.filter((p) => p.note).length +
          '. Пройдено · ' +
          progress(draft).done +
          '. Уже сохранённые книги останутся на месте.',
      });
    } catch (error) {
      warn((error as Error).message);
    }
  }
  return (
    <div className="tv-home">
      <div className="tv-hero">
        <div>
          <div className="tv-kicker">● ● &nbsp; Мастерская гитариста</div>
          <h1>Мой учебник</h1>
          <p>
            Соберите занятия из разных книг. Добавьте упражнения и&nbsp;свои пометки, скачайте учебник со звуком
            или распечатайте его.
          </p>
          <div className="tv-row">
            <button type="button" className="tv-btn tv-dark" onClick={() => propose({ draft: makeBook('') })}>
              + Создать учебник
            </button>
            <button type="button" className="tv-btn" onClick={() => input.current?.click()}>
              Открыть JSON
            </button>
            <input
              ref={input}
              type="file"
              hidden
              aria-label="Файл состава учебника"
              accept=".json,application/json"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void upload(f);
              }}
            />
          </div>
          {error && <p role="alert">{error}</p>}
        </div>
        <Artwork />
      </div>
      {books.length > 0 && (
        <section className="tv-owned">
          <h2>Моя полка</h2>
          {books.map((v) => {
            const { done, total } = progress(v);
            return (
              <button
                className="tv-owned-one"
                data-hue={v.color}
                key={v.id}
                type="button"
                onClick={() => open(v)}
              >
                <span className="tv-spine" aria-hidden="true" />
                <span className="tv-descr">
                  <strong>{v.title}</strong>
                  <small>
                    {new Date(v.updated).toLocaleDateString('ru-RU')} · Пройдено {done} из {total}
                  </small>
                </span>
                <span>Открыть ↗</span>
              </button>
            );
          })}
        </section>
      )}
      <section className="tv-start">
        <h2>Начните с подборки</h2>
        <div className="tv-starters">
          {starters.map((s, i) => (
            <button
              key={s.title}
              type="button"
              data-hue={s.color}
              className="tv-topic"
              onClick={() => propose({ draft: makeBook(s.title, s.refs, s.goal, s.color) })}
            >
              <span className="tv-number">
                0{i + 1} · Записей {s.refs.length} <span>↗</span>
              </span>
              <strong>{s.title}</strong>
              <span>{s.goal}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="tv-other">
        <div>
          <h2>Из программы</h2>
          <label>
            Программа
            <select value={program} onChange={(e) => select(e.target.value)}>
              {index.programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
          <p>{course.goal}</p>
          <button type="button" className="tv-btn" onClick={fromProgram}>
            Взять этапы · {course.stages.length}
          </button>
        </div>
        <div>
          <h2>Из избранного</h2>
          <p>
            Уроки и упражнения «На репетицию», главы с закладками или пометками и сохранённые термины попадут в
            один том.
          </p>
          {saved.length ? (
            <button type="button" className="tv-btn" onClick={fromSaved}>
              Собрать избранное · {saved.length}
            </button>
          ) : (
            <a className="tv-link" href="/lessons/">
              Выбрать урок ↗
            </a>
          )}
        </div>
      </section>
      <p className="tv-foot">
        Полка хранится в этом браузере. Скачайте JSON, чтобы перенести подборку на другое устройство и
        продолжить редактирование. Для чтения без сети сохраните HTML.
      </p>
      {proposal && (
        <BookForm
          draft={proposal.draft}
          heading={proposal.file ? 'Проверить файл' : 'Новый учебник'}
          submit={proposal.file ? 'Добавить копию' : 'Создать учебник'}
          close={() => propose(undefined)}
          ok={(volume) => open(volume, true)}
          info={proposal.info}
        />
      )}
    </div>
  );
}
