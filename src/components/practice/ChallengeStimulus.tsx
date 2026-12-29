import { STRINGS, type Position } from '../../music/guitar';
import { positionText } from '../../music/theory';
import { shapeText } from '../../music/chords';
import type { Prompt } from '../../music/challenge';
import { values } from '../../music/rhythm';
import { SymbolKey } from '../tools/Score';
import { Listen } from '../tools/Practice';
import Diagram from './Diagram';

function NotePlate({ point }: { point: Position }) {
  const first = Math.min(18, Math.max(1, point.fret - 2));
  const frets = [0, ...Array.from({ length: 5 }, (_, i) => first + i)];
  const x = (n: number) => 52 + 43 * n;
  const y = (n: number) => 44 + 28 * (n - 1);
  return (
    <svg data-dm-reflect="" className="cg-plate" viewBox="0 0 296 205" role="img" aria-label={positionText(point)}>
      <g stroke="currentColor">
        {frets.map((n, i) => (
          <path key={n} d={'M' + (x(i) + 21.5) + ' 31v166'} strokeWidth={i ? 1 : 3} />
        ))}
        {STRINGS.map((s) => (
          <path key={s} d={'M31 ' + y(s) + 'h258'} strokeWidth={0.65 + s * 0.23} />
        ))}
      </g>
      <g fill="currentColor" textAnchor="middle" fontFamily="var(--mono)" fontWeight={500} fontSize="13">
        {frets.map((f, i) => (
          <text key={f} x={x(i)} y={20}>
            {f}
          </text>
        ))}
        {STRINGS.map((s) => (
          <text x={15} y={y(s) + 4} key={s}>
            {s}
          </text>
        ))}
      </g>
      <circle
        cx={x(frets.indexOf(point.fret))}
        cy={y(point.string)}
        r={11}
        fill="var(--orange)"
        stroke="currentColor"
        strokeWidth={2}
      />
    </svg>
  );
}
export default function ChallengeStimulus({ prompt }: { prompt: Prompt }) {
  const { shape, point, pair, symbol, pitches, locate } = prompt;
  return (
    <div className="cg-stimulus">
      {point &&
        (locate ? (
          <div className="cg-find">
            <strong>{locate}</strong>
            <span className="label">{point.string}-я струна</span>
          </div>
        ) : (
          <NotePlate point={point} />
        ))}
      {shape && (
        <div className="cg-grip">
          <Diagram shape={shape} />
          <small>{shapeText(shape)}</small>
        </div>
      )}
      {pair && (
        <div className="cg-pair">
          <strong>{pair[0]}</strong>
          <span>→</span>
          <strong>{pair[1]}</strong>
        </div>
      )}
      {symbol && (
        <div className="cg-sign">
          <SymbolKey id={symbol} staffLines />
          <b>{values[symbol].title}</b>
        </div>
      )}
      {pitches && (
        <Listen
          pitches={pitches}
          label={locate ? 'Слушать ноту' : shape ? 'Слушать аккорд' : 'Слушать вместе'}
        />
      )}
    </div>
  );
}
