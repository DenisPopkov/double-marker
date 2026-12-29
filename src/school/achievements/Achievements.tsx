import { useEffect, useState } from 'react';
import { skills } from '../../pathway/course';
import { storeLocal } from '../local';
import { BadgeFile, Badges, Medal, Programs, SymbolArt } from './Awards';
import { awardKey, type Goal } from './marks';
import {
  challenges,
  programStatus,
  applyMark,
  initial,
  results,
  themes,
  type Program,
  type Results,
} from './model';
import { formatDay } from './art';
import '../school.css';
import './awards.css';

const tabs = ['Испытания', 'Значки навыков', 'Сертификаты'];
const modes = ['goals', 'skills', 'programs'];
type View = { page: number; skill?: number; program?: string };
function read(programs: Program[]): View {
  const q = new URLSearchParams(location.search),
    skill = q.get('skill'),
    program = q.get('program');
  if (skill && /^\d{1,2}$/.test(skill) && skills[+skill]) return { page: 1, skill: +skill };
  if (program && programs.some((x) => x.id === program)) return { page: 2, program };
  return { page: Math.max(0, modes.indexOf(q.get('view') ?? '')) };
}
function Trials({ progress, updated }: { progress: Results; updated: () => void }) {
  const cards = challenges(progress);
  const [filter, choose] = useState(-1);
  const [which, limit] = useState(0);
  const [notice, say] = useState('');
  const [err, warn] = useState(false);
  function update(id: Goal, action: 'join' | 'leave' | 'claim') {
    const now = results();
    const next = applyMark(now, id, action);
    const goal = cards.find((x) => x.id === id);
    if (!goal) return;
    if (!next) {
      warn(false);
      say('Данные изменились. Проверьте состояние задания.');
      updated();
      return;
    }
    if (!storeLocal(awardKey, next)) {
      warn(true);
      say('Браузер не сохранил изменение. Проверьте доступ к данным сайта.');
      return;
    }
    warn(false);
    say(
      '«' +
        goal.title +
        '» · ' +
        {
          join: 'испытание выбрано.',
          leave: 'отложено. Все отметки в уроках и журнале сохранены.',
          claim: 'значок получен. Его можно скачать.',
        }[action],
    );
    updated();
  }
  const list = cards.filter(
    (c) =>
      (filter === -1 || c.section === filter) &&
      (!which || (which === 1 ? c.active : which === 2 ? !!c.earned : !c.earned && !c.active)),
  );
  return (
    <section className="aw-list">
      <div className="aw-title">
        <div>
          <h2>Выберите испытание</h2>
          <p>
            Уже пройденное тоже засчитывается. Откройте задания по ссылкам, затем вернитесь за значком. Любое
            испытание можно отложить.
          </p>
        </div>
        <a className="dm-under" href="/school/progress/">
          Динамика занятий ↗
        </a>
      </div>
      <div className="aw-controls">
        <label>
          Тема
          <select value={filter} onChange={(e) => choose(+e.currentTarget.value)}>
            <option value={-1}>Все темы</option>
            {themes.map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
        </label>
        <label>
          Участие
          <select value={which} onChange={(e) => limit(+e.currentTarget.value)}>
            {['Все испытания', 'В работе', 'Значок получен', 'На выбор'].map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
        </label>
        <span role="status">
          Показано · {list.length} из {cards.length}
        </span>
      </div>
      <p className="aw-message" role={err ? 'alert' : 'status'}>
        {notice}
      </p>
      {!list.length && (
        <p className="aw-empty">
          Здесь пока нет испытаний.{' '}
          <button
            className="dm-under"
            onClick={() => {
              limit(0);
              choose(-1);
            }}
          >
            Показать все
          </button>
        </p>
      )}
      <div className="aw-grid">
        {list.map((c) => (
          <article
            className="aw-card"
            key={c.id}
            data-goal={c.id}
            data-done={!!c.earned}
            data-active={c.active}
          >
            <div className="aw-top">
              <SymbolArt id={c.branch} />
              <div>
                <p className="dm-tag">{themes[c.section]}</p>
                <h3>{c.title}</h3>
              </div>
            </div>
            <p>{c.text}</p>
            <div className="aw-where">
              {c.links.map((item) => (
                <a key={item.href} className="dm-under" href={item.href}>
                  {item.done ? '✓ ' : ''}
                  {item.label} ↗
                </a>
              ))}
            </div>
            <div className="aw-state">
              <span>
                {c.earned
                  ? '✓ Получено · ' + formatDay(c.earned)
                  : c.ready
                    ? 'Задания выполнены'
                    : c.active
                      ? 'В работе'
                      : 'Выполнено'}
              </span>
              <b>
                {c.count} из {c.n}
              </b>
              <div className="aw-track" aria-hidden="true">
                {Array.from({ length: c.n }, (_, i) => (
                  <i key={i} data-done={i < c.count} />
                ))}
              </div>
            </div>
            <div className="aw-actions">
              {c.earned ? (
                <BadgeFile
                  data={{
                    title: c.title,
                    label: 'ИСПЫТАНИЕ',
                    index: cards.indexOf(c),
                    sub: themes[c.section].toUpperCase(),
                    branch: c.branch,
                    footer: 'ВЫПОЛНЕНО',
                    date: c.earned,
                  }}
                  id={'goal-' + c.id}
                />
              ) : c.active ? (
                <>
                  {c.ready ? (
                    <button className="btn" onClick={() => update(c.id, 'claim')}>
                      Получить значок
                    </button>
                  ) : (
                    <a href={(c.links.find((x) => !x.done) ?? c.links[0]).href} className="btn">
                      Продолжить ↗
                    </a>
                  )}
                  <button onClick={() => update(c.id, 'leave')} className="dm-under">
                    Отложить
                  </button>
                </>
              ) : (
                <button className="btn ink" onClick={() => update(c.id, 'join')}>
                  Принять испытание
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      <details>
        <summary>Что засчитывается и где хранятся результаты</summary>
        <p>
          Уроки, этапы и навыки учитываются по вашим отметкам. В заданиях на слух, ритм и исполнение важны
          оценки тренажёров. Из журнала берём последние 240 записей. Разборы с неразборчивым сигналом
          пропускаем.
        </p>
        <p>
          Полученный значок испытания остаётся после очистки журнала. Выбор испытаний и даты наград хранятся в
          браузере. Сохраните <a href="/school/#sync">копию прогресса</a> перед очисткой данных сайта или сменой
          устройства.
        </p>
      </details>
    </section>
  );
}
export function Achievements({ programs }: { programs: Program[] }) {
  const [snapshot, sync] = useState<Results>();
  const [view, set] = useState<View>({ page: 0 });
  const refresh = () => sync(results());
  useEffect(() => {
    const open = () => {
      refresh();
      set(read(programs));
    };
    open();
    const names = ['pageshow', 'focus', 'storage', 'dm:learn', 'dm:sync', 'popstate'];
    names.forEach((event) => window.addEventListener(event, open));
    return () => names.forEach((event) => window.removeEventListener(event, open));
  }, [programs]);
  const data = snapshot ?? initial;
  const plans = programs.map((p) => programStatus(p, data.stages)),
    items = challenges(data);
  const counts = [
    [items.filter((c) => !!c.earned).length, items.length],
    [Object.keys(data.skills.done).length, skills.length],
    [plans.filter((p) => p.complete).length, plans.length],
  ];
  function change(v: View) {
    const url = new URL(location.href);
    url.search = '';
    url.hash = '';
    if (v.program) url.searchParams.set('program', v.program);
    else if (v.page) url.searchParams.set('view', modes[v.page]);
    if (url.href !== location.href) history.pushState(null, '', url);
    set(v);
  }
  return (
    <div className="dm-school aw-wrap" data-own-controls="">
      <header className="dm-band dark">
        <div className="wrap">
          <div>
            <p className="dm-tag">Кабинет ученика</p>
            <h1>
              Мои <em>достижения</em>
            </h1>
            <p>
              Поставьте себе одну цель или соберите целую коллекцию. Занимайтесь в своём ритме. Перерывы ничего
              не обнуляют.
            </p>
            <a className="dm-under" href="/school/">
              В кабинет ↗
            </a>
          </div>
          <Medal />
        </div>
      </header>
      <div className="wrap aw-main">
        <nav aria-label="Разделы достижений" className="aw-nav">
          {tabs.map((name, i) => (
            <button key={name} type="button" aria-pressed={view.page === i} onClick={() => change({ page: i })}>
              <span>{name}</span>
              <b>{snapshot ? counts[i].join(' / ') : '…'}</b>
            </button>
          ))}
        </nav>
        {!snapshot ? (
          <p role="status">Сверяем отметки…</p>
        ) : view.page === 1 ? (
          <Badges progress={data} key={view.skill} highlight={view.skill} />
        ) : view.page === 2 ? (
          <Programs programs={plans} chosen={view.program} change={(program) => change({ page: 2, program })} />
        ) : (
          <Trials progress={data} updated={refresh} />
        )}
        <p className="aw-note">
          Все уроки и книги доступны независимо от достижений. <a href="/school/#sync">Перенести прогресс ↗</a>
        </p>
      </div>
    </div>
  );
}
