import { describeBar } from '../../school/access/notation';
import { Staff } from '../../academy/Figure';
import type { VideoLesson } from '../../data/studies';
import type { PhraseScene } from '../../../server/school/study-movie';
import { duration, levels } from '../../data/topics';
import type { CSSProperties } from 'react';

function timing(len: number) {
  switch (len) {
    case 0.5:
      return 'шестнадцатая';
    case 1:
      return 'восьмая';
    case 1.5:
      return 'восьмая с точкой';
    case 2:
      return 'четверть';
    case 3:
      return 'четверть с точкой';
    case 4:
      return 'половинная';
    case 6:
      return 'половинная с точкой';
    case 8:
      return 'целая';
    default:
      return len + ' восьмых';
  }
}
export type StudyProps = {
  l: VideoLesson;
  scene: PhraseScene;
  rate: number;
  offline?: boolean;
};
export default function StudyPanel({ l, scene, rate, offline }: StudyProps) {
  const video = offline ? l.number + '.mp4' : l.video;
  const spoken = scene.bars.map((b) => describeBar(b.score));
  const breaks = [0, scene.start / rate, scene.split / rate, scene.end / rate];
  return (
    <article
      className="etude"
      data-etude={l.id}
      data-start-mode={l.topic.id === 'p96' ? 'score' : 'video'}
      data-answer={l.answerIndex}
      style={{ '--swatch': l.tint } as CSSProperties}
    >
      <header className="et-top">
        <p className="et-tag">
          <b>Урок {l.number}</b>
          <span>{l.label}</span>
        </p>
        <h1>
          <span>{l.title}</span>
          <span className="et-blind" hidden>
            Два такта на слух
          </span>
        </h1>
        <p className="et-lead">{l.lead}</p>
        <div className="et-meta">
          <span>{levels[l.level]}</span>
          <span>{duration(l.minutes)}</span>
          <a href="#practice">Перейти к заданию ↓</a>
          <div className="et-modes" hidden role="group" aria-label="Способ занятия">
            <button type="button" data-mode="video" aria-pressed="true">
              Разбор
            </button>
            <button type="button" data-mode="ear" data-ear="" aria-pressed="false">
              Только на слух
            </button>
            <button type="button" data-mode="score" aria-pressed="false">
              С листа
            </button>
          </div>
        </div>
      </header>
      <div className="et-work">
        <div className="et-playing">
          <div className="et-screen" data-points={breaks.join(' ')}>
            <div className="et-frame">
              <video
                src={video}
                controls
                playsInline
                preload={offline ? 'metadata' : 'none'}
                width="960"
                height="540"
                aria-label={'Табулатура со звуком. ' + scene.title}
                aria-describedby="et-cue"
                poster={offline ? l.number + '.webp' : l.poster}
              >
                <a href={video} download>
                  Скачать MP4
                </a>
              </video>
              <div className="et-mask" hidden>
                <svg viewBox="0 0 320 84" aria-hidden="true" fill="none" strokeWidth="3" strokeLinecap="round">
                  <path
                    stroke="#8be2ce"
                    d="M3 42H28 C44 42 43 30 54 30 S67 59 80 59 S93 16 104 16 S114 73 126 73 S140 32 154 32 S164 46 176 46 S193 22 206 22 S222 64 233 64 S246 35 260 35 S271 42 286 42H317"
                  />
                  <path
                    stroke="#ffda2b"
                    d="M3 42H36 C45 42 49 53 64 53 S78 33 87 33 S92 53 105 53 S121 9 140 9 S154 78 170 78 S180 32 191 32 S204 52 218 52 S231 15 244 15 S253 48 270 48 S280 42 291 42H317"
                  />
                </svg>
                <button type="button" data-ear-play="">
                  Слушать
                </button>
              </div>
              <div className="et-sight" hidden>
                {scene.bars.map((b, i) => (
                  <section key={i}>
                    <h3>Такт {i ? 'Б' : 'А'}</h3>
                    <Staff bar={b.score} active={-1} hide="tab" only />
                  </section>
                ))}
                <button type="button" data-ear-play="">
                  Слушать
                </button>
              </div>
            </div>
            <div className="et-control" hidden>
              <p className="et-live">Сначала прозвучит отсчёт</p>
              <div className="et-bar">
                <button type="button" data-begin="0">
                  С отсчёта
                </button>
                <button type="button" data-begin="1">
                  Такт А
                </button>
                <button type="button" data-begin="2">
                  Такт Б
                </button>
              </div>
              <div className="et-bar et-settings">
                <label>
                  Скорость{' '}
                  <select aria-label="Скорость видео" defaultValue="1" data-speed="">
                    {[0.5, 0.65, 0.75, 0.85, 1].map((s) => (
                      <option value={s} key={s}>
                        {s.toLocaleString('ru-RU')}×
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Повтор{' '}
                  <select aria-label="Повтор фразы" defaultValue="none" data-loop="">
                    <option value="none">Выкл.</option>
                    <option value="ab">А и Б</option>
                    <option value="a">Такт А</option>
                    <option value="b">Такт Б</option>
                  </select>
                </label>
              </div>
            </div>
            <p className="et-warning" role="status"></p>
            <div className="et-source">
              <span>
                {scene.bars[0].meter} · {scene.bpm} четв/мин
              </span>
              <a download={'DoubleMarker-' + l.number + '.mp4'} href={video}>
                Скачать MP4 ↓
              </a>
            </div>
          </div>
          <p id="et-cue">
            Один такт отсчёта, затем две фразы. Жёлтый курсор ведёт первую, зелёный вторую. Верхняя линия
            соответствует первой струне. Цифра показывает лад, ноль означает открытую струну.
          </p>
          <section className="et-draft" hidden>
            <h3>Ваша запись</h3>
            <p></p>
          </section>
          <details className="et-notes" data-dm-description="">
            <summary>Разбор по звукам и длительностям</summary>
            <label className="et-more">
              <input type="checkbox" data-dm-score-words="" /> Подробно о каждой ноте
            </label>
            {scene.bars.map((b, i) => (
              <section key={i}>
                <h3>
                  Такт {i ? 'Б' : 'А'} · {b.meter}
                </h3>
                <p>От первой струны к шестой — {b.strings.join(' · ')}.</p>
                <ol>
                  {b.cells.map((c, k) => (
                    <li
                      key={k}
                      data-at={breaks[i + 1] + (c.tick * b.samples) / (rate * b.ticks)}
                      data-row={i + 1}
                    >
                      <span>
                        {c.text}
                        {c.accent ? ' · акцент' : ''}
                      </span>
                      <b>{timing(c.len)}</b>
                      <span className="et-event-text">{spoken[i].lines[k]}</span>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </details>
        </div>
        <section className="et-scratch" hidden>
          <h2>
            <label htmlFor="et-guess">Ваша версия</label>
          </h2>
          <p className="et-by-ear">
            Послушайте оба такта без подсказок. Напойте мелодию или простучите ритм. Повторите отдельно трудный
            такт и запишите, что изменилось во второй фразе.
          </p>
          <p className="et-by-eye">
            Сначала определите размер, простучите ритм и сыграйте с листа. Выберите удобную позицию
            самостоятельно. Затем включите звук и проверьте себя.
          </p>
          <textarea
            id="et-guess"
            rows={5}
            maxLength={3000}
            autoComplete="off"
            placeholder="Такт А…&#10;Такт Б…"
            aria-describedby="et-save"
          ></textarea>
          <p id="et-save">Черновик останется здесь до закрытия или обновления страницы.</p>
          <button type="button" data-ear-reveal="">
            Сверить с разбором
          </button>
        </section>
        <div className="et-read">
          <p>{l.text}</p>
          <section id="practice">
            <h2>Сыграйте сами</h2>
            <ol>
              {l.steps.map((step, i) => (
                <li key={i}>
                  <span aria-hidden="true">0{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
            <aside>
              <h3>Что проверить</h3>
              <p>{l.mistake}</p>
            </aside>
          </section>
        </div>
      </div>
      <section className="et-quiz" id="check">
        <div>
          <p className="et-tag">
            <b>Самопроверка</b>
          </p>
          <h2>{l.question}</h2>
        </div>
        <div>
          <div className="et-choices" hidden role="group" aria-label="Выберите один ответ">
            {l.choices.map((c, i) => (
              <button type="button" key={i} data-option={i} aria-pressed="false">
                <span>{'АБВ'[i]}</span>
                {c}
              </button>
            ))}
          </div>
          <p className="et-feedback" role="status"></p>
          <details className="et-answer">
            <summary>Показать ответ и объяснение</summary>
            <p>
              <b>{l.correct}.</b> {l.because}
            </p>
          </details>
        </div>
      </section>
      <div className="et-pass" hidden>
        <button type="button" aria-pressed="false" data-mark="">
          Отметить пройденным
        </button>
        <span role="status">Прогресс сохранится в этом браузере.</span>
        {!offline && <a hidden data-recall="" href={'/school/review/?topic=' + l.id}>Проверка через 7 и 30 дней ↗</a>}
      </div>
    </article>
  );
}
