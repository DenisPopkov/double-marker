import { Steps } from '../../school/access/Steps';
import { useRef, useEffect, useState, type RefObject } from 'react';
import {
  bar,
  capacity,
  quarter,
  rhythmTone,
  seconds,
  values,
  type Meter,
  type Moment,
} from '../../music/rhythm';

export const durationText = (s: number) =>
  s
    .toFixed(3)
    .replace(/\.?0+$/, '')
    .replace('.', ',') + ' с';

const staff = [50, 62, 74, 86, 98];
const tablature = [155, 169, 183, 197, 211, 225];

// The exercise is written for guitar in the octave-transposing treble clef.
// Sounding A3 is therefore written in the second space, A4.
function Signature({ meter }: { meter: Meter }) {
  return (
    <svg className="mt-clef" aria-hidden="true" width="77" height="320" viewBox="0 0 77 320">
      <g stroke="currentColor">
        {[...staff, ...tablature].map((y) => (
          <path d={'M0 ' + y + 'h77'} key={y} />
        ))}
      </g>
      <path d="M64 50V98M64 155V225" stroke="currentColor" strokeWidth="1.5" />
      <path
        stroke="currentColor"
        fill="none"
        strokeWidth="2.1"
        d="M25 94C6 86 24 65 36 80C46 95 21 109 10 92C-5 68 43 57 26 28C14 42 23 60 26 82L31 110C34 127 12 125 17 114"
      />
      <path
        fill="currentColor"
        d="M25 94C7 85 23 67 36 80C24 74 13 88 25 94M10 92C-7 69 31 56 29 35C39 57 3 69 10 92M26 28C21 29 14 45 22 61C18 47 25 38 30 37Z"
      />
      <circle cx="20" cy="114" r="4.7" fill="currentColor" />
      <g textAnchor="middle" fontWeight={700} fill="currentColor">
        <text x="24" y="138" fontSize="13">
          8
        </text>
        {meter.name.split('/').map((digit, i) => (
          <text key={i} x="51" y={73 + 24 * i} fontSize={30} fontFamily="Georgia,serif">
            {digit}
          </text>
        ))}
        {['T', 'A', 'B'].map((letter, i) => (
          <text
            key={letter}
            x="29"
            y={178 + i * 21}
            fontSize="23"
            paintOrder="stroke"
            stroke="var(--paper)"
            strokeWidth={3}
          >
            {letter}
          </text>
        ))}
      </g>
      <g fill="currentColor" fontFamily="var(--mono)" fontSize={12} fontWeight={500}>
        <text x="2" y="265">
          ВРЕМЯ
        </text>
        <text x="2" y="311">
          ДОЛИ
        </text>
      </g>
    </svg>
  );
}

function Note({ item }: { item: Moment['item'] }) {
  const { kind, rest, dots } = item;
  if (rest) {
    if (kind === 'whole' || kind === 'half')
      return <rect x={10} y={kind === 'whole' ? 62 : 68} width={15} height={6} fill="currentColor" />;
    if (kind === 'quarter')
      return <path fill="currentColor" d="M15 55l8 12-5 9 7 9C14 82 14 89 20 94 9 89 9 79 20 82L12 73l6-10z" />;
    return (
      <g fill="currentColor">
        <path d="M9 68q6 6 15 0l-7 18h-2l6-15q-10 4-12-3" />
        <circle cx={12} cy={67} r={3.3} />
        {kind === 'sixteenth' && (
          <>
            <path d="M6 78q6 6 14 0l-7 18h-2l6-15q-10 4-11-3" />
            <circle cx={9} cy={77} r={3.3} />
          </>
        )}
      </g>
    );
  }
  return (
    <g fill="currentColor">
      {kind === 'whole' ? (
        <path fillRule="evenodd" d="M7 80a10 6 0 1 0 20 0a10 6 0 1 0-20 0M12.5 78c0-6 8-4 9 4 0 6-8 4-9-4" />
      ) : (
        <>
          <ellipse cx={17} cy={80} rx={7.3} ry={5.25} transform="rotate(-23 17 80)" />
          {kind === 'half' && (
            <ellipse cx={17} cy={80} rx={6.3} ry={2.4} fill="var(--paper)" transform="rotate(-32 17 80)" />
          )}
          <rect x={22.2} y={40} width={1.8} height={39} />
          {(kind === 'eighth' || kind === 'sixteenth') && (
            <path d="M23 40C24 51 41 53 31 70 36 55 23 56 23 50Z" />
          )}
          {kind === 'sixteenth' && <path d="M23 50C24 60 39 63 31 76 35 65 23 66 23 60Z" />}
        </>
      )}
      {dots && <circle cx={29} cy={80} r={2.3} />}
    </g>
  );
}

