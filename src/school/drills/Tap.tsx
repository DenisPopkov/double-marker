import { useEffect, useRef, useState } from 'react';
import type { Player } from './audio';
import { countLabel, ladder, type Level } from './questions';
import { finish, type Navigate, type RecordProgress } from './progress';
import { assess, createRun, guideFor, renderRun, tipFor, calibrate, type Run, type Verdict } from './pulse';
import { renderGuide } from './sound';

const instructions = [
  'По одному удару на каждый щелчок метронома. На один такт приходится четыре удара.',
  'Два удара на щелчок. Говорите «раз и два и три и четыре и», равномерно деля промежутки пополам.',
  'Ударьте на «раз», на «и» после двух и на «четыре». Считайте восьмые группами по три, три и две.',
  'Те же три удара за такт. Во втором и третьем тактах щелчки и подсветка исчезнут. Продолжайте играть.',
];
const signed = (n: number) => (n > 0 ? '+' + n : String(n));
type Result = { run: Run; verdict: Verdict; correction: number };
function TapResult({ result }: { result: Result }) {
  const { run, verdict: v, correction } = result;
  const barCount = run.bars.length - 1;
  const each = v.offsets.length / barCount;
  return (
    <section className="dr-stack dr-outcome" aria-label="Точность ударов">
      <div className="dm-row">
        <h3>{v.score} из 100</h3>
        <b>
          {ladder.tap[run.level - 1]} · {run.bpm} уд/мин
        </b>
      </div>
      <p>{tipFor(run, v)}</p>
      <dl className="dr-stats">
        <div>
          <dt>В окне</dt>
          <dd>
            {v.matched} из {v.offsets.length}
          </dd>
        </div>
        <div>
          <dt>Пропуски</dt>
          <dd>{v.missed}</dd>
        </div>
        <div>
          <dt>Лишние</dt>
          <dd>{v.extra}</dd>
        </div>
        <div>
          <dt>Средняя ошибка</dt>
          <dd>{v.matched ? v.absolute + ' мс' : '—'}</dd>
        </div>
      </dl>
      <div className="dr-chart" aria-hidden="true">
        <div className="dr-axis">
          <span>+{run.window}</span>
          <span>0 мс</span>
          <span>−{run.window}</span>
        </div>
        {run.bars.slice(1).map((on, i) => (
          <div key={i} data-muted={!on} className="dr-plot">
            {v.offsets.slice(i * each, (i + 1) * each).map((n, j) => (
              <span key={j}>
                {n === null ? (
                  <b>×</b>
                ) : (
                  <i data-tight={Math.abs(n) <= 18} style={{ top: 50 - (n / run.window) * 50 + '%' }} />
                )}
              </span>
            ))}
            <small>{i + 1}</small>
          </div>
        ))}
      </div>
      <p className="dm-caption">
        Синим отмечены точные удары в пределах ±18 мс. Остальные точки под линией — раньше ({v.early}), над ней
        — позже ({v.late}). Крестик означает пропуск. Поправка {signed(correction)} мс.
      </p>
      <details>
        <summary>Все отклонения в миллисекундах</summary>
        <p>
          Сравниваем каждый удар с ближайшей целью в пределах ±{run.window} мс. При повторе оставляем лучшее
          попадание. Чем ближе к краю окна, тем меньше баллов. Пропуски и лишние удары снижают результат.
        </p>
        {run.bars.slice(1).map((on, i) => (
          <p key={i}>
            <b>
              Такт {i + 1}
              {!on ? ' без клика' : ''}.
            </b>{' '}
            {v.offsets
              .slice(i * each, (i + 1) * each)
              .map(
                (n, j) =>
                  countLabel(run.targets[i * each + j].part, 2) + ' → ' + (n === null ? 'пропуск' : signed(n)),
              )
              .join(' · ')}
          </p>
        ))}
      </details>
    </section>
  );
}

