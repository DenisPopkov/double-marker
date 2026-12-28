import { useEffect, useState } from 'react';
import { countText } from '../data/topics';
import { storeLocal } from './local';
import { progressGroups, reportKey, reports, toolLinks, type Report } from './tool-report';
import './practice-stats.css';

export function PracticeStats() {
  const [items, set] = useState<Report[]>([]),
    [confirm, ask] = useState(false),
    [problem, tell] = useState('');
  useEffect(() => {
    const refresh = () => set(reports());
    refresh();
    const events = ['dm:learn', 'dm:sync', 'storage', 'pageshow'];
    events.forEach((s) => window.addEventListener(s, refresh));
    return () => events.forEach((s) => window.removeEventListener(s, refresh));
  }, []);
  const groups = progressGroups(items);
  const focus = groups.filter((g) => g.last !== undefined && g.last < 80).sort((a, b) => a.last! - b.last!)[0];
  if (!groups.length)
    return (
      <div className="dm-reports">
        <h3>Результаты тренажёров</h3>
        <a className="dm-under" href="/school/progress/">
          Графики темпа, точность и сравнение записей ↗
        </a>
        <p>Здесь появятся сохранённые попытки. Начните с упражнения в любой книге.</p>
        <a className="dm-under" href="/school/practice/">
          Открыть практику по TAB ↗
        </a>
      </div>
    );
  return (
    <div className="dm-reports">
      <h3>Результаты тренажёров</h3>
      <a className="dm-under" href="/school/progress/">
        Графики темпа, точность и сравнение записей ↗
      </a>
      {focus && (
        <div className="run-tip">
          <b>Что повторить · {toolLinks[focus.tool][0]}</b>
          <p>{toolLinks[focus.tool][2]}</p>
          <a href={toolLinks[focus.tool][1]}>Повторить в тренажёре ↗</a>
        </div>
      )}
      {groups.map(({ tool, latest, points, change, last, count }) => (
        <div key={tool} className="run-group">
          <div className="dm-row">
            <strong>
              <a href={toolLinks[tool][1]}>{toolLinks[tool][0]} ↗</a>
            </strong>
            <span>{countText(count, 'попытка', 'попытки', 'попыток')}</span>
          </div>
          <p>
            {latest.exercise}
            {latest.bpm ? ' · ' + latest.bpm + ' BPM' : ''}
          </p>
          <small>{latest.detail}</small>
          {latest.execution?.uncertain && <p>Оценка исключена из графика из-за качества сигнала.</p>}
          {last !== undefined && (
            <div className="run-points">
              <div role="img" aria-label={'Результаты в процентах · ' + points.map((r) => r.score).join(', ')}>
                {points.map((r, i) => (
                  <i key={i} style={{ height: Math.max(4, r.score!) + '%' }} title={r.score + '%'} />
                ))}
              </div>
              <b>{last}%</b>
              {change !== null && <span>{(change > 0 ? '+' : '') + change} п. п.</span>}
            </div>
          )}
        </div>
      ))}
      <p className="dm-caption">
        Полоски показывают до восьми последних оценок одного упражнения в том же темпе и с тем же допуском.
        Записи звука в этот журнал не попадают.
      </p>
      <details>
        <summary>Все попытки · {items.length}</summary>
        <ol>
          {items
            .slice()
            .reverse()
            .map((row, i) => (
              <li key={i}>
                <time>
                  {new Date(row.at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}
                </time>
                <b>
                  {row.exercise}
                  {row.execution?.uncertain
                    ? ' · Сигнал неразборчив'
                    : row.score === undefined
                      ? ''
                      : ' · ' + row.score + '%'}
                </b>
                <small>{row.detail}</small>
              </li>
            ))}
        </ol>
        {confirm ? (
          <div className="actions">
            <button
              type="button"
              onClick={() => {
                if (!storeLocal(reportKey, [])) tell('Браузер не разрешил удалить историю.');
                ask(false);
              }}
            >
              Очистить на устройстве
            </button>
            <button type="button" onClick={() => ask(false)}>
              Отмена
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => ask(true)}>
            Удалить историю тренажёров
          </button>
        )}
        {problem && <p role="alert">{problem}</p>}
      </details>
    </div>
  );
}
