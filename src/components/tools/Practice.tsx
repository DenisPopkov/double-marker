import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import type { Trainer } from '../../data/tools';
import { roots, russian, intervalName, type Tone } from '../../music/theory';
import { renderPluck } from '../../music/strings';

type Mini = [string, string[], number, string];
const checks: Record<Trainer, Mini[]> = {
  'chord-finder': [
    [
      'Какой аккорд дают ля, до и ми с ля в басу?',
      ['A', 'Am', 'Asus4'],
      1,
      'Три полутона от ля до ноты до дают малую терцию. Вместе с чистой квинтой ми получается Am.',
    ],
    [
      'Как лучше записать C с соль в басу?',
      ['C/G', 'G/C', 'C7'],
      0,
      'После черты пишут бас. Соль — квинта аккорда до мажор.',
    ],
  ],
  'chord-builder': [
    [
      'Какой звук добавляют к аккорду F, чтобы получить Fmaj7?',
      ['Ми-бемоль', 'Ре', 'Ми'],
      2,
      'Большая септима от фа — ми. Ми-бемоль дала бы малую септиму и аккорд F7.',
    ],
    [
      'Как в Am получить A, не меняя ля и ми?',
      ['Понизить до', 'Повысить до на полутон', 'Добавить соль'],
      1,
      'Вместо малой терции до нужна большая терция до-диез.',
    ],
  ],
  scales: [
    [
      'Какой звук отличает дорийский лад от натурального минора при одной тонике?',
      ['Высокая VI ступень', 'Низкая II ступень', 'Высокая VII ступень'],
      0,
      'От ля в натуральном миноре звучит фа, а в дорийском ладу фа-диез.',
    ],
    [
      'Сколько разных звуков в октаве минорной пентатоники?',
      ['Три', 'Пять', 'Семь'],
      1,
      'В наборе остаются 1, ♭3, 4, 5 и ♭7. Повтор тоники в другой октаве не добавляет нового имени.',
    ],
  ],
  rhythm: [
    [
      'Какую часть такта 4/4 занимает восьмая триоль из трёх звуков?',
      ['Половину', 'Три четверти', 'Одну четверть'],
      2,
      'Три ноты такой триоли занимают время двух обычных восьмых, то есть одну четверть.',
    ],
    [
      'Сколько шестнадцатых занимает восьмая с точкой?',
      ['Три', 'Две', 'Четыре'],
      0,
      'Восьмая равна двум шестнадцатым. Точка добавляет ещё одну.',
    ],
  ],
  intervals: [
    [
      'Большая терция от ля вверх приведёт к какой ноте?',
      ['До', 'До-диез', 'Ре'],
      1,
      'В большой терции четыре полутона. Ля, си, до — три буквенных имени, верхней ноте нужен диез.',
    ],
    [
      'Как называется интервал в 12 полутонов между двумя соседними ля разной высоты?',
      ['Секста', 'Септима', 'Октава'],
      2,
      'Имена совпадают, частота верхнего звука вдвое больше. Это чистая октава.',
    ],
  ],
};

