import { useEffect, useState } from 'react';
import { api, problem } from '../../lib/api';
import {
  doctorGroups,
  type DoctorCard,
  type DoctorSession,
  type DoctorStep,
  type DoctorEnd,
} from '../doctor-model';
import type { Guide } from './types';

function Interview({ session }: { session: DoctorSession }) {
  const [trail, record] = useState<number[]>([]);
  let step: DoctorStep | DoctorEnd = session.first;
  const labels: string[] = [];
  for (const i of trail) {
    if (step.kind === 'end') break;
    const answer: DoctorStep['choices'][number] = step.choices[i];
    labels.push(answer.label);
    step = answer.next;
  }
  return (
    <div className="co-activity">
      {session.warning && <p className="co-caution">{session.warning}</p>}
      {!!labels.length && <p className="dm-caption">Вы отметили «{labels.join('» → «')}»</p>}
      <div aria-live="polite" aria-atomic="true">
        {step.kind === 'step' ? (
          <>
            <p>{step.instruction}</p>
            <p>
              <b>{step.ask}</b>
            </p>
            <div className="dm-options">
              {step.choices.map((item, k) => (
                <button key={k} onClick={() => record([...trail, k])}>
                  {item.label}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <h3>{step.title}</h3>
            <p>{step.action}</p>
            <p>
              <b>Самопроверка. </b>
              {step.check}
            </p>
          </>
        )}
      </div>
      <div className="co-links">
        {trail.length > 0 && (
          <button onClick={() => record(trail.slice(0, -1))} className="dm-under">
            ← Изменить ответ
          </button>
        )}
        <a className="dm-under" href={'/school/doctor/?issue=' + session.id}>
          Открыть полный разбор ↗
        </a>
      </div>
    </div>
  );
}
type Props = { guide: Guide; issue?: string; revise: () => void };
export function Trouble({ guide, issue, revise }: Props) {
  const [options, list] = useState<DoctorCard[]>([]);
  const [id, select] = useState(issue || '');
  const [session, update] = useState<DoctorSession>();
  const [error, fail] = useState('');
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    void api<DoctorCard[]>('/api/school/doctor', undefined, ctrl.signal)
      .then((rows) => {
        if (!ctrl.signal.aborted) list(rows);
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) fail(problem(e));
      });
    return () => ctrl.abort();
  }, [attempt]);
  useEffect(() => {
    if (!id || id === 'recall') return;
    const ctrl = new AbortController();
    void api<DoctorSession>(`/api/school/doctor/${id}`, undefined, ctrl.signal)
      .then((row) => {
        if (!ctrl.signal.aborted) update(row);
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) fail(problem(e));
      });
    return () => ctrl.abort();
  }, [id, attempt]);
  const relevant = options.filter((o) => o.sources.some((x) => x.href === guide.href));
  const choose = (next: string) => {
    fail('');
    update(undefined);
    select(next);
  };
  return (
    <div className="co-trouble">
      <label>
        Что сейчас мешает
        <select value={id} onChange={(e) => choose(e.currentTarget.value)}>
          <option value="">Выберите свой случай</option>
          <option value="recall">Не могу вспомнить материал главы</option>
          {doctorGroups.map((group) => (
            <optgroup label={group} key={group}>
              {options
                .filter((x) => x.group === group)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      {!id && !!relevant.length && (
        <div className="dm-options">
          {relevant.map((x) => (
            <button key={x.id} onClick={() => choose(x.id)}>
              {x.title}
            </button>
          ))}
        </div>
      )}
      {id === 'recall' ? (
        <div className="co-activity">
          <h3>Восстановите один фрагмент</h3>
          <p>
            Назовите своими словами, чему посвящена глава «{guide.name}». Потом попробуйте заполнить пропуск в
            коротком разборе.
          </p>
          <button onClick={revise} className="dm-under">
            Проверить по памяти →
          </button>
          <a href="/read/muzykalnaya-pamyat/?chapter=13" className="dm-under">
            Как проверить себя после перерыва ↗
          </a>
        </div>
      ) : error ? (
        <p role="alert">
          {error}{' '}
          <button
            className="dm-under"
            onClick={() => {
              fail('');
              retry(attempt + 1);
            }}
          >
            Повторить
          </button>
        </p>
      ) : id ? (
        session?.id === id ? (
          <Interview key={id} session={session} />
        ) : (
          <p role="status">Открываем разбор…</p>
        )
      ) : (
        <p className="dm-caption">
          Проверьте звук или движение. Следующий вопрос зависит от вашего ответа. Ответы остаются в этой
          вкладке.
        </p>
      )}
    </div>
  );
}
