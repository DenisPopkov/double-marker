import { useState, useEffect, type MouseEvent } from 'react';
import { siteUrl } from '../../lib/host';
import { sessions, shotFor, type Session } from './scenes';
import { clock, linkFor, readSelection } from './timeline';
import { Player } from './Player';
import { LocalTakes } from './Compare';
import '../school.css';
import './hands.css';

export function Hands() {
  const [value, choose] = useState(() => readSelection(''));
  const [rate, speed] = useState(0.5);
  const [ready, init] = useState(false);
  const { shot, session, still } = value;
  const path = (topic: Session, id = topic.views[0]) =>
    linkFor({ session: topic, shot: shotFor(id), frame: 0, still });
  function visit(e: MouseEvent<HTMLAnchorElement>, url: string) {
    if (!ready || e.button || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const next = siteUrl(url);
    if (location.pathname + location.search !== next) history.pushState(null, '', next);
    choose(readSelection(location.search));
    const section = document.querySelector('.hv-desk')!;
    if (section.getBoundingClientRect().top < 0 || window.innerWidth < 861)
      requestAnimationFrame(() => section.scrollIntoView({ block: 'start', behavior: 'instant' }));
  }
  useEffect(() => {
    function sync() {
      choose(readSelection(location.search));
      init(true);
    }
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  const key = session.id + '-' + shot.id + '-' + value.frame;
  return (
    <div className="dm-school hv-app" data-own-controls="">
      <div className="dm-band">
        <div className="wrap">
          <div>
            <p className="dm-tag">Видеопрактика · 5 разборов</p>
            <h1>
              Руки <em>крупным планом</em>
            </h1>
          </div>
          <div className="hv-jump">
            <p>Замедлите движение, выберите ракурс и повторите на гитаре.</p>
            <a href="#workshop">Три урока с преподавателем ↓</a>
          </div>
        </div>
      </div>
      <div className="wrap">
        <nav className="hv-topics" aria-label="Приём">
          {sessions.map((s, i) => (
            <a
              href={path(s)}
              key={s.id}
              onClick={(e) => visit(e, path(s))}
              aria-current={s.id === session.id ? 'page' : undefined}
            >
              <span>0{i + 1}</span>
              {s.title}
            </a>
          ))}
        </nav>
        <div className="hv-desk" id="frames">
          <article className="hv-aside">
            <h2>{session.question}</h2>
            <p>{session.watch}</p>
            <nav className="hv-angles" aria-label="Ракурс">
              {session.views.map(shotFor).map((v, i) => (
                <a
                  href={path(session, v.id)}
                  aria-current={v.id === shot.id ? 'true' : undefined}
                  key={v.id}
                  onClick={(e) => visit(e, path(session, v.id))}
                >
                  <img src={v.poster} alt="" width="120" height="74" />
                  <span>
                    <small>
                      0{i + 1} · {clock(v.frames)}
                    </small>
                    <b>{v.title}</b>
                  </span>
                  <span aria-hidden="true">{v.id === shot.id ? '●' : '↗'}</span>
                </a>
              ))}
            </nav>
            <p className="hv-origin">Три ракурса · отдельные дубли без звука</p>
            <details>
              <summary>Как сравнивать кадры</summary>
              <p>
                Нажмите на подсказку с временем или перемещайте ползунок стрелками. Кнопка «Закрепить кадр»
                оставит снимок рядом при переключении ракурса. Чтобы повторить отрезок, задайте начало и конец.
                Метки включают оба выбранных кадра. Кнопка «Весь ролик» сбросит их.
              </p>
            </details>
          </article>
          <Player
            key={key}
            value={value}
            ready={ready}
            rate={rate}
            changeRate={speed}
            pin={(s) => {
              const next = { ...value, still: s };
              history.replaceState(null, '', siteUrl(linkFor(next)));
              choose(next);
            }}
          />
        </div>
        <LocalTakes key={key} shot={shot} />
        <section className="hv-task">
          <div>
            <p className="dm-tag">Ваша очередь</p>
            <h2>Повторите на гитаре</h2>
            <p>{session.exercise}</p>
          </div>
          <div>
            <h3>Проверьте себя</h3>
            <p>{session.check}</p>
          </div>
          <div>
            <a href={'/lessons/' + session.lesson + '/'}>Урок · {session.link} ↗</a>
            <a href={'/school/glossary/?word=' + session.id}>Словарь · {session.term} ↗</a>
            <a href={session.reference} target="_blank" rel="noreferrer">
              Видеоурок · {session.tutor} <small>на английском ↗</small>
            </a>
          </div>
        </section>
        <div className="hv-next">
          <a href="/school/">← Кабинет ученика</a>
          <a href="/school/doctor/">Разобрать ошибку →</a>
        </div>
      </div>
    </div>
  );
}
