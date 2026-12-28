import { useState } from 'react';
import { countText } from '../../data/topics';
import {
  byDay,
  metrics,
  metric,
  byExercise,
  stamp,
  monthName,
  dateWords,
  measurements,
  compareMonth,
  sign,
  type Metric,
  type Scored,
} from './model';

type Points = ReturnType<typeof byDay>;
const percent = (n?: number) => (n === undefined ? '—' : n + '%');
const short = (date: string) => date.slice(5).split('-').reverse().join('.');
function Plot({
  data,
  kind,
  day,
  change,
}: {
  data: Points;
  kind: Metric;
  day: string;
  change: (s: string) => void;
}) {
  const [name, unit] = metrics[kind],
    bpm = kind === 'bpm';

  const active = data.findIndex((d) => d.date === day);
  const index = active === -1 ? data.length - 1 : active;
  const point = data[index],
    start = data[0],
    last = data[data.length - 1];
  const values = data.map((x) => x.value);
  const min = bpm ? Math.max(0, Math.floor(Math.min(...values) / 10) * 10 - 10) : 0;
  const max = bpm ? Math.ceil(Math.max(...values) / 10) * 10 + 10 : 100;
  const x = (i: number) => (data.length < 2 ? 300 : 10 + (580 * i) / (data.length - 1));
  const y = (v: number) => 10 + (156 * (max - v)) / (max - min);
  const line = values.map((v, i) => [x(i), y(v)].join(',')).join(' ');
  const delta = last.value - start.value;
  return (
    <section className="gp-plot" data-kind={kind}>
      <div className="gp-scoreline">
        <h3>{name}</h3>
        {data.length > 1 && (
          <b>
            {sign(delta)} {bpm ? unit : 'п. п.'}
          </b>
        )}
      </div>
      <p className="gp-big">
        {point.value} <small>{unit}</small>
      </p>
      <div className="gp-art">
        <div className="gp-axis">
          {[max, (min + max) / 2, min].map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        <svg
          viewBox="0 0 600 176"
          preserveAspectRatio="none"
          role="img"
          aria-label={
            name +
            '. Средние по дням. ' +
            (data.length > 10
              ? dateWords(start.date) +
                ' — ' +
                start.value +
                ' ' +
                unit +
                '. ' +
                dateWords(last.date) +
                ' — ' +
                last.value +
                ' ' +
                unit +
                '. Для всех дат используйте ползунок или таблицу.'
              : data.map((r) => dateWords(r.date) + ' — ' + r.value + ' ' + unit).join('. '))
          }
          onPointerDown={(event) => {
            const bounds = event.currentTarget.getBoundingClientRect();
            const i = Math.round(
              ((((event.clientX - bounds.left) * 600) / bounds.width - 10) * (data.length - 1)) / 580,
            );
            change(data[Math.max(0, Math.min(data.length - 1, i))].date);
          }}
        >
          {[10, 88, 166].map((y) => (
            <line key={y} className="gp-hair" x1={0} y1={y} x2={600} y2={y} />
          ))}
          {data.length > 1 && (
            <>
              <polygon fill="currentColor" opacity="0.09" points={'10,166 ' + line + ' 590,166'} />
              <polyline
                points={line}
                vectorEffect="non-scaling-stroke"
                strokeWidth="3"
                stroke="currentColor"
                strokeLinejoin="round"
                fill="none"
              />
            </>
          )}
          <path stroke="currentColor" strokeDasharray="5 6" d={'M' + x(index) + ' 5v161'} />
          {values.map((v, i) => (
            <circle
              key={i}
              r={index === i ? 8 : data.length < 26 ? 5 : 2}
              cx={x(i)}
              cy={y(v)}
              fill={i === index ? 'currentColor' : '#fffdf6'}
              stroke="currentColor"
              strokeWidth={3}
            />
          ))}
        </svg>
      </div>
      <div className="gp-ends">
        <span>{short(start.date)}</span>
        {data.length > 1 && <span>{short(last.date)}</span>}
      </div>
      {data.length > 1 && (
        <input
          type="range"
          value={index}
          min={0}
          max={data.length - 1}
          aria-label={'Дата на графике · ' + name}
          aria-valuetext={dateWords(point.date) + ' · ' + point.value + ' ' + unit}
          onChange={(e) => change(data[+e.target.value].date)}
        />
      )}
      <p className="gp-small" aria-live="polite">
        {dateWords(point.date)} · {countText(point.n, 'попытка', 'попытки', 'попыток')}
      </p>
    </section>
  );
}
function Months({ items }: { items: Scored[] }) {
  const months = [...new Set(items.map((r) => stamp(r.at).slice(0, 7)))];
  const [from, setFrom] = useState(''),
    [to, setTo] = useState('');
  if (months.length < 2)
    return (
      <p className="gp-small">
        Для сравнения результатов по месяцам сохраните это упражнение ещё в одном месяце. Два звуковых дубля
        можно послушать уже сейчас.
      </p>
    );
  const a = months.includes(from) ? from : months.at(-2)!,
    b = months.includes(to) ? to : months.at(-1)!;
  const comp = compareMonth(items, a, b);
  const change =
    comp.a.score !== undefined && comp.b.score !== undefined ? comp.b.score - comp.a.score : undefined;
  return (
    <section className="gp-months">
      <h3>Два месяца рядом</h3>
      <div className="gp-duo">
        {[a, b].map((value, i) => {
          const x = i ? comp.b : comp.a;
          return (
            <div className="gp-period" key={i}>
              <label>
                Месяц {i ? 'Б' : 'А'}
                <select value={value} onChange={(e) => (i ? setTo : setFrom)(e.currentTarget.value)}>
                  {months.map((name) => (
                    <option key={name} value={name}>
                      {monthName(name)}
                    </option>
                  ))}
                </select>
              </label>
              <h4>{percent(x.score)}</h4>
              <p>
                Сравнимых попыток · {x.common} из {x.count}
              </p>
              <p>Дней с оценкой · {x.days}</p>
              <p>Лучший темп при результате от 80% · {x.fastest ? x.fastest + ' уд/мин' : '—'}</p>
            </div>
          );
        })}
      </div>
      <p role="status">
        {a === b
          ? 'Для сравнения выберите два разных месяца.'
          : change === undefined
            ? 'Одинаковых темпов пока нет. Повторите это же упражнение при том же темпе.'
            : 'Б относительно А · ' +
              sign(change) +
              ' п. п. Сравниваем одинаковые условия. ' +
              comp.shared.map((n) => (n === undefined ? 'Без метронома' : n + ' уд/мин')).join(', ')}
      </p>
      <p className="gp-small">
        Для каждого общего темпа считаем среднюю оценку, затем даём всем таким темпам одинаковый вес. Лучший
        темп указан по всем попыткам месяца.
      </p>
    </section>
  );
}
function Accuracy({ items }: { items: Scored[] }) {
  const total = measurements(items);
  if (!total.count) return null;
  return (
    <div className="gp-record">
      <h3>Точность исполнения</h3>
      <p>
        В ритме <strong>{percent(total.tempo)}</strong> · {total.pulse} из {total.count} ожидаемых атак
      </p>
      {total.judged > 0 && (
        <p>
          По высоте <strong>{percent(total.pitch)}</strong> · {total.inTune} из {total.judged} проверенных
        </p>
      )}
      <p>
        Пропущено · {total.missed} &nbsp; Лишних · {total.extra}
      </p>
      <p className="gp-small">
        Дублей с разбором · {total.attempts}. Учитываем число звуков, а не среднее процентов.{' '}
        {['listener', 'race'].includes(items[0].tool)
          ? 'В разборе и игре пропуск снижает обе доли.'
          : 'Высоту считаем только там, где её удалось измерить.'}{' '}
        Громкий фон может повлиять на распознавание.
      </p>
    </div>
  );
}
export function Trend({ items }: { items: Scored[] }) {
  const groups = byExercise(items);
  const [day, change] = useState('');
  const [choice, set] = useState(''),
    [tempo, filter] = useState('all');
  const current = groups.find((g) => g.id === choice) ?? groups[0];
  if (!current)
    return (
      <div className="gp-blank">
        <h3>Первый дубль станет точкой отсчёта</h3>
        <p>
          Откройте «Разбор игры». Сыграйте фразу или загрузите свой файл. После проверки нажмите «В журнал».
          Повторите эту же фразу в другой день, чтобы увидеть изменение.
        </p>
        <a className="btn mini ink" href="/school/listener/?exercise=single&tempo=60">
          Сыграть на одной струне ↗
        </a>
      </div>
    );
  const rows = current.items;
  const rates = [...new Set(rows.flatMap((r) => (r.bpm ? [r.bpm] : [])))].sort((a, b) => a - b);
  const selected = rates.includes(+tempo) ? tempo : 'all';
  const chosen = rows.filter((x) => selected === 'all' || String(x.bpm) === selected);
  const plots: Metric[] = rates.length ? ['bpm', 'score'] : ['score'];
  return (
    <>
      <div className="gp-filter">
        <label>
          Тренажёр и упражнение
          <select
            value={current.id}
            onChange={(e) => {
              set(e.currentTarget.value);
              filter('all');
              change('');
            }}
          >
            {groups.map((g) => (
              <option value={g.id} key={g.id}>
                {g.label} · {g.items.length}
              </option>
            ))}
          </select>
        </label>
        {!!rates.length && (
          <label>
            Темп
            <select
              value={selected}
              onChange={(e) => {
                filter(e.target.value);
                change('');
              }}
            >
              <option value="all">Все темпы</option>
              {rates.map((n) => (
                <option key={n} value={n}>
                  {n} уд/мин
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <section className={'gp-plots' + (plots.length === 1 ? ' gp-only' : '')} aria-label="Динамика по дням">
        {plots.map((m) => (
          <Plot kind={m} day={day} change={change} key={current.id + m + selected} data={byDay(chosen, m)} />
        ))}
      </section>
      <p className="gp-small">
        Одна точка — среднее за день занятий. Промежутки без попыток пропускаем. Изменение указано от первого
        дня к последнему.{' '}
        {selected === 'all' && rates.length > 1
          ? 'Чтобы сравнить точность при одинаковой скорости, выберите один темп.'
          : ''}
      </p>
      <Accuracy items={chosen} />
      <Months key={current.id + selected} items={chosen} />
      <details className="gp-table">
        <summary>Все оценки этого упражнения · {chosen.length}</summary>
        <div className="gp-scroll" tabIndex={0} role="region" aria-label="Оценки и скорость по датам">
          <table>
            <thead>
              <tr>
                <th>Дата</th>
                <th>Уд/мин</th>
                <th>Итог</th>
                <th>Ритм</th>
                <th>Высота</th>
                <th>Что получилось</th>
              </tr>
            </thead>
            <tbody>
              {chosen
                .slice()
                .reverse()
                .map((r, i) => (
                  <tr key={i}>
                    <th scope="row">
                      {new Date(r.at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}
                    </th>
                    <td>{r.bpm ?? '—'}</td>
                    <td>{r.score}%</td>
                    <td>{percent(metric(r, 'pulse'))}</td>
                    <td>{percent(metric(r, 'pitch'))}</td>
                    <td>{r.detail}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
