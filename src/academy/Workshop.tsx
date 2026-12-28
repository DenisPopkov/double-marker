import { useState } from 'react';
import type { Chapter, Figure, Lab } from './model';
import { countAt, note, pitch, fingering } from './model';
import { Plate } from './Figure';
import { Neck } from './Neck';
import { PulseChallenge } from './Ear';
import { AudioButton, Recordings } from './Recordings';
import type { Player } from './usePlayer';

function Arrange({ lab, player }: { lab: Lab; player: Player }) {
  const exercise = lab.variation!;
  const [picks, change] = useState(() => exercise.controls.map(() => 0));
  const [checked, check] = useState(false),
    [answer, show] = useState(false);
  const index = exercise.controls.reduce((id, ctrl, i) => id * ctrl.values.length + picks[i], 0);
  const result = exercise.outcomes[index];
  const feedback = result.right !== undefined;
  function select(i: number, n: number) {
    if (picks[i] === n) return;
    player.stop();
    check(false);
    show(false);
    change(picks.map((pick, j) => (i === j ? n : pick)));
  }
  return (
    <section className="ac-compose">
      <h4>{exercise.title}</h4>
      <p>{exercise.task}</p>
      <div className="ac-arrange">
        {exercise.controls.map(({ name, values }, i) => (
          <div key={name} className="ac-switch">
            <p className="label">{name}</p>
            <div className="ac-pills" role="group" aria-label={name}>
              {values.map((word, n) => (
                <button type="button" key={word} aria-pressed={picks[i] === n} onClick={() => select(i, n)}>
                  {word}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <Recordings
        tracks={[{ ...lab.audio[index], label: 'Сначала послушать' }]}
        prefix="lab"
        offset={index}
        player={player}
      />
      <div className="ear-actions">
        {feedback && (
          <button className="btn ink mini" type="button" onClick={() => check(true)}>
            Проверить выбор
          </button>
        )}
        <button className="ac-text" type="button" onClick={() => show(!answer)}>
          {answer ? 'Скрыть ответ' : 'Показать ответ'}
        </button>
      </div>
      <div role="status">
        {(checked || answer) && (
          <div className={'ac-eval ' + (result.right === false ? 'retry' : 'good')}>
            {feedback && <strong>{result.right ? 'Верно!' : 'Попробуйте другой вариант'}</strong>}
            <p>{result.text}</p>
            {answer && !result.right && result.answer && <p>{result.answer}</p>}
          </div>
        )}
        {(answer || (checked && result.right)) && result.diagram && <Plate fig={result.diagram} />}
      </div>
    </section>
  );
}

function Compare({ lab, fig, player }: { lab: Lab; fig: Extract<Figure, { kind: 'grips' }>; player: Player }) {
  const [active, load] = useState(0);
  const [index, compare] = useState(1);
  function select(i: number) {
    load(i);
    if (i > 0) compare(i);
  }
  const chosen = fig.chords[active];
  const base = fig.chords[0];
  const other = fig.chords[index];
  return (
    <div className="compare">
      <div role="group" aria-label="Выбрать аккорд" className="ac-pills">
        {fig.chords.map((chord, i) => (
          <button
            key={i}
            aria-pressed={i === active}
            onClick={() => {
              player.stop();
              select(i);
            }}
          >
            {chord.name}
            {fig.chords.filter((c) => c.name === chord.name).length > 1 ? ' · ' + chord.shape : ''}
          </button>
        ))}
      </div>
      <div className="comparison">
        <div key={other.shape} className="changing">
          <Plate fig={{ ...fig, chords: [base, other] }} selected={active === 0 ? 0 : 1} />
        </div>
        <div className="formula" aria-live="polite">
          <h4>{chosen.name}</h4>
          {lab.formulas && <p>{lab.formulas[active]}</p>}
          <code>
            {fingering(chosen.shape).map((f, i) => (
              <span key={i}>
                {i > 0 && chosen.shape.includes('-') ? '–' : ''}
                {fingering(base.shape)[i] === fingering(other.shape)[i] ? f : <mark>{f}</mark>}
              </span>
            ))}
          </code>
          <p>{chosen.tones}</p>
          <small>Порядок от 6-й струны к 1-й. Знак x означает пропуск.</small>
        </div>
      </div>
      <div className="sound-items">
        {[0, index].map((i) => (
          <AudioButton
            key={i}
            player={player}
            id={'lab' + (i + 1)}
            select={() => select(i)}
            label={fig.chords[i].name + ' · ' + fig.chords[i].shape}
          />
        ))}
      </div>
    </div>
  );
}

function RhythmLab({
  chapter,
  fig,
  player,
}: {
  chapter: Chapter;
  fig: Extract<Figure, { kind: 'bar' }>;
  player: Player;
}) {
  const subdivision = chapter.unit.lab?.figure;
  const canSplit = chapter.id === 'p02' && subdivision?.kind === 'bar';
  const [split, change] = useState(false);
  const [omit, hide] = useState(chapter.id === 'p02' && chapter.index === 3 ? 'duration' : 'tab');
  const [cells, enter] = useState<string[]>([]);
  const [message, say] = useState('');
  const divided = canSplit && split;
  const example = divided ? subdivision : fig;
  const tracks = divided ? chapter.unit.lab!.audio : chapter.unit.audio;
  const values: Record<string, string> = {
    '0.5': '1/16',
    '1': '1/8',
    '2': '1/4',
    '3': '1/4 с точкой',
    '4': '1/2',
    '8': '1',
  };
  const durations = omit === 'duration';
  const code = example.beats.map(([s, f], i) => {
    const eighths = example.beats.slice(0, i).reduce((n, t) => n + t[2], 0);
    const beat = countAt(eighths, example.meter);
    if (durations) return (s ? '' : 'пауза ') + values[example.beats[i][2]];
    if (omit === 'count') return beat;
    if (!s) return 'пауза';
    if (example.beats[i][3] === 'x') return 'x';
    return omit === 'score' ? note(pitch(s, f, example.tuning) + 12) : s + ' / ' + f;
  });
  const check = () => {
    const bad = code.findIndex((x, i) => cells[i] !== x);
    say(
      bad < 0
        ? durations
          ? 'Верно. Четыре четверти заполнены. Отсчитайте такт ещё раз вслух.'
          : 'Верно. Прочитайте восстановленную строку вслух.'
        : 'Проверьте событие ' + (bad + 1) + '. Сравните его со счётом и звуком.',
    );
  };
  const choices = [
    ...new Set([
      ...code,
      ...(durations
        ? ['1/8', '1/4', '1/2', 'пауза 1/8', 'пауза 1/4', 'пауза 1/2']
        : omit === 'tab'
          ? ['2 / 0', '1 / 1', 'пауза']
          : omit === 'score'
            ? ['C5', 'G4', 'пауза']
            : ['1', 'и', '2', '3', '4']),
    ]),
  ].sort();
  return (
    <div className="bar-lab">
      <h4>Восстановите пропавшую строку</h4>
      {canSplit && (
        <div className="ac-division">
          <p>
            Сохраните темп и раздробите первую долю. На каждую из двух нот придётся по два удара. Счёт
            шестнадцатых — «раз-е-и-а». Следующая нота ре должна совпасть со вторым щелчком в обоих вариантах.
          </p>
          <div role="group" aria-label="Деление первой доли" className="ac-pills">
            {['Две восьмые', 'Четыре шестнадцатые'].map((v, i) => (
              <button
                key={v}
                type="button"
                aria-pressed={split === !!i}
                onClick={() => {
                  if (split === !!i) return;
                  player.stop();
                  change(!!i);
                  enter([]);
                  say('');
                  hide('');
                }}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="ac-pills" role="group" aria-label="Какую строку спрятать">
        {Object.entries({
          tab: 'Табы',
          score: 'Ноты',
          count: 'Счёт',
          ...(chapter.id === 'p02' ? { duration: 'Длительности' } : {}),
          '': 'Всё видно',
        }).map(([key, label]) => (
          <button
            type="button"
            key={key}
            aria-pressed={omit === key}
            onClick={() => {
              hide(key);
              enter([]);
              say('');
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {durations ? (
        <div className="ac-duration">
          <b>Соберите такт 4/4</b>
          <ol>
            {example.beats.map(([s, f], i) => (
              <li key={i} className={player.cursor.event === i ? 'now' : ''}>
                {s ? note(pitch(s, f, example.tuning)) : 'Тишина'}
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <Plate
          fig={example}
          hide={omit}
          active={
            divided
              ? player.cursor.key === 'lab1'
                ? player.cursor.event
                : -1
              : (chapter.unit.audio[Number(player.cursor.key) - 1]?.markers?.[player.cursor.event] ?? -1)
          }
        />
      )}
      <Recordings tracks={tracks} player={player} bar prefix={divided ? 'lab' : ''} />
      {omit && (
        <>
          <p>
            {durations
              ? 'Послушайте такт. Сколько длится каждое событие? 1/4 — один щелчок, 1/8 — половина доли, 1/2 — две доли. Для тишины выберите паузу.'
              : omit === 'tab'
                ? 'Укажите струну и лад для каждого события.'
                : omit === 'score'
                  ? 'Укажите записанные высоты, на октаву выше реального звука.'
                  : 'Назовите слоги счёта в момент каждого события.'}
          </p>
          <div className={durations ? 'ac-restore ac-duration-select' : 'ac-restore'}>
            {code.map((_, i) => (
              <label key={i}>
                {i + 1}
                <select
                  aria-label={'Событие ' + (i + 1)}
                  value={cells[i] || ''}
                  onChange={(e) => {
                    const fill = [...cells];
                    fill[i] = e.target.value;
                    enter(fill);
                    say('');
                  }}
                >
                  <option value="">—</option>
                  {choices.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </>
      )}
      {omit && (
        <button className="btn ink mini" onClick={check}>
          Проверить строку
        </button>
      )}
      <p role="status">{message}</p>
    </div>
  );
}
function Triplets({ chapter, player }: { chapter: Chapter; player: Player }) {
  const [cells, set] = useState<number[]>([]);
  const [see, check] = useState(false);
  const position = player.cursor.key === '1' ? Math.floor(player.cursor.progress * 24) : -1;
  // Derive the grid from the recording. Its durations are in eighths.
  const track = chapter.unit.audio[0];
  const jobs = track.durations.map((_, i) =>
    Math.round(3 * track.durations.slice(0, i).reduce((sum, n) => sum + n, 0)),
  );
  const done = cells.length === jobs.length && cells.every((n) => jobs.includes(n));
  return (
    <div className="ac-triplet">
      <h4>{track.label}</h4>
      <p>
        В каждом ряду одна четверть из шести равных отрезков. Отметьте начало каждого щипка. Щелчки метронома
        задают четыре доли.
      </p>
      <Recordings tracks={chapter.unit.audio} bar player={player} />
      {[0, 1, 2, 3].map((beat) => (
        <div className="six" role="group" aria-label={'Доля ' + (beat + 1)} key={beat}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const n = beat * 6 + i;
            return (
              <button
                type="button"
                key={i}
                aria-pressed={cells.includes(n)}
                className={position === n ? 'now' : see && jobs.includes(n) ? 'answer' : ''}
                aria-label={'Доля ' + (beat + 1) + ', деление ' + (i + 1)}
                onClick={() => {
                  check(false);
                  set(cells.includes(n) ? cells.filter((x) => x !== n) : [...cells, n]);
                }}
              >
                {cells.includes(n) ? '●' : i + 1}
              </button>
            );
          })}
        </div>
      ))}
      <div className="actions">
        <button className="btn ink mini" onClick={() => check(true)}>
          Проверить ритм
        </button>
        <button
          className="ac-text"
          onClick={() => {
            check(false);
            set([]);
          }}
        >
          Сбросить
        </button>
      </div>
      <p role="status">
        {see &&
          (done
            ? 'Верно! Теперь сыграйте весь такт, не прерывая пульс.'
            : 'Рамка показывает нужные атаки. Сверьте расстояние между ними с записью.')}
      </p>
    </div>
  );
}
function FillTable({ fig }: { fig: Extract<Figure, { kind: 'table' }> }) {
  const [line, choose] = useState(0),
    [shown, reveal] = useState(false);
  const [cells, fill] = useState<Record<number, string>>({});
  const row = fig.rows[line];
  return (
    <>
      <h4>Восстановите строку по памяти</h4>
      <div className="ac-pills" role="group" aria-label="Строка для самопроверки">
        {fig.rows.map(([title], i) => (
          <button
            key={i}
            aria-pressed={i === line}
            onClick={() => {
              choose(i);
              fill({});
              reveal(false);
            }}
          >
            {title}
          </button>
        ))}
      </div>
      <div className="ac-table-fill">
        {row.slice(1).map((text, i) => (
          <label key={i}>
            {fig.cols[i + 1]}
            <input
              value={cells[i] || ''}
              maxLength={120}
              placeholder="Ваш вариант"
              onChange={(e) => fill({ ...cells, [i]: e.target.value })}
            />
            {shown && <b>{text}</b>}
          </label>
        ))}
      </div>
      <button type="button" className="ac-text" onClick={() => reveal(!shown)}>
        {shown ? 'Спрятать ответ' : 'Показать ответ'}
      </button>
    </>
  );
}
function Wheel({ fig }: { fig: Extract<Figure, { kind: 'wheel' }> }) {
  const [from, setFrom] = useState(fig.from);
  const [to, setTo] = useState(fig.to);
  const [show, reveal] = useState(false);
  const keys = fig.keys;
  return (
    <>
      <h4>Перенесите опору</h4>
      <div className="ac-table-fill">
        {[from, to].map((val, i) => (
          <label key={i}>
            {i ? 'Куда' : 'Откуда'}
            <select
              value={val}
              onChange={(e) => {
                (i ? setTo : setFrom)(Number(e.target.value));
                reveal(false);
              }}
            >
              {keys.map((key, j) => (
                <option value={j} key={key}>
                  {key}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <Plate fig={{ ...fig, from, to, name: 'Посчитайте шаги по часовой стрелке' }} />
      <button type="button" className="ac-text" onClick={() => reveal(!show)}>
        {show ? 'Спрятать ответ' : 'Показать ответ'}
      </button>
      {show && (
        <p>
          Шагов по квинтам вправо — {(to - from + 12) % 12}. Полутонов вверх в пределах октавы —{' '}
          {((to - from + 12) * 7) % 12}.
        </p>
      )}
    </>
  );
}
export function Workshop({ chapter, player }: { chapter: Chapter; player: Player }) {
  const { lab, figure } = chapter.unit;
  if (lab?.variation) return <Arrange lab={lab} player={player} />;
  if (chapter.unit.audio[0]?.grouping) return <PulseChallenge chapter={chapter} player={player} />;
  if (chapter.id === 'p07' && chapter.index === 4) return <Triplets chapter={chapter} player={player} />;
  if (lab?.figure.kind === 'grips') return <Compare lab={lab} fig={lab.figure} player={player} />;
  if (lab?.figure.kind === 'map')
    return (
      <Neck
        lab={lab}
        fig={lab.figure}
        player={player}
        retune={chapter.id === 'p05' && chapter.index >= 3 && chapter.index <= 4}
      />
    );
  if (figure.kind === 'bar') return <RhythmLab chapter={chapter} fig={figure} player={player} />;
  return (
    <>
      {figure.kind === 'table' && <FillTable fig={figure} />}
      {figure.kind === 'wheel' && <Wheel fig={figure} />}
      <Recordings tracks={chapter.unit.audio} player={player} />
    </>
  );
}