type TapProps = {
  level: Level;
  bpm: number;
  audio: Player;
  correction: number | null;
  save: RecordProgress;
  go: Navigate;
};
export function Tap({ level, bpm, audio, correction, save, go }: TapProps) {
  const [result, setResult] = useState<Result>();
  const [status, setStatus] = useState('');
  const [active, setActive] = useState<Run>();
  const [step, setStep] = useState(-1);
  const [count, setCount] = useState(0);
  const pad = useRef<HTMLButtonElement>(null);
  const taps = useRef<number[]>([]);
  const playing = audio.playing === 'run';
  const demo = audio.playing === 'demo';
  const calibrating = !!active?.calibration && playing;
  const currentLevel = calibrating ? 1 : level;
  const guide = guideFor(currentLevel);
  const lastStep = !!active && step >= active.beats * 2;
  const bar = Math.floor(step / 8);
  const quiet = playing && bar >= 0 && !lastStep && !active?.bars[bar];
  const beat = step < 0 ? 0 : (Math.floor(step / 2) % 4) + 1;
  const word = lastStep
    ? 'Финиш'
    : quiet
      ? 'Держите пульс в тишине'
      : bar < 0
        ? 'Готовьтесь'
        : bar === 0
          ? 'Отсчёт · ' + beat
          : 'Такт ' + bar + ' · доля ' + beat;
  useEffect(() => {
    if (!playing || !pad.current) return;
    pad.current.focus({ preventScroll: true });
    const box = pad.current.getBoundingClientRect();
    if (box.top < 175 || box.bottom > innerHeight - 105)
      pad.current.scrollIntoView({ block: 'center', behavior: 'instant' });
  }, [playing]);
  const launch = (calibration: boolean) => {
    const r = createRun(level, bpm, calibration);
    setResult(undefined);
    setActive(r);
    setStatus('');
    setCount(0);
    setStep(-1);
    taps.current = [];
    void audio.play({
      label: 'run',
      render: (rate) => renderRun(r, rate),
      frame: (ms) => setStep(Math.floor((ms / r.interval) * 2)),
      finish: () => {
        const v = assess(r, taps.current, calibration ? 0 : (correction ?? 0));
        if (calibration) {
          const c = calibrate(v);
          if (c.ms === undefined) {
            setStatus(c.reason);
            return;
          }
          save((d) => ({ ...d, correction: c.ms }));
          setStatus(
            'Калибровка завершена. Поправка ' + signed(c.ms) + ' мс будет учитываться в следующих попытках.',
          );
          return;
        }
        if (v.matched + v.extra === 0) {
          setStatus(
            'После отсчёта не было нажатий. Начните ещё раз и нажимайте на площадку со следующего «раз».',
          );
          return;
        }
        setResult({ run: r, verdict: v, correction: correction ?? 0 });
        setStatus('Готово. Ваша точность — ' + v.score + ' из 100.');
        save(
          (d) => finish(d, { mode: 'tap', level, score: v.score, bpm, at: Date.now() }),
          [
            {
              tool: 'rhythm',
              exercise: 'Простукивание · ' + ladder.tap[level - 1],
              score: v.score,
              bpm,
              detail:
                'Попаданий ' +
                v.matched +
                ' из ' +
                r.targets.length +
                ', лишних ' +
                v.extra +
                '. ' +
                (v.matched ? 'Средняя ошибка ' + v.absolute + ' мс.' : '') +
                ' Поправка ' +
                signed(correction ?? 0) +
                ' мс.',
            },
          ],
        );
      },
    });
  };
  const hit = (stamp: number) => {
    if (!playing || !active) return;
    const t = audio.elapsed(stamp);
    const corrected = t - (calibrating ? 0 : (correction ?? 0));
    if (corrected < active.targets[0].ms - active.window || corrected > active.beats * active.interval) return;
    taps.current.push(t);
    setCount(taps.current.length);
  };
  const showDemo = () =>
    void audio.play({ label: 'demo', render: (rate, voice) => renderGuide(level, rate, bpm, voice) });
  return (
    <div className="dr-stack">
      <h2>{calibrating ? 'Калибровка · 80 уд/мин' : ladder.tap[level - 1]}</h2>
      <p>
        {calibrating
          ? 'Сначала четыре щелчка для отсчёта. Затем нажимайте на каждый щелчок ещё три такта. Всего 12 ударов.'
          : instructions[level - 1]}
      </p>
      <section className="dr-screen dr-play" aria-label="Поле простукивания">
        <div className="dm-row">
          <span className="dm-tag">{playing ? word : demo ? 'Два такта для примера' : 'Отсчёт + 4 такта'}</span>
          <b>{calibrating ? 80 : bpm} уд/мин</b>
        </div>
        <div className="dr-guide" aria-hidden="true">
          {Array.from({ length: 8 }, (_, i) => (
            <span
              key={i}
              data-hit={guide.includes(i)}
              data-on={playing && !quiet && !lastStep && step >= 0 && step % 8 === i}
            >
              {i % 2 === 0 ? i / 2 + 1 : 'и'}
            </span>
          ))}
        </div>
        {playing ? (
          <button
            type="button"
            ref={pad}
            className="dr-pad"
            aria-keyshortcuts="Space Enter"
            onPointerDown={(e) => {
              if (e.button === 0 && e.isPrimary) {
                e.preventDefault();
                e.currentTarget.focus({ preventScroll: true });
                hit(e.timeStamp);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                if (!e.repeat) hit(e.timeStamp);
              }
            }}
            onKeyUp={(e) => {
              if (e.key === ' ' || e.key === 'Enter') e.preventDefault();
            }}
            onClick={(e) => {
              if (e.detail === 0) hit(e.timeStamp);
            }}
          >
            <span>Удар</span>
            <small>Касание · Пробел · Enter</small>
          </button>
        ) : (
          <p>После четырёх щелчков нажимайте на площадку или клавишу пробела на отмеченных шагах.</p>
        )}
        <div className="actions">
          {playing || demo ? (
            <button className="btn paper" onClick={audio.stop}>
              Остановить
            </button>
          ) : (
            <>
              <button className="btn" onClick={() => launch(false)}>
                Начать попытку
              </button>
              <button className="btn line" onClick={showDemo}>
                Слушать рисунок
              </button>
            </>
          )}
          {playing && <span>Нажатий · {count}</span>}
        </div>
      </section>
      <p role="status" className="dr-note">
        {status}
      </p>
      {result && <TapResult result={result} />}
      {result && result.verdict.score >= 80 && level < 4 && (
        <div>
          <button className="btn ink" onClick={() => go('tap', (level + 1) as Level)}>
            Уровень {level + 1} · {ladder.tap[level]}
          </button>
        </div>
      )}
      <section className="dr-group dr-calibrate" aria-label="Калибровка">
        <h3>Калибровка</h3>
        <p className="dm-caption">
          Поправка сейчас · <b>{correction === null ? 'нет' : signed(correction) + ' мс'}</b>. Проба оценивает
          общий сдвиг ваших движений и устройства. Сменили наушники или способ ввода — повторите её.
        </p>
        <div className="actions">
          <button className="btn line" disabled={!!audio.playing} onClick={() => launch(true)}>
            Измерить задержку
          </button>
          {correction !== null && (
            <button
              className="dm-under"
              disabled={!!audio.playing}
              onClick={() => {
                save((d) => ({ ...d, correction: null }));
                setStatus('Поправка сброшена.');
              }}
            >
              Сбросить поправку
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
