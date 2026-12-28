import { useRef, useState } from 'react';
import type { Player } from './audio';
import {
  card,
  deck,
  describe,
  feedback,
  ladder,
  names,
  same,
  toneName,
  type Card,
  type Kind,
  type Level,
  type Prompt,
} from './questions';
import {
  answerQuestion,
  finish,
  roundResult,
  type Navigate,
  type RecordProgress,
  type ReviewAnswer,
} from './progress';
import { renderCard, renderNote } from './sound';

type EditorProps = { q: Card; entry: number[]; set: (values: number[]) => void; locked: boolean };
function RhythmGrid({ q, entry, set, locked }: EditorProps) {
  const toggle = (n: number) =>
    set(entry.includes(n) ? entry.filter((x) => x !== n) : [...entry, n].sort((a, b) => a - b));
  return (
    <div className="dr-group">
      <b>Один такт · 4/4</b>
      <div className="dr-grid" data-parts={q.level}>
        {[0, 1, 2, 3].map((beat) => (
          <div key={beat} className="dm-options" role="group" aria-label={'Доля ' + (beat + 1)}>
            {q.options.slice(beat * q.level, (beat + 1) * q.level).map((o) => {
              const on = entry.includes(o.value);
              const needed = q.answer.includes(o.value);
              return (
                <button
                  key={o.value}
                  aria-pressed={on}
                  disabled={locked}
                  aria-label={'Шаг ' + o.name + (locked && needed ? ', в образце' : '')}
                  data-grade={locked ? (on === needed ? (on ? 'yes' : '') : needed ? 'add' : 'no') : ''}
                  onClick={() => toggle(o.value)}
                >
                  {o.name}
                  <small aria-hidden="true">
                    {locked && needed !== on ? (needed ? '+' : '×') : on ? '●' : '·'}
                  </small>
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <span className="dm-caption">
        {locked
          ? 'Плюс — пропущенный шаг, крестик — лишний.'
          : 'Один щипок на выбранную клетку. Повторное нажатие снимет отметку.'}
      </span>
    </div>
  );
}
function MelodyInput({ q, entry, set, locked }: EditorProps) {
  const full = entry.length === q.answer.length;
  return (
    <div className="dr-group">
      <b>
        Записано {entry.length} из {q.answer.length}
      </b>
      <ol className="dr-melody" aria-label="Ваши ноты">
        {q.answer.map((n, i) => (
          <li key={i} data-grade={locked ? (n === entry[i] ? 'yes' : 'no') : ''} data-next={i === entry.length}>
            {entry[i] === undefined ? '·' : describe(q, [entry[i]])}
          </li>
        ))}
      </ol>
      {!locked && (
        <>
          <div className="dm-options dr-keys" role="group" aria-label="Выберите следующую ноту">
            {q.options.map((o) => (
              <button key={o.value} disabled={full} onClick={() => set([...entry, o.value])}>
                {o.name}
                <small>{toneName(o.value)}</small>
              </button>
            ))}
          </div>
          <div className="actions">
            <button className="dm-under" disabled={entry.length <= 1} onClick={() => set(entry.slice(0, -1))}>
              Убрать последнюю
            </button>
            <button className="dm-under" disabled={entry.length <= 1} onClick={() => set([q.root])}>
              Сначала
            </button>
          </div>
        </>
      )}
    </div>
  );
}
function Choices({ q, entry, set, locked }: EditorProps) {
  return (
    <div className="dm-options dr-choices" role="group" aria-label="Варианты ответа">
      {q.options.map((o) => (
        <button
          key={o.value}
          aria-pressed={entry[0] === o.value}
          data-grade={locked ? (q.answer[0] === o.value ? 'yes' : entry[0] === o.value ? 'no' : '') : ''}
          disabled={locked}
          onClick={() => set([o.value])}
        >
          {o.name}
        </button>
      ))}
    </div>
  );
}
const hints = {
  intervals:
    'Чем шире интервал, тем больше расстояние между звуками. В малой терции три полутона, в большой четыре, в чистой квинте семь, в октаве двенадцать. Для сравнения здесь все примеры начинаются от до.',
  chords:
    'В мажорном трезвучии от основного тона до терции четыре полутона, в минорном три. Седьмая ступень добавляет к трезвучию четвёртый звук. Примеры построены от до в основном положении.',
  rhythm:
    'Произнесите все части доли равномерно. В примере струна делит первую долю на равные шаги, а затем остаётся только тихий пульс. Сначала идут четыре щелчка отсчёта.',
  melody:
    'Звуки до мажора по порядку. Полутоны между ми и фа, а также между си и верхним до. Остальные соседние ноты разделены целым тоном.',
};
function Examples({ q, bpm, audio }: { q: Card; bpm: number; audio: Player }) {
  const example = { ...q, root: 60, inversion: 0 };
  const samples = q.kind === 'rhythm' ? [{ name: 'Деление первой доли', value: 0 }] : q.options;
  return (
    <details className="dr-examples">
      <summary>Как различать на слух</summary>
      <p>{hints[q.kind]}</p>
      <div className="dm-options" role="group" aria-label="Учебные примеры">
        {samples.map((o) => {
          const label = 'example-' + o.value;
          return (
            <button
              key={o.value}
              aria-pressed={audio.playing === label}
              onClick={() =>
                audio.playing === label
                  ? audio.stop()
                  : void audio.play({
                      label,
                      render: (rate, voice) =>
                        q.kind === 'melody'
                          ? renderNote(o.value, rate, voice)
                          : renderCard(
                              example,
                              q.kind === 'rhythm' ? Array.from({ length: q.level }, (_, i) => i) : [o.value],
                              rate,
                              bpm,
                              voice,
                            ),
                    })
              }
            >
              {o.name}
              {q.kind === 'intervals' ? ' · ' + o.value : ''}
            </button>
          );
        })}
      </div>
    </details>
  );
}

type ListeningProps = {
  mode: Kind | 'review';
  level: Level;
  misses: Prompt[];
  bpm: number;
  audio: Player;
  save: RecordProgress;
  go: Navigate;
};
export function Listening({ mode, level, misses, bpm, audio, save, go }: ListeningProps) {
  const review = mode === 'review';
  const assemble = () => (mode === 'review' ? misses.slice(0, 5).map(card) : deck(mode, level));
  const [cards, setCards] = useState(assemble);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<ReviewAnswer[]>([]);
  const [entry, setEntry] = useState<number[]>(() => (cards[0]?.kind === 'melody' ? [cards[0].root] : []));
  const [heard, setHeard] = useState<number>();
  const [phase, setPhase] = useState(-1);
  const guard = useRef(false);
  const playButton = useRef<HTMLButtonElement>(null);
  if (!cards.length)
    return (
      <div className="dr-stack">
        <h2>Ошибок для повтора пока нет</h2>
        <p>
          Вопрос, в котором вы ошиблись, появится здесь с тем же звучанием. Ответьте правильно, чтобы убрать его
          из очереди.
        </p>
        <div className="actions">
          <button className="btn ink" onClick={() => go('intervals')}>
            Начать с интервалов
          </button>
          <button className="btn line" onClick={() => go('rhythm')}>
            Попробовать ритм
          </button>
        </div>
      </div>
    );
  const q = cards[index];
  const typed = q.kind === 'melody' || q.kind === 'rhythm';
  const ready = q.kind === 'melody' ? entry.length === q.answer.length : entry.length > 0;
  const locked = answers.length > index;
  const done = answers.length === cards.length;
  const count = answers.filter((a) => a.right).length;
  const target = audio.playing === 'question' || audio.playing === 'slow';
  const rateSlow = Math.max(40, Math.round(bpm * 0.72));
  const play = (label: 'question' | 'slow' | 'mine') => {
    if (audio.playing === label) {
      audio.stop();
      return;
    }
    const speed = label === 'slow' ? rateSlow : bpm;
    setPhase(-1);
    void audio.play({
      label,
      render: (rate, voice) => renderCard(q, label === 'mine' ? entry : q.answer, rate, speed, voice),
      frame: (ms, duration) => setPhase(Math.floor((ms / duration) * (q.kind === 'rhythm' ? 8 : 4))),
      finish: () => {
        if (label !== 'mine') setHeard(speed);
      },
    });
  };
  const reference = () =>
    audio.playing === 'anchor'
      ? audio.stop()
      : void audio.play({ label: 'anchor', render: (rate, voice) => renderNote(q.root, rate, voice) });
  const check = () => {
    if (locked || guard.current || !ready || !heard) return;
    guard.current = true;
    audio.stop();
    const right = same(q.answer, entry);
    const completed = [...answers, { question: q, right, bpm: heard }];
    setAnswers(completed);
    if (completed.length === cards.length) {
      const { session, reports } = roundResult(completed, review, bpm);
      save((data) => finish(answerQuestion(data, q, right), session), reports);
    } else save((data) => answerQuestion(data, q, right));
  };
  const advance = (restart = false) => {
    audio.stop();
    const next = restart ? assemble() : cards;
    const i = restart ? 0 : index + 1;
    if (restart) {
      setCards(next);
      setAnswers([]);
    }
    setIndex(i);
    setHeard(undefined);
    setPhase(-1);
    guard.current = false;
    setEntry(next[i]?.kind === 'melody' ? [next[i].root] : []);
    playButton.current?.focus();
  };
  const props = {
    q,
    entry,
    locked,
    set: (n: number[]) => {
      if (audio.playing === 'mine') audio.stop();
      setEntry(n);
    },
  };
  const phaseText =
    (target || audio.playing === 'mine') && q.kind === 'rhythm' && phase >= 0
      ? phase < 4
        ? 'Отсчёт · ' + (phase + 1)
        : 'Такт · ' + (phase - 3)
      : '';
  const status =
    phaseText ||
    (audio.playing === 'slow'
      ? 'Медленно · ' + rateSlow + ' уд/мин'
      : audio.playing === 'question'
        ? 'Звучит образец'
        : audio.playing === 'mine'
          ? 'Ваш ответ'
          : audio.playing === 'anchor'
            ? 'Опорная нота'
            : audio.playing
              ? 'Учебный пример'
              : heard
                ? 'Можно ответить'
                : 'Прослушайте до конца');
  const score = Math.round((100 * count) / cards.length);
  return (
    <div className="dr-stack">
      <div className="dm-row">
        <span className="dm-tag">
          {review ? names[q.kind] + ' · уровень ' + q.level : 'Вопрос ' + (index + 1) + ' из ' + cards.length}
        </span>
        <ol className="dr-steps" aria-label="Серия">
          {cards.map((_, i) => (
            <li
              key={i}
              aria-current={i === index ? 'step' : undefined}
              data-grade={answers[i] ? (answers[i].right ? 'yes' : 'no') : ''}
            >
              {answers[i] ? (answers[i].right ? '✓' : '×') : i + 1}
            </li>
          ))}
        </ol>
      </div>
      <h2>{q.ask}</h2>
      <p>{q.tip}</p>
      <div className="dr-audition">
        <div className="actions">
          <button ref={playButton} className="btn" onClick={() => play('question')}>
            {audio.playing === 'question' ? 'Остановить' : heard ? 'Ещё раз' : 'Слушать задание'}
          </button>
          {rateSlow < bpm && (
            <button className="btn line" onClick={() => play('slow')}>
              {audio.playing === 'slow' ? 'Остановить' : 'Медленнее'}
            </button>
          )}
          {q.kind !== 'rhythm' && (
            <button className="btn line" onClick={reference}>
              {audio.playing === 'anchor'
                ? 'Остановить'
                : q.kind === 'chords'
                  ? 'Основной тон'
                  : q.level === 4 && q.kind === 'intervals'
                    ? 'Нижняя нота'
                    : 'Первая нота'}
            </button>
          )}
        </div>
        <div className="dm-row dr-transport">
          <span className="dr-small" aria-live="off">
            {status}
          </span>
          {audio.playing && !target && audio.playing !== 'anchor' && audio.playing !== 'mine' && (
            <button className="dm-under" onClick={audio.stop}>
              Остановить
            </button>
          )}
          {!audio.playing && <span className="dr-small">{bpm} уд/мин</span>}
        </div>
      </div>
      {q.kind === 'rhythm' ? (
        <RhythmGrid {...props} />
      ) : q.kind === 'melody' ? (
        <MelodyInput {...props} />
      ) : (
        <Choices {...props} />
      )}
      <div className="actions">
        {!locked && (
          <button className="btn ink" disabled={!heard || !ready} onClick={check}>
            Проверить ответ
          </button>
        )}
        {(locked || typed) && (
          <button className="btn line" disabled={entry.length === 0} onClick={() => play('mine')}>
            {audio.playing === 'mine' ? 'Остановить' : 'Слушать мой ответ'}
          </button>
        )}
      </div>
      <div role="status" className="dr-feedback">
        {locked && (
          <div data-correct={answers[index].right}>
            <h3>{answers[index].right ? 'Верно' : 'Сравните варианты'}</h3>
            <p>
              <b>Образец</b> · {describe(q)}
            </p>
            {!answers[index].right && (
              <p>
                <b>Ваш ответ</b> · {describe(q, entry)}
              </p>
            )}
            <p>{feedback(q, entry)}</p>
            {done && (
              <p>
                <b>
                  Серия завершена. Верно {count} из {cards.length} · {score} из 100.
                </b>{' '}
                {!review && score >= 80 && level < 4
                  ? 'Можно перейти на следующий уровень.'
                  : !review && score < 80
                    ? 'Повторите сложные вопросы и попробуйте ещё одну серию.'
                    : ''}
              </p>
            )}
          </div>
        )}
      </div>
      {locked && (
        <div className="actions">
          {!done ? (
            <button className="btn ink" onClick={() => advance()}>
              Следующий вопрос
            </button>
          ) : (
            <>
              {(!review || misses.length > 0) && (
                <button className="btn ink" onClick={() => advance(true)}>
                  {review ? 'Продолжить повтор' : 'Новая серия'}
                </button>
              )}
              {review && !misses.length && (
                <button className="btn ink" onClick={() => go(q.kind)}>
                  Вернуться в «{names[q.kind]}»
                </button>
              )}
              {!review && score >= 80 && level < 4 && (
                <button className="btn" onClick={() => go(mode, (level + 1) as Level)}>
                  Уровень {level + 1} · {ladder[mode][level]}
                </button>
              )}
              {!review && misses.length > 0 && (
                <button className="btn line" onClick={() => go('review')}>
                  Повторить ошибки
                </button>
              )}
            </>
          )}
        </div>
      )}
      <Examples key={q.kind + '-' + q.seed} q={q} bpm={bpm} audio={audio} />
    </div>
  );
}
