import { useEffect, useState, useRef } from 'react';
import { styles, type Grip } from '../band/model';
import { beats, chords, genres, mod, parseBar, type Genre } from '../band/spec';
import { keys, limit, parseChords, pitch, resize, writeNote, type Draft, type Bar } from './model';
import { frequency } from '../../music/guitar';
const series = (n: number) => Array.from({ length: n }, (_, k) => k);
export function Composer({
  d,
  set,
  shapes,
  index,
  select,
  locked,
}: {
  d: Draft;
  set: (v: Draft) => void;
  shapes: Grip[];
  index: number;
  select: (n: number) => void;
  locked: boolean;
}) {
  const [symbols, enter] = useState(''),
    [line, text] = useState(''),
    [error, fail] = useState('');
  const [step, go] = useState(0),
    [duration, length] = useState(4);
  const ctx = useRef<AudioContext | undefined>(undefined);
  const bar = d.bars[index],
    chord = shapes[index],
    size = beats[d.meter];
  const display = d.bars.map((b) => b.chord).join(' ');
  const pos = Math.min(size - 1, step);
  useEffect(() => enter(display), [display]);
  useEffect(() => {
    text(bar.line);
    fail('');
  }, [bar.line, index]);
  useEffect(() => go(0), [index, d.meter]);
  useEffect(
    () => () => {
      if (ctx.current) void ctx.current.close();
    },
    [],
  );
  const patch = (v: Partial<Draft>) => set({ ...d, ...v });
  function update(b: Partial<Bar>) {
    patch({ bars: d.bars.map((v, i) => (i === index ? { ...v, ...b } : v)) });
  }
  function choose(i: number) {
    select(i);
    go(0);
    fail('');
  }
  function apply() {
    try {
      const next = parseChords(d, symbols);
      set(next);
      enter(next.bars.map((b) => b.chord).join(' '));
      choose(Math.min(index, next.bars.length - 1));
    } catch (e) {
      fail((e as Error).message);
    }
  }
  function add(midi: number | null) {
    update({ line: writeNote(bar.line, size, pos, midi, duration) });
    go(pos + duration >= size ? 0 : pos + duration);
    if (midi == null) return;
    try {
      const c = (ctx.current ??= new AudioContext());
      void c.resume();
      const osc = c.createOscillator(),
        amp = c.createGain();
      osc.type = 'triangle';
      osc.frequency.value = frequency(midi);
      const now = c.currentTime;
      amp.gain.setValueAtTime(0, now);
      amp.gain.linearRampToValueAtTime(0.17, now + 0.006);
      amp.gain.exponentialRampToValueAtTime(0.0002, now + 0.38);
      osc.connect(amp).connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.39);
    } catch {
      fail('Ноту добавили без прослушивания. Проверьте звук.');
    }
  }
  const fixed = !!d.harmony;
  const cells = parseBar(bar.line, size);
  return (
    <fieldset disabled={locked} className="st-composer">
      <legend>1. Форма и мелодия</legend>
      <div className="bn-picker st-fields">
        <label>
          Название
          <input
            value={d.title}
            type="text"
            maxLength={64}
            onChange={(e) => patch({ title: e.currentTarget.value })}
          />
        </label>
        <label>
          Сопровождение
          <select value={d.style} onChange={(e) => patch({ style: e.currentTarget.value as Genre })}>
            {genres.map((g) => (
              <option key={g} value={g}>
                {styles[g]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Тональный центр
          <select disabled={fixed} value={d.key} onChange={(e) => patch({ key: e.currentTarget.value })}>
            {keys.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Размер
          <select
            disabled={fixed}
            value={d.meter}
            onChange={(e) => set(resize(d, e.currentTarget.value as Draft['meter']))}
          >
            {Object.keys(beats).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="st-time">
        <label>
          Темп · {d.bpm} BPM
          <input
            type="range"
            min="40"
            max="156"
            step="1"
            value={d.bpm}
            aria-label="Темп проекта"
            onChange={(e) => patch({ bpm: +e.target.value })}
          />
        </label>
        <label>
          <input type="checkbox" checked={d.swing} onChange={() => patch({ swing: !d.swing })} />
          Свинг
        </label>
      </div>
      {fixed ? (
        <div className="rp-note">
          <p>
            Сохранены обращения, бас и положение каподастра. Лады отсчитаны от порожка. Для смены аккордов можно
            перейти к основным видам.
          </p>
          <div className="dm-options">
            <button
              onClick={() => {
                const x = { ...d };
                delete x.harmony;
                set(x);
              }}
            >
              Освободить гармонию
            </button>
          </div>
        </div>
      ) : (
        <div className="st-chords">
          <label>
            Аккорды через пробел, по одному в такте
            <input
              type="text"
              value={symbols}
              maxLength={320}
              autoCorrect="off"
              spellCheck={false}
              onKeyDown={(e) => {
                if (e.key === 'Enter') apply();
              }}
              onChange={(e) => enter(e.currentTarget.value)}
            />
          </label>
          <div className="dm-options">
            <button onClick={apply}>Применить аккорды</button>
          </div>
        </div>
      )}
      <p className="dm-caption">
        {fixed ? (
          'Порядок тактов задаётся в мастерской гармонии.'
        ) : (
          <>
            От 1 до 32 тактов. Основа от A до G, знаки # и b. Суффиксы{' '}
            {Object.keys(chords).filter(Boolean).join(', ')}. Мажорное трезвучие пишите без суффикса. Тональный
            центр служит подсказкой. При сокращении размера длинные такты обрезаются.
          </>
        )}
      </p>
      <div className="st-cells">
        {shapes.map((g, i) => (
          <button
            key={i}
            type="button"
            aria-label={'Такт ' + (i + 1) + ' ' + g.name + ' ' + d.bars[i].part}
            aria-pressed={i === index}
            onClick={() => choose(i)}
          >
            <small>{i + 1}</small> <b>{g.name}</b> <small>{d.bars[i].part}</small>
          </button>
        ))}
      </div>
      {!fixed && (
        <div className="dm-options">
          <button
            disabled={d.bars.length >= limit}
            onClick={() => {
              const bars = d.bars.slice();
              bars.splice(index + 1, 0, { ...bar });
              patch({ bars });
              choose(index + 1);
            }}
          >
            Повторить такт
          </button>
          <button
            disabled={d.bars.length >= limit}
            onClick={() => {
              const bars = d.bars.slice();
              bars.splice(index + 1, 0, { ...bar, line: '-:' + size });
              patch({ bars });
              choose(index + 1);
            }}
          >
            Добавить пустой
          </button>
          {[-1, 1].map((sign) => (
            <button
              key={sign}
              disabled={!d.bars[index + sign]}
              onClick={() => {
                const bars = d.bars.slice();
                [bars[index], bars[index + sign]] = [bars[index + sign], bars[index]];
                patch({ bars });
                choose(index + sign);
              }}
            >
              {sign > 0 ? 'На такт вперёд' : 'На такт назад'}
            </button>
          ))}
          <button
            disabled={d.bars.length === 1}
            onClick={() => {
              patch({ bars: d.bars.filter((_, i) => i !== index) });
              choose(Math.max(0, index - 1));
            }}
          >
            Убрать такт
          </button>
        </div>
      )}
      <div className="st-line">
        <div className="dm-row">
          <h3>
            Такт {index + 1} · {chord.name}
          </h3>
          <span className="dm-tag">6 → 1 · {chord.frets.map((f) => f ?? '×').join(' ')}</span>
        </div>
        <div className="bn-picker st-bar">
          <label>
            Часть пьесы
            <input
              type="text"
              value={bar.part}
              maxLength={28}
              onChange={(e) => update({ part: e.target.value })}
            />
          </label>
          <label>
            Длительность
            <select value={duration} onChange={(e) => length(+e.target.value)}>
              {[1, 2, 3, 4, 6, 8, 12, 14, 16, 20]
                .filter((n) => n <= size || n === duration)
                .map((i) => (
                  <option key={i} value={i}>
                    {i}/16
                    {
                      (
                        {
                          1: ' · шестнадцатая',
                          2: ' · восьмая',
                          4: ' · четверть',
                          8: ' · половина',
                          16: ' · целая',
                        } as Record<number, string>
                      )[i]
                    }
                  </option>
                ))}
            </select>
          </label>
        </div>
        <p>
          Нажмите клетку, затем ноту или паузу. Звук займёт выбранную длину до конца такта. Жёлтым отмечены ноты
          аккорда.
        </p>
        <div className="st-grid" aria-label="Партия по шестнадцатым">
          {series(size).map((i) => {
            const t = cells.find((e) => e.step <= i && e.step + e.d > i)!;
            return (
              <button
                key={i}
                aria-label={
                  'Шаг ' +
                  (i + 1) +
                  ' ' +
                  (t.midi === null ? 'пауза' : t.step === i ? pitch(t.midi) : 'продолжение ' + pitch(t.midi))
                }
                aria-pressed={pos === i}
                data-on={i % 4 === 0}
                onClick={() => go(i)}
              >
                <small>{i + 1}</small> <b>{t.midi === null ? '·' : t.step === i ? pitch(t.midi) : '—'}</b>
              </button>
            );
          })}
        </div>
        <div className="st-notes">
          {series(25).map((i) => (
            <button
              key={i}
              data-chord={chord.notes.some((n) => mod(n.note - i - 52) === 0)}
              onClick={() => add(i + 52)}
            >
              {pitch(i + 52)}
            </button>
          ))}
          <button onClick={() => add(null)}>Пауза</button>
        </div>
        <details>
          <summary>Точный ввод · {bar.line}</summary>
          <p>
            Каждая запись задаёт ноту и длину в шестнадцатых. Для целого такта 4/4 подойдёт «A3:4 C4:4 E4:6
            -:2». Диапазон от E3 до E5. Сумма здесь равна {size}.
          </p>
          <label>
            Мелодия такта
            <input
              type="text"
              maxLength={180}
              spellCheck={false}
              value={line}
              onChange={(e) => text(e.currentTarget.value)}
            />
          </label>
          <div className="dm-options">
            <button
              onClick={() => {
                try {
                  parseBar(line, size);
                  update({ line: line.trim() });
                  fail('');
                } catch (e) {
                  fail((e as Error).message);
                }
              }}
            >
              Применить мелодию
            </button>
            <button
              onClick={() => {
                update({ line: '-:' + size });
                go(0);
              }}
            >
              Очистить мелодию такта
            </button>
          </div>
        </details>
        {error && (
          <p className="dm-fault" role="alert">
            {error}
          </p>
        )}
      </div>
    </fieldset>
  );
}
