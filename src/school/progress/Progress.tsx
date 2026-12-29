import { useState, useEffect } from 'react';
import { countText } from '../../data/topics';
import { mapState, initialMap, type MapState, toMap } from '../../pathway/state';
import { today } from '../local';
import { reports, toolLinks, type Report } from '../tool-report';
import { profile, practiceLog, defaults, skills, goalSkills, type PracticeLog, type Profile } from '../profile';
import { windowOf, forecast, findings, planAdvice, dateWords, sign, type Scored } from './model';
import { Trend } from './Trend';
import { Duos } from './Duos';
import '../school.css';
import './progress.css';

type Snapshot = { now: string; items: Report[]; notes: PracticeLog[]; prefs: Profile; map: MapState };
function sample(): Snapshot {
  const prefs: Profile = { ...defaults, instrument: 'electric', goal: 'rhythm' };
  const noon = new Date();
  noon.setHours(12, 0, 0, 0);
  const ago = (days: number) => {
    const at = new Date(noon);
    at.setDate(noon.getDate() - days);
    return at;
  };
  const items: Report[] = [],
    notes: PracticeLog[] = [];
  const map: MapState = { active: 4, done: {}, exams: {} };
  for (let i = 0; i < 5; i++) map.done[i] = today(ago(18 - 4 * i));
  const rates = [60, 60, 64, 60, 64, 68, 64, 68, 72, 68, 72, 76, 72, 76, 80, 72, 80, 76, 80];
  rates.forEach((bpm, i) => {
    const date = ago(72 - i * 4),
      pulse = [4, 5, 5, 6, 5, 5, 6, 6, 5, 6, 6, 6, 7, 6, 6, 7, 6, 7, 7][i],
      inTune = i < 3 ? 5 : i < 7 ? 6 : 7;
    const score = Math.round((100 * (pulse + inTune)) / 14);
    items.push({
      at: +date,
      bpm,
      score,
      tool: 'listener',
      exercise: 'Одна струна',
      detail: 'Учебный пример · семь атак',
      execution: {
        ref: 'single',
        tolerance: 95,
        count: 7,
        judged: 7,
        pulse,
        inTune,
        missed: 0,
        extra: 0,
        uncertain: false,
      },
    });
    notes.push({
      date: today(date),
      skill: 'technique',
      source: 'listener',
      quality: i < 6 ? 2 : 3,
      minutes: 15,
    });
    if (i > 13)
      items.push({
        at: +date - 780000,
        bpm: 72,
        score: 60 + 3 * (i - 13),
        tool: 'rhythm',
        exercise: 'Синкопы',
        detail: 'Учебный пример · смещение акцента',
      });
  });
  return { now: today(), map, prefs, notes, items: items.sort((a, b) => a.at - b.at) };
}
function Next({ map, now }: { map: MapState; now: string }) {
  const f = forecast(map, now);
  const stage = f.stage;
  const target = stage?.remaining[0];
  return (
    <section className="gp-next">
      <p className="dm-tag">Карта обучения</p>
      <h2>
        {!stage
          ? 'Пройдены все уровни'
          : stage.remaining.length
            ? 'До проверки уровня'
            : 'Можно пройти проверку'}
      </h2>
      {stage && (
        <h3>
          {stage.i}. {stage.name}
        </h3>
      )}
      <div className="gp-ladder">
        {f.stages.map((s) => (
          <a
            key={s.i}
            href={toMap(s.i * 7)}
            aria-label={
              'Уровень ' +
              s.i +
              '. ' +
              s.name +
              '. Освоено ' +
              (s.size - s.remaining.length) +
              ' из ' +
              s.size +
              (s.pass ? '. Итоговая работа отмечена' : '')
            }
            aria-current={s.i === stage?.i ? 'step' : undefined}
          >
            <span>{s.i}</span>
            <i>
              <i style={{ width: 100 * (1 - s.remaining.length / s.size) + '%' }} />
            </i>
          </a>
        ))}
      </div>
      {stage ? (
        <>
          <p>
            Освоено {stage.size - stage.remaining.length} из {stage.size}. Итоговая работа{' '}
            {stage.pass ? 'отмечена.' : 'впереди.'}
          </p>
          {target ? (
            <>
              <p>
                <b>Следующий навык · {target.name}</b>
              </p>
              {f.date ? (
                <p>
                  При прежнем темпе можно подойти к проверке примерно <b>{dateWords(f.date)}</b>. За{' '}
                  {countText(f.span, 'день', 'дня', 'дней')} вы отметили{' '}
                  {countText(f.history, 'навык', 'навыка', 'навыков')}.
                </p>
              ) : (
                <p>
                  {f.gap > 14
                    ? 'С последней отметки прошло больше двух недель. Обновите карту после следующей игры, чтобы уточнить прогноз.'
                    : 'Для прогноза нужны отметки на карте хотя бы в три разных дня на протяжении недели.'}
                </p>
              )}
            </>
          ) : (
            <p>Навыки отмечены. Сыграйте итоговое задание и сравните результат с критериями уровня.</p>
          )}
        </>
      ) : (
        <p>
          Вы отметили все навыки и семь итоговых работ. Можно вернуться к любому разделу и выбрать новую
          программу.
        </p>
      )}
      <a className="dm-under" href={f.href}>
        {!stage ? 'К карте' : target ? 'К следующему навыку' : 'Итоговое задание'} ↗
      </a>
      <details>
        <summary>Откуда берётся прогноз</summary>
        <p className="gp-small">
          Берём до 42 последних дней, считаем темп по отметкам навыков с первой даты в этом окне до сегодня.
          Делим число оставшихся навыков первого незаконченного уровня на этот темп и округляем дни вверх. Для
          оценки нужны как минимум три дня с отметками, семь дней наблюдений и последняя отметка за две недели.
          Это ориентир для самопроверки. Он не оценивает качество игры и не меняет ваш уровень.
        </p>
      </details>
    </section>
  );
}
type Finding = ReturnType<typeof findings>['recent'];
function summary(f: Finding) {
  return (
    <p>
      <b>
        {toolLinks[f.latest.tool][0]} · {f.score}%
      </b>
      <br />
      {f.latest.exercise}
      {f.latest.bpm ? ' · ' + f.latest.bpm + ' уд/мин' : ''}
      <br />
      <span className="gp-small">
        {countText(f.n, 'попытка', 'попытки', 'попыток')}
        {f.trend !== undefined ? ' · ' + sign(f.trend) + ' п. п.' : ''}
      </span>
    </p>
  );
}
function Coach({ items, prefs, notes }: { items: Scored[]; prefs: Profile; notes: PracticeLog[] }) {
  const { strong, needs, recent, focus } = findings(items, prefs);
  const next = needs ?? recent;
  const plan = next && planAdvice(next.latest);
  const last = notes.filter((n) => n.skill === goalSkills[prefs.goal]).at(-1) ?? notes.at(-1);
  return (
    <section className="gp-coach">
      <p className="dm-tag">Что дальше · {prefs.minutes} мин</p>
      <h2>План на занятие</h2>
      <p>Цель · {focus}</p>
      {strong && (
        <div className="gp-finding">
          <h3>Получается устойчиво</h3>
          {summary(strong)}
        </div>
      )}
      {needs && (
        <div className="gp-finding">
          <h3>Стоит повторить</h3>
          {summary(needs)}
        </div>
      )}
      {!needs && recent && recent !== strong && (
        <div className="gp-finding">
          <h3>Последнее упражнение</h3>
          {summary(recent)}
        </div>
      )}
      {!strong && !needs && !recent?.reliable && (
        <p className="gp-small">
          Чтобы увидеть сильные стороны и трудности, сохраните от трёх оценок одного упражнения при том же темпе
          хотя бы в два разных дня.
        </p>
      )}
      {plan && next ? (
        <>
          <p>
            <b>Начните с «{next.latest.exercise}»</b>
          </p>
          <p>{plan.text}</p>
          <a className="dm-under" href={plan.href}>
            Повторить{plan.rate ? ' · ' + plan.rate + ' уд/мин' : ''} ↗
          </a>
        </>
      ) : last ? (
        <>
          <p>
            В журнале есть занятие по теме «{skills[last.skill]}».{' '}
            {last.quality < 3
              ? 'Возьмите одно место с подсказкой. Попробуйте его медленнее и закройте подсказку.'
              : 'Сыграйте фразу по памяти и запишите дубль для сравнения.'}
          </p>
          <a href="/school/" className="dm-under">
            К плану на сегодня ↗
          </a>
        </>
      ) : (
        <p>
          Выберите <a href="/school/">цель в кабинете</a>, пройдите{' '}
          <a href="/school/listener/">первый разбор</a> и сохраните результат в журнал.
        </p>
      )}
      <details>
        <summary>Как выбираются рекомендации</summary>
        <p className="gp-small">
          Сравниваем последние пять оценок одного упражнения при одинаковых темпе и допуске. Учитываем серии от
          трёх попыток за два разных дня или больше. От 85% в среднем отмечаем устойчивый результат, ниже 75%
          предлагаем повтор. Приоритет у трудностей по вашей цели. В остальных случаях разбираем последнюю
          попытку. Изменение в процентных пунктах (п. п.) — от первой оценки к последней.
        </p>
      </details>
    </section>
  );
}
export function Progress() {
  const [actual, load] = useState<Snapshot>();
  const [example, preview] = useState<Snapshot>();
  const [days, limit] = useState(90);
  useEffect(() => {
    const read = () =>
      load({ now: today(), map: mapState(), notes: practiceLog(), items: reports(), prefs: profile() });
    read();
    const events = ['dm:learn', 'dm:sync', 'pageshow', 'storage', 'focus'];
    for (const event of events) window.addEventListener(event, read);
    return () => {
      for (const event of events) window.removeEventListener(event, read);
    };
  }, []);
  const snap = example ??
    actual ?? { now: '2000-01-01', map: initialMap, notes: [], prefs: defaults, items: [] };
  const data = windowOf(snap.items, snap.notes, snap.now, days);
  return (
    <div className="dm-school gp-wrap">
      <header className="dm-band dark">
        <div className="wrap">
          <div>
            <p className="dm-tag">Кабинет ученика</p>
            <h1>
              Мой <em>прогресс</em>
            </h1>
            <p>
              Когда можно ускориться? Выберите упражнение, сопоставьте темп с точностью и послушайте два дубля
              одной фразы.
            </p>
          </div>
          <div className="gp-links">
            <a className="dm-under" href="/school/#results">
              Мой журнал ↗
            </a>
            <a className="dm-under" href="/school/achievements/">
              Достижения ↗
            </a>
            <a className="dm-under" href="#takes">
              Сравнить записи ↓
            </a>
          </div>
        </div>
      </header>
      <div className="wrap gp-body">
        <div className="dm-row">
          <div role="group" className="dm-options" aria-label="Период отчёта">
            {[7, 30, 90, 0].map((n) => (
              <button key={n} aria-pressed={days === n} disabled={!actual} onClick={() => limit(n)}>
                {n ? n + ' дней' : 'Всё время'}
              </button>
            ))}
          </div>
          <button
            className="dm-under"
            aria-pressed={!!example}
            disabled={!actual}
            onClick={() => preview(example ? undefined : sample())}
          >
            {example ? 'Вернуться к моим данным' : 'Посмотреть пример отчёта'}
          </button>
        </div>
        {example && (
          <p className="gp-demo" role="status">
            Пример отчёта · вымышленные результаты. Ваш журнал не меняется.
          </p>
        )}
        {actual ? (
          <>
            <div className="gp-counts">
              {[
                [data.days, unit(data.days, 'день занятий', 'дня занятий', 'дней занятий')],
                [data.minutes, unit(data.minutes, 'минута в журнале', 'минуты в журнале', 'минут в журнале')],
                [data.graded.length, unit(data.graded.length, 'оценка', 'оценки', 'оценок')],
                [byTask(data.graded), unit(byTask(data.graded), 'упражнение', 'упражнения', 'упражнений')],
              ].map(([n, l]) => (
                <div key={l}>
                  <b>{n}</b>
                  <span>{l}</span>
                </div>
              ))}
            </div>
            <div className="gp-layout">
              <section>
                <h2>Темп и точность</h2>
                <p className="gp-small">
                  Учитываем до 240 сохранённых попыток. В графики попадают только оценки.{' '}
                  {data.unreliable ? 'Исключено из-за качества сигнала · ' + data.unreliable + '.' : ''}
                </p>
                <Trend key={String(!!example)} items={data.graded} />
              </section>
              <aside>
                <Coach items={data.graded} notes={data.notes} prefs={snap.prefs} />
                <Next map={snap.map} now={snap.now} />
              </aside>
            </div>
          </>
        ) : (
          <p role="status">Открываем журнал…</p>
        )}
        <div hidden={!!example}>
          <Duos active={!example} />
        </div>
        {example && (
          <section id="takes" className="gp-duos">
            <h2>Сравнение записей</h2>
            <p>
              Чтобы послушать свои дубли,{' '}
              <button onClick={() => preview(undefined)} className="dm-under">
                выйдите из примера
              </button>
              .
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
function unit(n: number, a: string, b: string, c: string) {
  return countText(n, a, b, c).slice(String(n).length + 1);
}
function byTask(rows: Scored[]) {
  return new Set(rows.map((x) => x.tool + ' ' + x.exercise)).size;
}
