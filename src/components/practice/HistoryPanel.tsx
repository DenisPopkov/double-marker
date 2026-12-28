import { useState } from 'react';
import { challengeModes, levelText, percent, topics, type Attempt } from '../../music/challenge';
import { historyStats, maximumHistory } from '../../music/history';

type Props = { history: Attempt[]; available: boolean; clear: () => void };
const groupOrder = [...challengeModes, 'diagnostic'] as const;
const date = (at: number) =>
  new Date(at).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
export default function HistoryPanel({ history, available, clear }: Props) {
  const [confirm, setConfirm] = useState(false);
  const [expand, setExpand] = useState(false);
  const overall = historyStats(history);
  return (
    <section className="rf-block cg-history" id="history">
      <div className="rf-columns">
        <div>
          <p className="eyebrow">На этом устройстве</p>
          <h2>Моя статистика</h2>
        </div>
        <p>
          {available
            ? 'Храним последние ' +
              maximumHistory +
              ' завершённых попыток в этом браузере. В историю входят тема, уровень, дата и счёт. Ответы и результаты по чужим ссылкам в неё не попадают.'
            : 'Хранилище браузера недоступно. Вы можете пройти задания и сохранить карточку результата.'}
        </p>
      </div>
      {history.length ? (
        <div>
          <div className="cg-totals">
            <div>
              <span className="label">Попыток</span>
              <strong>{overall.attempts}</strong>
            </div>
            <div>
              <span className="label">Верно</span>
              <strong>
                {overall.points} / {overall.total}
              </strong>
            </div>
            <div>
              <span className="label">Точность</span>
              <strong>{overall.accuracy}%</strong>
            </div>
          </div>
          <div className="cg-groups">
            {groupOrder.flatMap((mode) =>
              (['basic', 'plus'] as const).map((level) => {
                const summary = historyStats(history, mode, level);
                if (!summary.attempts) return null;
                return (
                  <div className="cg-group" key={mode + level}>
                    <div>
                      <h3>{mode === 'diagnostic' ? 'Проверка знаний' : topics[mode].title}</h3>
                      <span>
                        {mode === 'diagnostic' ? 'Восемь тем' : levelText[level]} · Попыток {summary.attempts}
                      </span>
                    </div>
                    <span aria-hidden="true" className="cg-band">
                      <i style={{ width: summary.accuracy + '%', backgroundColor: topics[mode].accent }} />
                    </span>
                    <b>Точность {summary.accuracy}%</b>
                    <small>Рекорд {summary.best}%</small>
                  </div>
                );
              }),
            )}
          </div>
          <p className="mt-hint">
            Точность — доля верных ответов среди всех вопросов. Рекорд — лучший процент за одну попытку в этой
            теме на выбранном уровне.
          </p>
          <details className="rf-explain cg-recent">
            <summary>Последние попытки</summary>
            <ol>
              {history.slice(0, expand ? maximumHistory : 5).map((entry, i) => (
                <li key={i}>
                  <span>{date(entry.at)}</span>
                  <strong>
                    {entry.mode === 'diagnostic'
                      ? 'Проверка знаний'
                      : topics[entry.mode].title + ' · ' + levelText[entry.level]}
                  </strong>
                  <span>
                    {entry.points} / {entry.total}
                  </span>
                  <b>{percent(entry)}%</b>
                </li>
              ))}
            </ol>
            {history.length > 5 && (
              <button type="button" className="mt-link" onClick={() => setExpand(!expand)}>
                {expand ? 'Только последние пять ↑' : 'Все попытки ↓'}
              </button>
            )}
          </details>
          {confirm ? (
            <div className="cg-confirm">
              <p>
                Удалить все результаты тренировок и диагностики из истории этого браузера? Восстановить их здесь
                не получится.
              </p>
              <div className="mt-actions">
                <button type="button" className="btn ink" onClick={() => setConfirm(false)}>
                  Оставить
                </button>
                <button
                  type="button"
                  className="mt-link"
                  onClick={() => {
                    setConfirm(false);
                    setExpand(false);
                    clear();
                  }}
                >
                  Удалить историю
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="mt-link" onClick={() => setConfirm(true)}>
              Очистить историю
            </button>
          )}
        </div>
      ) : (
        available && (
          <p className="cg-no-data" role="status">
            Здесь появятся завершённые тренировки и общий результат проверки знаний.
          </p>
        )
      )}
    </section>
  );
}
