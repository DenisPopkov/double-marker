import { useEffect, useState } from 'react';
import { MAX_FRET } from '../../music/guitar';
import { shapeText, type Shape } from '../../music/chords';
import './diagram.css';

type Props = {
  shape: Shape;
  fingers?: string;
  selected?: number;
  choose?: (string: number) => void;
  tiny?: boolean;
};
const x = (i: number) => 46 + 46 * i;
const y = (n: number) => 54 + 43 * n;
export default function Diagram({ shape, fingers, selected, choose, tiny }: Props) {
  const [ready, enable] = useState(false);
  useEffect(() => {
    if (choose) enable(true);
  }, [!!choose]);
  const pressed = shape.filter((v): v is number => !!v);
  const first = pressed.length && Math.max(...pressed) > 4 ? Math.min(...pressed, MAX_FRET - 3) : 1;
  const bars = fingers
    ? ['1', '2', '3', '4'].flatMap((n) => {
        const a = fingers.indexOf(n),
          b = fingers.lastIndexOf(n);
        if (a === b) return [];
        return [{ a, b, at: y(shape[a]! - first + 0.5) }];
      })
    : [];
  return (
    <div
      className="dm-diagram"
      data-small={tiny || undefined}
      role={choose ? 'group' : 'img'}
      aria-label={
        choose ? 'Аппликатура. Выберите струну' : 'Лады от шестой до первой струны ' + shapeText(shape)
      }
    >
      <svg viewBox="0 0 320 248" aria-hidden="true">
        {selected && (
          <rect
            x={x(6 - selected) - 20}
            y="0"
            height={241}
            width={40}
            rx={2}
            fill="var(--accent)"
            opacity=".72"
          />
        )}
        <g fill="currentColor" textAnchor="middle" fontFamily="var(--mono)" fontWeight={500} fontSize={13}>
          {shape.map((_, i) => (
            <text x={x(i)} y={16} key={i}>
              {6 - i}
            </text>
          ))}
          {[0, 1, 2, 3].map((i) => (
            <text x={16} y={y(i + 0.5) + 5} key={i}>
              {first + i}
            </text>
          ))}
        </g>
        <g stroke="currentColor" strokeLinecap="square">
          {[0, 1, 2, 3, 4].map((i) => (
            <line x1={x(0)} y1={y(i)} x2={x(5)} y2={y(i)} key={i} strokeWidth={!i && first === 1 ? 5 : 1.5} />
          ))}
          {shape.map((_, i) => (
            <line x1={x(i)} x2={x(i)} y1={y(0)} y2={y(4)} key={i} strokeWidth={2.7 - i * 0.35} />
          ))}
        </g>
        {bars.map(({ a, b, at }) => (
          <line
            key={a}
            x1={x(a)}
            x2={x(b)}
            y1={at}
            y2={at}
            stroke="var(--ink)"
            strokeWidth={28}
            strokeLinecap="round"
          />
        ))}
        {shape.map((f, i) => {
          if (f === null)
            return (
              <path
                key={i}
                d={'M' + (x(i) - 6) + ' 29l12 12m-12 0l12-12'}
                stroke="currentColor"
                strokeWidth={2.5}
              />
            );
          if (f === 0)
            return (
              <circle
                key={i}
                cx={x(i)}
                cy={35}
                r={7.5}
                fill={selected === 6 - i ? 'var(--ink)' : 'none'}
                stroke="currentColor"
                strokeWidth={2}
              />
            );
          const at = y(f - first + 0.5);
          return (
            <g key={i}>
              <circle cx={x(i)} cy={at} r={14} fill={selected === 6 - i ? 'var(--blue)' : 'var(--ink)'} />
              {fingers && (
                <text x={x(i)} y={at + 5.5} fontWeight={650} fill="white" fontSize={16} textAnchor="middle">
                  {fingers[i]}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {choose && (
        <div className="dm-hits">
          {shape.map((f, i) => (
            <button
              key={i}
              disabled={!ready}
              type="button"
              onClick={() => choose(6 - i)}
              aria-pressed={selected === 6 - i}
              aria-label={
                6 -
                i +
                '-я струна, ' +
                (f === null
                  ? 'пропустить'
                  : f === 0
                    ? 'открытая'
                    : 'лад ' + f + (fingers ? ', палец ' + fingers[i] : ''))
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
