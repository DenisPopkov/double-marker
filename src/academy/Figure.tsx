import { Steps } from '../school/access/Steps';
import { describeFigure } from '../school/access/notation';
import { useLeft } from '../school/orientation/useLeft';
import { leftText } from '../school/orientation/text';
import { geometry, flipPath, flipX } from '../school/orientation/drawings';
import { bodyHit, bodyNames } from '../music/body';
import { tabPoint, explainTouch, harmonic, intervalOf } from '../music/partials';
import { strokes } from './strokes';
import { accidentals, spelling, eighthGroup } from './notation';
import { stringTone, noteTone } from '../music/colour-key';
import { Fragment } from 'react';
import { countAt, note, pitch, fingering, type Figure } from './model';

const rows = (n: number) => Array.from({ length: n }, (_, i) => i);
const ink = ['#252728', '#2444b6', '#ab3309', '#e8ecfd', '#ffe4ce', '#f3f1e9', 'none', '#ffffff', '#96958d'];
const colours = ['#2444b6', '#ab3309', '#252728'];
export function Plate({
  fig,
  active = -1,
  blank = false,
  hide = '',
  selected = -1,
  staticNotes = false,
  indexLink,
}: {
  fig: Figure;
  active?: number;
  blank?: boolean;
  hide?: string;
  selected?: number;
  staticNotes?: boolean;
  indexLink?: (page: number, form: number) => string | undefined;
}) {
  const left = useLeft();
  const word = left ? leftText : (s: string) => s;
  const description = describeFigure(fig, left, hide, blank);
  const axis = left && fig.kind === 'table' && fig.drawing ? geometry(fig.drawing) : undefined;
  return (
    <figure className={'press-plate is-' + fig.kind}>
      <figcaption>{fig.name}</figcaption>
      {fig.kind === 'map' && (
        <div className="chart-pan" role="group" aria-label="Схема струн">
          <div className={fig.max > 7 ? 'board-long' : ''}>
            <Board fig={fig} blank={blank} active={active} start={0} end={fig.max} />
          </div>
          {fig.max > 7 && (
            <div className="board-split">
              {[0, 1].map((n) => {
                const half = Math.ceil((fig.max + 1) / 2);
                return (
                  <Board
                    key={n}
                    fig={fig}
                    blank={blank}
                    active={active}
                    start={n * half}
                    end={n ? fig.max : half - 1}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}
      {fig.kind === 'grips' && (
        <div className="grips">
          {fig.chords.map(({ name, shape, tones }, i) => {
            const first = fingering(fig.chords[0].shape);
            const positions = fingering(shape)
              .map(Number)
              .filter((n) => n > 0);
            const lo = Math.max(1, Math.max(...positions) - 4);
            return (
              <div key={shape + name + i} className={selected === i ? 'live' : ''}>
                <b>{name}</b>
                <svg viewBox="0 0 178 184" role="img" aria-label={name + ' ' + shape + ' ' + tones}>
                  {rows(6).map((j) => (
                    <path
                      key={j}
                      d={'M' + (27 + 25 * j) + ' 37v125M27 ' + (37 + 25 * j) + 'h125'}
                      stroke="currentColor"
                      strokeWidth={1.1}
                    />
                  ))}
                  {lo === 1 ? (
                    <path d="M26 37h127" stroke="currentColor" strokeWidth={5} />
                  ) : (
                    <text x="11" y="56" fontSize="13">
                      {lo}
                    </text>
                  )}
                  {fingering(shape).map((s, j) => {
                    const x = 27 + j * 25,
                      y = s === 'x' || s === '0' ? 16 : 49.5 + 25 * (Number(s) - lo),
                      changed = s !== first[j] || fig.chords.some((z) => fingering(z.shape)[j] !== s);
                    return (
                      <g key={j} transform={'translate(' + x + ',' + y + ')'}>
                        {s === 'x' ? (
                          <text y="6" fontSize="20">
                            ×
                          </text>
                        ) : (
                          <>
                            <circle r="11" fill={changed ? '#bd390b' : '#172a79'} />
                            <text fill="white" y="5" fontSize={s.length > 1 ? 13 : 15}>
                              {s}
                            </text>
                          </>
                        )}
                      </g>
                    );
                  })}
                  {rows(6).map((j) => (
                    <text key={j} x={27 + 25 * j} y={179} fill={stringTone(6 - j)} fontSize={12}>
                      {6 - j}
                    </text>
                  ))}
                </svg>
                <code>{shape}</code>
                <span>
                  {tones.split('–').map((n, j) => (
                    <Fragment key={j}>
                      {j > 0 ? '–' : ''}
                      <em className={fig.chords.some((c) => c.tones.split('–')[j] !== n) ? 'change' : ''}>
                        {n}
                      </em>
                    </Fragment>
                  ))}
                </span>
              </div>
            );
          })}
        </div>
      )}
      {fig.kind === 'bar' && <Staff bar={fig} active={active} hide={hide} />}
      {fig.kind === 'table' && (
        <div className="chart-pan" tabIndex={0} role="region" aria-label={fig.name}>
          {fig.drawing && !blank && (
            <svg
              viewBox="0 0 660 158"
              className="study-drawing"
              role="img"
              data-reversed={axis ? 'spatial' : undefined}
              aria-label={
                fig.drawing.reading && description
                  ? [description.intro, ...description.lines].join(' ')
                  : word(fig.drawing.alt)
              }
            >
              {fig.drawing.paths.map(([d, s, f = 6, w = 2], i) =>
                axis?.split && i === 14 ? (
                  <g key={i}>
                    {d
                      .split('M')
                      .slice(1)
                      .map((piece, n) => (
                        <path
                          key={n}
                          transform={flipPath(n === 0 ? 505 : 178)}
                          d={'M' + piece}
                          stroke={ink[s]}
                          fill={ink[f]}
                          strokeWidth={w}
                          strokeLinejoin="round"
                          strokeLinecap="round"
                        />
                      ))}
                  </g>
                ) : (
                  <path
                    transform={axis ? flipPath(axis.path(i)) : undefined}
                    key={i}
                    d={d}
                    stroke={ink[s]}
                    fill={ink[f]}
                    strokeWidth={w}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                ),
              )}
              {fig.drawing.labels.map(([x, y, v, c = 0], i) => (
                <text
                  key={i}
                  x={axis ? flipX(axis.label(i), x) : x}
                  y={Math.max(19, y)}
                  fontSize={17}
                  fontWeight={650}
                  fill={ink[c]}
                >
                  {word(v)}
                </text>
              ))}
            </svg>
          )}
          <table>
            <thead>
              <tr>
                {fig.cols.map((c, i) => (
                  <th key={i}>{word(c)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {fig.rows.map((r, i) => (
                <tr key={i} className={active === i ? 'on' : ''}>
                  {r.map((c, j) => (
                    <td key={j}>
                      {blank && j
                        ? ''
                        : indexLink && j && c !== '—'
                          ? c.split(', ').map((v, k) => {
                              const href = indexLink(Number(v), j);
                              return (
                                <Fragment key={k}>
                                  {k ? ', ' : ''}
                                  {href ? (
                                    <a
                                      className="atlas-ref"
                                      href={href}
                                      aria-label={'Страница ' + v + ', форма ' + 'АБВ'[j - 1]}
                                    >
                                      {v}
                                    </a>
                                  ) : (
                                    v
                                  )}
                                </Fragment>
                              );
                            })
                          : word(c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {fig.kind === 'wheel' && (
        <svg
          viewBox="0 0 360 355"
          className="cycle"
          role="img"
          aria-label={blank ? 'Двенадцать пустых секторов' : fig.keys.join(' ')}
        >
          <circle cx={180} cy={177} r={145} stroke="currentColor" fill="none" strokeWidth="2" />
          <circle cx={180} cy={177} r={98} stroke="currentColor" fill="none" strokeDasharray="4 5" />
          {fig.keys.map((k, i) => {
            const a = (i * Math.PI) / 6;
            const active = i === fig.from || i === fig.to;
            return (
              <g
                key={i}
                transform={'translate(' + (180 + Math.sin(a) * 145) + ',' + (177 - Math.cos(a) * 145) + ')'}
              >
                <circle
                  r="26"
                  fill={blank || !active ? '#fff' : i === fig.to ? '#ffb633' : '#2646ad'}
                  stroke="currentColor"
                  strokeWidth="2"
                />
                {!blank && (
                  <text y="7" fontSize={19} fill={i === fig.from ? 'white' : 'currentColor'}>
                    {k}
                  </text>
                )}
              </g>
            );
          })}
          <text x="180" y="174" fontSize="21">
            {blank ? 'ВПИШИТЕ' : fig.keys[fig.from] + ' → ' + fig.keys[fig.to]}
          </text>
          <text x="180" y="197" fontSize="12">
            КВИНТА ПО ЧАСОВОЙ
          </text>
        </svg>
      )}
      <Steps
        staticNotes={staticNotes}
        description={description}
        active={fig.kind === 'grips' ? selected : active}
      />
    </figure>
  );
}

function Board({
  fig,
  active,
  blank,
  start,
  end,
}: {
  fig: Extract<Figure, { kind: 'map' }>;
  active: number;
  blank: boolean;
  start: number;
  end: number;
}) {
  return (
    <svg
      className="board-map"
      role="img"
      aria-label={
        'Лады ' +
        start +
        '–' +
        end +
        '. ' +
        (blank
          ? 'Пустая схема'
          : fig.points
              .filter(([, f]) => f >= start && f <= end)
              .map(([s, f]) => 'Струна ' + s + ' лад ' + f + ' ' + note(pitch(s, f, fig.tuning)))
              .join(', '))
      }
      viewBox={'0 0 ' + ((end - start) * 44 + 130) + ' 253'}
    >
      {rows(end - start + 1)
        .map((i) => start + i)
        .map((i) => (
          <g key={i} transform={'translate(' + (85 + (i - start) * 44) + ',0)'}>
            <text x="0" y="22" fontSize="17">
              {i}
            </text>
            <path d="M22 43V225" stroke="currentColor" strokeWidth={i === 0 ? 5 : 1} />
            {[3, 5, 7, 9, 12].includes(i) && <circle r="4" cy={i === 12 ? 99 : 135} fill="#ccc5b7" />}
            {i === 12 && <circle r="4" cy="171" fill="#ccc5b7" />}
          </g>
        ))}
      {rows(6).map((i) => (
        <g key={i} transform={'translate(0,' + (45 + 36 * i) + ')'}>
          <text x={12} y={6} fontSize="16" fill={stringTone(i + 1)}>
            {i + 1}
          </text>
          <text x={46} y={5} fontSize="15" fill={noteTone(fig.tuning[5 - i])}>
            {note(fig.tuning[5 - i])}
          </text>
          <path d={'M65 0H' + ((end - start) * 44 + 107)} stroke="currentColor" strokeWidth={1 + i * 0.46} />
        </g>
      ))}
      {!blank &&
        fig.points.map(([s, f], i) => {
          if (f < start || f > end) return null;
          const value = pitch(s, f, fig.tuning);
          return (
            <g key={i} transform={'translate(' + (85 + 44 * (f - start)) + ',' + (45 + (s - 1) * 36) + ')'}>
              {fig.paired && i >= 2 ? (
                <rect x={-16} y={-16} width={32} height={32} rx={4} fill={colours[0]} />
              ) : (
                <circle
                  r={i === active ? 18 : 16}
                  fill={
                    i === active
                      ? fig.paired
                        ? colours[1]
                        : '#fddd29'
                      : fig.paired
                        ? colours[1]
                        : noteTone(value)
                  }
                />
              )}
              <text
                y="5"
                fill={!fig.paired && i === active ? '#161616' : '#fff'}
                fontSize={note(value).length === 2 ? 15 : 12}
              >
                {note(value)}
              </text>
            </g>
          );
        })}
    </svg>
  );
}
export function Staff({
  bar,
  englishLabel,
  active,
  hide,
  only = false,
}: {
  bar: Extract<Figure, { kind: 'bar' }>;
  active: number;
  hide: string;
  only?: boolean;
  englishLabel?: string;
}) {
  const size = bar.beats.reduce((a, b) => a + b[2], 0);
  const dx = Math.max(bar.beats.some((b) => b[2] === 0.5) ? 74 : 54, 418 / size);
  const width = dx * size + 97;
  const times = bar.beats.map((_, i) => bar.beats.slice(0, i).reduce((s, b) => s + b[2], 0));
  const xAt = (t: number) => 94 + t * dx;
  const accentAt = (i: number) => hide !== 'count' && bar.beats[i][0] > 0 && bar.accents.includes(times[i]);
  const yAt = (i: number) =>
    98 -
    6 *
      (spelling(pitch(bar.beats[i][0], bar.beats[i][1], bar.tuning) + intervalOf(bar.beats[i][3])) -
        spelling(52));
  // Regular first-string notes above the 12th fret also need headroom.
  const rises = bar.beats.some((b, i) => harmonic(b[3]) || (b[0] > 0 && yAt(i) < 14));
  const signs = accidentals(bar.beats, bar.tuning);
  // Leave an extra gap below accidentals on low D and C in lowered tunings.
  const tabTop = Math.max(157, ...bar.beats.map(([s], i) => (s ? yAt(i) + (signs[i] ? 19 : 11) : 0)));
  const joined = (i: number) =>
    i >= 0 &&
    bar.beats[i]?.[0] &&
    bar.beats[i + 1]?.[0] &&
    bar.beats[i][2] <= 1 &&
    bar.beats[i + 1][2] === bar.beats[i][2] &&
    eighthGroup(times[i], bar.meter, bar.accents) === eighthGroup(times[i + 1], bar.meter, bar.accents);
  const ticks = Array.from(new Set([...rows(size), ...times])).sort((a, b) => a - b);
  return (
    <div
      className="chart-pan"
      tabIndex={only ? undefined : 0}
      role={only ? undefined : 'region'}
      aria-label={only ? undefined : bar.name}
    >
      <svg
        className="staff-bar"
        style={only ? undefined : { minWidth: Math.ceil(width * 0.64) }}
        role="img"
        viewBox={
          only
            ? rises
              ? '0 -54 ' + width + ' 207'
              : '0 0 ' + width + ' 153'
            : rises
              ? '0 -54 ' + width + ' 343'
              : bar.strokes && (bar.palm || bar.left)
                ? '0 -60 ' + width + ' 349'
                : bar.strokes || bar.palm || bar.left
                  ? '0 -33 ' + width + ' 322'
                  : '0 0 ' + width + ' 289'
        }
        aria-label={
          englishLabel ??
          bar.meter +
            ' · ' +
            bar.beats
              .map(([s, f, d, mark], i) => {
                const length = d === 0.5 ? 'одну шестнадцатую' : d === 1 ? 'одну восьмую' : d + ' восьмых';
                if (!s) return 'пауза на ' + length;
                const sound = only
                  ? 'звучит ' +
                    note(pitch(s, f, bar.tuning)) +
                    ', на письме ' +
                    note(pitch(s, f, bar.tuning) + 12)
                  : hide === 'tab'
                    ? 'звук'
                    : bodyHit(mark)
                      ? bodyNames[mark]
                      : mark === 'x'
                        ? 'приглушённый удар по струне ' + s
                        : harmonic(mark)
                          ? 'струна ' + s + ', ' + explainTouch(f, mark)
                          : 'струна ' + s + ' лад ' + f;
                const stroke = bar.strokes?.[i];
                return (
                  sound +
                  (mark === 'D'
                    ? ', рычаг на полтона вниз и обратно'
                    : mark === 'W'
                      ? ', вибрато'
                      : mark === 'S'
                        ? ', скольжение к следующей ноте'
                        : mark === 'H'
                          ? ', хаммер'
                          : mark === 'P'
                            ? ', пулл-офф'
                            : '') +
                  ' на ' +
                  length +
                  (accentAt(i) ? ' с акцентом' : '') +
                  (stroke ? ', ' + strokes[stroke] : '') +
                  (bar.left?.[i] && hide !== 'tab' ? ', палец на грифе ' + bar.left[i] : '') +
                  (bar.palm?.[i] ? ', приглушение ладонью' : '')
                );
              })
              .join(', ')
        }
      >
        {active >= 0 && active < times.length && (
          <rect
            x={xAt(times[active]) - 18}
            y="13"
            width={dx * bar.beats[active][2]}
            height={only ? 134 : 267}
            fill="#ffe04e"
            rx="6"
          />
        )}
        <g stroke="currentColor">
          {[50, 62, 74, 86, 98, ...rows(only ? 0 : 6).map((j) => tabTop + 16 * j)].map((y) => (
            <path key={y} d={'M0 ' + y + 'H' + (width - 3)} />
          ))}
          <path
            d={
              'M70 50V98 M' +
              (width - 3) +
              ' 50V98' +
              (only ? '' : ' M70 ' + tabTop + 'v80M' + (width - 3) + ' ' + tabTop + 'v80')
            }
            strokeWidth="2"
          />
          <path
            strokeWidth="2.6"
            fill="none"
            d="M25 94C6 86 24 65 36 80C46 95 21 109 10 92C-5 68 43 57 26 28C14 42 23 60 26 82L31 110C34 127 12 125 17 114"
          />
        </g>
        <text x="24" y="138" fontSize="13">
          8
        </text>
        {bar.meter.split('/').map((k, i) => (
          <text key={i} x={53} y={73 + i * 24} fontFamily="Georgia,serif" fontSize={29}>
            {k}
          </text>
        ))}
        {!only && (
          <>
            {['T', 'A', 'B'].map((letter, i) => (
              <text
                key={i}
                x="32"
                y={tabTop + 24 + 22 * i}
                fontSize="20"
                stroke="#fffdf7"
                strokeWidth="4"
                paintOrder="stroke"
              >
                {letter}
              </text>
            ))}
            <text x="32" y="273" fontSize="15">
              {englishLabel ? 'BEAT' : 'СЧЁТ'}
            </text>
            {hide !== 'count' &&
              ticks.map((i) => (
                <text
                  x={xAt(i)}
                  key={i}
                  y="273"
                  fontSize="18"
                  fill={bar.accents.includes(i) ? '#b33a0e' : 'currentColor'}
                >
                  {englishLabel
                    ? countAt(i, bar.meter).replace('и', '&').replace('е', 'e').replace('а', 'a')
                    : countAt(i, bar.meter)}
                </text>
              ))}
          </>
        )}
        {bar.beats.map(([s, f, d, m], i) => {
          const x = xAt(times[i]),
            y = s ? yAt(i) : 74,
            leading = !!joined(i),
            following = !!joined(i - 1);
          let a = i,
            b = i;
          while (joined(a - 1)) a--;
          while (joined(b)) b++;
          const heights = rows(b - a + 1).map((k) => (s ? yAt(a + k) : 74));
          const top = Math.min(...heights),
            bottom = Math.max(...heights);
          const up = top + bottom <= 148 ? -1 : 1,
            end = (up === 1 ? top : bottom) - up * 34;
          const tabY = tabTop + (s - 1) * 16;
          const muted = m === 'x' || bodyHit(m);
          const stroke = bar.strokes?.[i];
          return (
            <g key={i} fill="currentColor">
              {hide !== 'score' &&
                (!s ? (
                  <g data-rest={d} transform={'translate(' + x + ' 0)'}>
                    {d >= 4 ? (
                      <rect x="-9" y={d >= 8 ? 62 : 68} width="18" height="6" />
                    ) : d <= 1.5 ? (
                      <g stroke="currentColor" strokeWidth={2} fill="none">
                        <path
                          d={d < 1 ? 'M-5 60q6 7 14 -4l-10 33M-8 72q6 7 13 -4' : 'M-7 70q6 7 14 -4l-8 22'}
                        />
                        <circle cx={d < 1 ? -5 : -7} cy={d < 1 ? 60 : 70} r={2.6} fill="currentColor" />
                        {d < 1 && <circle cx={-8} cy={72} r={2.6} fill="currentColor" />}
                      </g>
                    ) : (
                      <path
                        stroke="currentColor"
                        strokeWidth={3}
                        fill="none"
                        d="M-4 54l9 12 -9 10 8 10q-15 -7 -6 8"
                      />
                    )}
                    {[0.75, 1.5, 3, 6].includes(d) && <circle cx={14} cy={80} r={2.4} />}
                  </g>
                ) : (
                  <>
                    {[
                      ...rows(5)
                        .map((j) => 110 + j * 12)
                        .filter((t) => t <= y),
                      ...rows(rises ? 8 : 4)
                        .map((j) => 38 - j * 12)
                        .filter((t) => t >= y),
                    ].map((t) => (
                      <path key={t} d={'M' + (x - 14) + ' ' + t + 'h28'} stroke="currentColor" />
                    ))}
                    {signs[i] && (
                      <g
                        transform={'translate(' + (x - 18) + ' ' + y + ')'}
                        data-accidental={signs[i]}
                        stroke="currentColor"
                        fill="none"
                        strokeWidth="1.5"
                      >
                        {signs[i] === '♯' ? (
                          <>
                            <path d="M-2.6 -10v22M2.6 -12v22" />
                            <path d="M-5 -2l10 -3M-5 5l10 -3" strokeWidth={3} />
                          </>
                        ) : (
                          <>
                            <path d="M-3 -12v17M3 -5v17" />
                            <path d="M-3 -2l6 -2M-3 4l6 -2" strokeWidth={2.5} />
                          </>
                        )}
                      </g>
                    )}
                    {muted ? (
                      <path
                        d={'M' + (x - 6) + ' ' + (y - 6) + 'l12 12m0 -12l-12 12'}
                        stroke="currentColor"
                        strokeWidth="3"
                      />
                    ) : harmonic(m) ? (
                      <path
                        d={'M' + x + ' ' + (y - 7) + 'l7 7 -7 7 -7 -7Z'}
                        fill={d >= 4 ? '#fffdf7' : 'currentColor'}
                        strokeWidth="2"
                        stroke="currentColor"
                      />
                    ) : (
                      <ellipse
                        cx={x}
                        cy={y}
                        rx="7"
                        ry="4.7"
                        transform={'rotate(-20 ' + x + ' ' + y + ')'}
                        strokeWidth="2.4"
                        stroke="currentColor"
                        fill={d >= 4 ? '#fffdf7' : 'currentColor'}
                      />
                    )}
                    {d < 8 && (
                      <path
                        d={'M' + (x + up * 7) + ' ' + y + 'V' + end}
                        stroke="currentColor"
                        strokeWidth="2"
                      />
                    )}
                    {[0.75, 1.5, 3, 6].includes(d) && (
                      <circle cx={x + 14} cy={y % 12 === 2 ? y - 6 : y} r="2.4" />
                    )}
                    {leading && <rect x={x + up * 7 - 1} y={end - 2} height={5} width={dx * d + 2} />}
                    {leading && d === 0.5 && (
                      <rect
                        data-beam="2"
                        x={x + up * 7 - 1}
                        y={end - 2 + up * 9}
                        height={5}
                        width={dx * d + 2}
                      />
                    )}
                    {d <= 1.5 && !leading && !following && (
                      <>
                        {d < 1 && (
                          <path
                            data-flag="2"
                            d={
                              'M' +
                              (x + 7 * up) +
                              ' ' +
                              (end + 9 * up) +
                              'q16 ' +
                              up * 9 +
                              ' 10 ' +
                              up * 19 +
                              'q2 ' +
                              -up * 7 +
                              ' -10 ' +
                              -up * 13 +
                              'Z'
                            }
                          />
                        )}

                        <path
                          d={
                            'M' +
                            (x + 7 * up) +
                            ' ' +
                            end +
                            'q15 ' +
                            up * 12 +
                            ' 9 ' +
                            up * 23 +
                            'q3 ' +
                            -up * 8 +
                            ' -9 ' +
                            -up * 14 +
                            'Z'
                          }
                        />
                      </>
                    )}
                  </>
                ))}
              {s > 0 && hide !== 'tab' && (
                <text
                  x={x}
                  y={tabY + 6}
                  fill={stringTone(s)}
                  fontSize={harmonic(m) ? 15 : 20}
                  stroke="#fffdf7"
                  strokeWidth="5"
                  paintOrder="stroke"
                >
                  {bodyHit(m) ? m : muted ? 'x' : tabPoint(f, m)}
                </text>
              )}
              {hide !== 'tab' && s > 0 && bar.beats[i + 1]?.[0] === s && ['S', 'H', 'P'].includes(m ?? '') && (
                <g transform={'translate(' + x + ' ' + tabY + ')'}>
                  {m === 'S' ? (
                    <path
                      d={
                        bar.beats[i + 1][1] > f
                          ? 'M15 7L' + (dx * d - 14) + ' -7'
                          : 'M15 -7L' + (dx * d - 14) + ' 7'
                      }
                      stroke="currentColor"
                      fill="none"
                      strokeWidth="2.7"
                    />
                  ) : (
                    <>
                      <path
                        d={'M10 -4q' + (dx * d * 0.5 - 10) + ' -17 ' + (dx * d - 20) + ' 0'}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                      <text
                        x={dx * d * 0.5}
                        y={-4}
                        fontSize="14"
                        fontWeight="bold"
                        stroke="#fffdf7"
                        strokeWidth="4"
                        paintOrder="stroke"
                      >
                        {m}
                      </text>
                    </>
                  )}
                </g>
              )}
              {m === 'D' && hide !== 'tab' && (
                <path
                  transform={'translate(' + x + ' 138)'}
                  d="M-12 -7l6 9h12l6 -9"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  fill="none"
                />
              )}
              {m === 'W' && hide !== 'tab' && (
                <path
                  transform={'translate(' + x + ' 139)'}
                  d="M-10 0l5 -5 5 5 5 -5 5 5"
                  stroke="currentColor"
                  strokeWidth="2"
                  fill="none"
                />
              )}
              {bar.left?.[i] != null && hide !== 'tab' && (
                <g transform={'translate(' + x + ' ' + (bar.strokes ? -43 : -15) + ')'} data-left={bar.left[i]}>
                  <circle r="11" fill="#fffdf7" stroke="currentColor" strokeWidth="1.7" />
                  <text y="5.3" fontSize="16" fontWeight={700}>
                    {bar.left[i]}
                  </text>
                </g>
              )}
              {!only && bar.palm?.[i] && (
                <text x={x} y={bar.strokes ? -39 : -11} textAnchor="middle" fontSize="15" fontWeight={700}>
                  PM
                </text>
              )}
              {!only && stroke && (
                <g transform={'translate(' + x + ' -17)'} data-pick={stroke}>
                  {stroke === 'd' || stroke === 'u' ? (
                    <path
                      d={stroke === 'd' ? 'M-8 9V-8H8V9M-8 -6H8' : 'M-8 -9L0 8L8 -9'}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ) : (
                    <text y="6" fontSize="20">
                      {stroke}
                    </text>
                  )}
                </g>
              )}
              {accentAt(i) && (
                <text className="staff-accent" x={x} y={rises ? -36 : 16} fontSize="17" fill="#b33a0e">
                  &gt;
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