type Props = {
  sequence: string[];
  meter: Meter;
  bpm: number;
  selected: number;
  choose: (i: number) => void;
  head: RefObject<HTMLDivElement | null>;
  playing: boolean;
};
export function Score({ sequence, meter, bpm, selected, choose, head, playing }: Props) {
  const scroll = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState({ left: false, right: false });
  function edges() {
    const frame = scroll.current;
    if (!frame) return;
    const left = frame.scrollLeft > 2,
      right = frame.scrollWidth - frame.scrollLeft > frame.clientWidth + 2;
    setOverflow((old) => (old.left === left && old.right === right ? old : { left, right }));
  }
  function move(by: number) {
    const frame = scroll.current;
    if (!frame) return;
    frame.scrollBy({ left: by * frame.clientWidth * 0.72, behavior: 'instant' });
  }
  useEffect(() => {
    if (!scroll.current) return;
    edges();
    const observer = new ResizeObserver(edges);
    observer.observe(scroll.current);
    return () => observer.disconnect();
  }, [sequence, meter]);
  const score = bar(sequence, meter);
  const total = capacity(meter);
  const percent = (tick: number) => (100 * tick) / total + '%';
  const minimum = total / Math.min(quarter, ...score.events.map((e) => e.duration));
  const beats = Array.from({ length: meter.beats }, (_, i) => i);
  useEffect(() => {
    if (!scroll.current) return;
    const frame = scroll.current;
    const item = frame.querySelector<HTMLButtonElement>('.mt-event[aria-pressed=true]');
    if (!item) {
      frame.scrollLeft = 0;
      return;
    }
    if (!playing && item.matches(':focus')) return;
    const bounds = frame.getBoundingClientRect();
    const current = item.getBoundingClientRect();
    if (current.right > bounds.right || current.left < bounds.left)
      frame.scrollLeft += current.left - bounds.left - 60;
  }, [playing, selected, sequence]);
  return (
    <div className="mt-sheet">
      <div
        className="mt-scroll"
        ref={scroll}
        onScroll={edges}
        role="region"
        aria-label="Нотный стан, табулатура и временная шкала"
        tabIndex={overflow.left || overflow.right ? 0 : -1}
      >
        <div className="mt-rails" style={{ minWidth: Math.max(292, 100 + Math.ceil(minimum * 37)) + 'px' }}>
          <Signature meter={meter} />
          <div className="mt-score">
            <svg className="mt-rules" width="100%" height="320" aria-hidden="true">
              {[...staff, ...tablature].map((y) => (
                <line key={y} x1="0" x2="100%" y1={y} y2={y} stroke="currentColor" />
              ))}
              {beats.map((beat) => (
                <line
                  key={beat}
                  x1={percent(beat * meter.beatTicks)}
                  x2={percent(beat * meter.beatTicks)}
                  y1="36"
                  y2="315"
                  stroke="currentColor"
                  opacity=".3"
                  strokeDasharray="3 4"
                />
              ))}

              <line x1="100%" x2="100%" y1="50" y2="98" stroke="currentColor" strokeWidth="4" />
              <line x1="100%" x2="100%" y1="155" y2="225" stroke="currentColor" strokeWidth="4" />
            </svg>
            {score.events.map((event, i) => {
              const label =
                event.name +
                ', ' +
                durationText(seconds(event.duration, meter, bpm)) +
                (event.item.rest ? '' : ', ' + rhythmTone.string + '-я струна, лад ' + rhythmTone.fret);
              const time = durationText(seconds(event.start, meter, bpm));
              return (
                <button
                  type="button"
                  key={i}
                  className="mt-event"
                  data-rest={event.item.rest || undefined}
                  aria-label={i + 1 + '. ' + label + ', начало ' + time}
                  aria-pressed={selected === i}
                  style={{ left: percent(event.start), width: percent(event.duration) }}
                  onClick={() => choose(i)}
                >
                  <svg
                    aria-hidden="true"
                    width={38}
                    height={240}
                    viewBox="0 0 38 240"
                    className={event.item.fullBar ? 'mt-bar-rest' : ''}
                  >
                    <Note item={event.item} />
                    {!event.item.rest && (
                      <text
                        fill="currentColor"
                        textAnchor="middle"
                        x={17}
                        y={tablature[rhythmTone.string - 1] + 6}
                        fontSize={18}
                        fontFamily="var(--mono)"
                        fontWeight={600}
                        paintOrder="stroke"
                        stroke="var(--paper)"
                        strokeWidth={5}
                      >
                        {rhythmTone.fret}
                      </text>
                    )}
                  </svg>
                  <span aria-hidden="true" className="mt-length" />
                </button>
              );
            })}
            {score.events.map(
              (event, i) =>
                event.item.triplet &&
                !event.part && (
                  <span
                    aria-hidden="true"
                    className="mt-triplet"
                    key={i}
                    style={{ left: percent(event.start), width: percent(event.duration * 2) }}
                  >
                    <strong>3</strong>
                  </span>
                ),
            )}
            {beats.map((beat) => (
              <small className="mt-beat" key={beat} style={{ left: percent(beat * meter.beatTicks) }}>
                {beat + 1}
              </small>
            ))}
            {score.remaining > 0 && <span className="mt-space" style={{ left: percent(score.used) }} />}
            <div ref={head} className="mt-head" hidden={!playing} aria-hidden="true" />
          </div>
        </div>
      </div>
      {(overflow.left || overflow.right) && (
        <div className="mt-paging">
          <button type="button" aria-label="К началу такта" disabled={!overflow.left} onClick={() => move(-1)}>
            ←
          </button>
          <span>Листайте такт по горизонтали</span>
          <button type="button" aria-label="К концу такта" disabled={!overflow.right} onClick={() => move(1)}>
            →
          </button>
        </div>
      )}
      <div className="mt-legend">
        <span>
          <i data-tone="clock" />
          Выбрано
        </span>
        <span>
          <i data-tone="length" />
          Звук
        </span>
        <span>
          <i data-tone="rest" />
          Пауза
        </span>
        <span className="mt-total">Весь такт · {durationText(seconds(total, meter, bpm))}</span>
      </div>
      <Steps
        active={selected}
        description={{
          title: 'Ритм такта словами',
          intro:
            'Размер ' +
            meter.name +
            '. Темп — ' +
            bpm +
            ' ударов в минуту. Каждая нота звучит на третьей струне, на втором ладу. Звучит ля малой октавы, на стане ля первой октавы между второй и третьей линиями.' +
            (score.remaining
              ? ' Свободно в конце такта — ' + durationText(seconds(score.remaining, meter, bpm)) + '.'
              : ''),
          lines: score.events.map(
            (e) =>
              e.name +
              '. Начало — ' +
              durationText(seconds(e.start, meter, bpm)) +
              '. Длительность — ' +
              durationText(seconds(e.duration, meter, bpm)) +
              '.',
          ),
        }}
      />
    </div>
  );
}

export function SymbolKey({ id, staffLines = false }: { id: string; staffLines?: boolean }) {
  const value = values[id];
  return (
    <svg viewBox="0 27 38 76" width={25} height={49} aria-hidden="true">
      {staffLines && (
        <g stroke="currentColor" strokeWidth=".85" opacity=".62">
          {staff.map((y) => (
            <path key={y} d={'M0 ' + y + 'h38'} />
          ))}
        </g>
      )}
      <Note item={value} />
      {value.triplet && (
        <text x="7" y="49" fontSize="17" fill="currentColor">
          3
        </text>
      )}
    </svg>
  );
}