const VoiceBus = createContext<RefObject<(() => void) | undefined> | null>(null);
export function VoiceGroup({ children }: { children: ReactNode }) {
  const bus = useRef<(() => void) | undefined>(undefined);
  return <VoiceBus.Provider value={bus}>{children}</VoiceBus.Provider>;
}
export function Practice({ id, children }: { id: Trainer; children: ReactNode }) {
  const prompt = useRef<HTMLHeadingElement>(null);
  const [question, setQuestion] = useState(0);
  const [answer, setAnswer] = useState<number>();
  const [ask, options, correct, explain] = checks[id][question];
  const complete = answer === correct;
  function respond(i: number) {
    if (complete) return;
    setAnswer(i);
  }
  return (
    <div className="mt">
      <VoiceGroup>{children}</VoiceGroup>
      <section className="mt-practice">
        <div>
          <p className="eyebrow">Проверьте себя</p>
          <h2 tabIndex={-1} ref={prompt}>
            {ask}
          </h2>
        </div>
        <div className="mt-practice-right">
          <div className="mt-radio" role="group" aria-label={ask}>
            {options.map((option, i) => (
              <button
                key={i}
                type="button"
                aria-pressed={answer === i}
                aria-disabled={complete}
                data-correct={(complete && answer === i) || undefined}
                onClick={() => respond(i)}
              >
                {option}
              </button>
            ))}
          </div>
          <div role="status">
            {answer !== undefined && (
              <p>{complete ? 'Верно. ' + explain : 'Пока не совпало. Попробуйте ещё раз.'}</p>
            )}
          </div>
          {complete && (
            <button
              type="button"
              className="mt-link"
              onClick={() => {
                setQuestion((question + 1) % checks[id].length);
                setAnswer(undefined);
                requestAnimationFrame(() => prompt.current?.focus());
              }}
            >
              Другой вопрос →
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

export function KeySelect({
  value,
  set,
  title = 'Основной тон',
}: {
  value: string;
  set: (v: string) => void;
  title?: string;
}) {
  return (
    <label className="mt-field">
      {title}
      <select value={value} onChange={(e) => set(e.target.value)}>
        {roots.map((r) => (
          <option key={r} value={r}>
            {r} · {russian(r)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Tones({ tones, highlight }: { tones: Tone[]; highlight?: number }) {
  return (
    <div className="mt-tones" role="group" aria-label="Состав и ступени">
      {tones.map((t) => (
        <span
          key={t.degree}
          data-main={t.number === 1 || undefined}
          data-active={highlight === t.pc || undefined}
        >
          <strong>{t.note}</strong>
          <small>{t.degree}</small>
        </span>
      ))}
    </div>
  );
}

export function Spelling({ tones, down = false }: { tones: Tone[]; down?: boolean }) {
  return (
    <details className="mt-details">
      <summary>Интервалы и полутоны</summary>
      {down && (
        <p>Ноты идут вниз. Расстояния в таблице считаем от нижней тоники вверх, как при определении ступени.</p>
      )}
      <table>
        <thead>
          <tr>
            <th>Нота</th>
            <th>Ступень</th>
            <th>Интервал от {tones[0].note}</th>
            <th>Полутонов</th>
          </tr>
        </thead>
        <tbody>
          {tones.map((t) => (
            <tr key={t.degree}>
              <td>{t.note}</td>
              <td>{t.degree}</td>
              <td>{intervalName(t.number, t.steps)}</td>
              <td>{t.steps}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {tones.some((t) => t.note.length > 2) && (
        <p>Двойной знак сдвигает ноту на два полутона. Так сохраняется правильное буквенное имя ступени.</p>
      )}
    </details>
  );
}

export function Listen({ pitches, label = 'Послушать' }: { pitches: number[]; label?: string }) {
  const bus = useContext(VoiceBus);
  const [playing, setPlaying] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const context = useRef<AudioContext | undefined>(undefined);
  const ticket = useRef(0);
  const playingSource = useRef<AudioBufferSourceNode | undefined>(undefined);
  const key = pitches.join(',');
  const stop = useCallback(() => {
    if (bus?.current === stop) bus.current = undefined;
    ++ticket.current;
    playingSource.current?.stop();
    playingSource.current = undefined;
    setPlaying(false);
  }, [bus]);
  useEffect(() => {
    function pause() {
      if (document.hidden) stop();
    }
    window.addEventListener('pagehide', stop);
    document.addEventListener('visibilitychange', pause);
    return () => {
      window.removeEventListener('pagehide', stop);
      document.removeEventListener('visibilitychange', pause);
      stop();
      if (context.current) void context.current.close();
      context.current = undefined;
    };
  }, [key, stop]);
  async function play() {
    if (playing) {
      stop();
      return;
    }
    setUnavailable(false);
    bus?.current?.();
    if (bus) bus.current = stop;
    const id = ++ticket.current;
    setPlaying(true);
    try {
      const ctx = (context.current ??= new AudioContext());
      if (ctx.state !== 'running') await ctx.resume();
      if (ticket.current !== id) return;
      const rate = 22050;
      const samples = pitches.map((midi) => renderPluck({ midi, label: '', colour: 'plain' }, rate));
      const buffer = ctx.createBuffer(1, samples[0].length, rate);
      const data = buffer.getChannelData(0);
      for (const part of samples) for (let i = 0; i < data.length; i++) data[i] += part[i] / samples.length;
      const src = ctx.createBufferSource();
      playingSource.current = src;
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.onended = () => {
        src.disconnect();
        if (ticket.current === id) {
          if (bus?.current === stop) bus.current = undefined;
          setPlaying(false);
          playingSource.current = undefined;
        }
      };
      src.start();
    } catch {
      if (id === ticket.current) {
        setPlaying(false);
        setUnavailable(true);
      }
    }
  }
  return (
    <>
      <button
        type="button"
        className="mt-listen"
        onClick={play}
        disabled={!pitches.length}
        aria-pressed={playing}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path fill="currentColor" d={playing ? 'M2 2h12v12H2z' : 'M3 1l11 7-11 7z'} />
        </svg>
        {playing ? 'Стоп' : label}
      </button>
      {unavailable && (
        <p role="status">Браузер не смог включить звук. Проверьте разрешение на воспроизведение.</p>
      )}
    </>
  );
}
