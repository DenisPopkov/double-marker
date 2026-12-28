import { useId } from 'react';
import { height, round, type Estimate } from './model';

export const views = { play: 'Колебание', height: 'Высота', bow: 'Прогиб' };
export type View = keyof typeof views;
export function profileText(r: Estimate, view: View) {
  const { config, foot, closest, blocking } = r;
  if (view === 'bow')
    return (
      'Прижаты лады 1 и 17. На 8-м ладу ' +
      (config.relief < 0 ? 'обратный прогиб ' : 'прогиб ') +
      round(Math.abs(config.relief), 2) +
      ' мм относительно прямой между опорами.'
    );
  if (view === 'height')
    return (
      'Открытая струна. От вершины 12-го лада до нижней стороны струны ' + round(config.action, 2) + ' мм.'
    );
  const prefix = (foot.f ? 'Прижат лад ' + foot.f : 'Открытая струна') + '. ';
  if (blocking)
    return (
      prefix + 'Без колебаний струна уже касается лада ' + blocking.f + '. Чистый тон модели здесь недостижим.'
    );
  return (
    prefix +
    'У лада ' +
    closest.f +
    ' зазор ' +
    round(closest.gap, 3) +
    ' мм. Размах в сторону ладов ' +
    round(closest.amplitude, 3) +
    ' мм. ' +
    (closest.spare < 0 ? 'Возможен дребезг.' : 'Колебание помещается в зазор.')
  );
}
export function Profile({ r, view, left }: { r: Estimate; view: View; left: boolean }) {
  const id = useId().replace(/:/g, '');
  const { config, open, foot } = r;
  const fixed = (mm: number) => {
    const [a, b] = [r.points[0], r.points[16]];
    return a.depth + ((mm - a.x) * (b.depth - a.depth)) / (b.x - a.x);
  };
  const level = (x: number) => height(config, x / config.scale) - (view === 'bow' ? fixed(x) : 0);
  const points = view === 'bow' ? r.points.map((p) => ({ ...p, depth: level(p.x) })) : r.points;
  const X = (mm: number) => (left ? 680 - (640 * mm) / open : 40 + (640 * mm) / open);
  const depth = Math.max(3.3, ...points.map((p) => p.depth));
  const scale = view === 'bow' ? 115 : 108 / depth;
  const Y = (mm: number) => (view === 'bow' ? 92 : 66) + scale * mm;
  const top = (x: number) => Y(level(x));
  const head = X(0),
    tail = X(open);
  const path = Array.from({ length: 94 }, (_, i) => {
    const x = (i / 93) * points[21].x;
    return X(x) + ',' + (top(x) + 12);
  }).join(' ');
  const end = X(points[21].x);
  const pin = points[view === 'bow' ? 7 : 11];
  const axis =
    view === 'bow'
      ? [points[0], points[16]]
      : view === 'play'
        ? [foot, { x: open, depth: 0 }]
        : [
            { x: 0, depth: 0 },
            { x: open, depth: 0 },
          ];
  const [a, b] = axis;
  const baseline = (mm: number) => a.depth + ((b.depth - a.depth) * (mm - a.x)) / (b.x - a.x);
  const wave = (sign: number) =>
    Array.from({ length: 91 }, (_, i) => {
      const u = i / 90,
        x = a.x + u * (b.x - a.x);
      return X(x) + ',' + Y(baseline(x) + sign * r.displacement * Math.sin(u * Math.PI));
    }).join(' ');
  const from = Y(baseline(pin.x)),
    to = Y(pin.depth);
  const focus = view === 'bow' ? 8 : view === 'height' ? 12 : r.blocking?.f || r.closest.f;
  const primary = view === 'play' ? foot.f : 0;
  const tint = '#ffdd31',
    hot = '#ff7545';
  const text = profileText(r, view);
  return (
    <svg
      className="bn-profile"
      role="img"
      viewBox="0 0 720 245"
      aria-label={text}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={id + 'wood'} x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox">
          <stop offset="0%" stopColor="#a66237" />
          <stop offset="30%" stopColor="#774328" />
          <stop offset="95%" stopColor="#45261f" />
        </linearGradient>
        <linearGradient id={id + 'metal'}>
          <stop stopColor="#727375" />
          <stop offset="39%" stopColor="#f7ece0" />
          <stop offset="61%" stopColor="#a8a9ac" />
          <stop offset="95%" stopColor="#777779" />
        </linearGradient>
      </defs>
      <g aria-hidden="true">
        <path d={'M' + path + ' L' + end + ',196 L' + head + ',196Z'} fill={'url(#' + id + 'wood)'} />
        {[0, 5, 9].map((i) => (
          <polyline
            key={i}
            points={path}
            transform={'translate(0 ' + i + ')'}
            stroke={i ? '#663925' : '#d6905d'}
            strokeWidth={i ? 1 : 2}
            fill="none"
          />
        ))}
        <rect
          x={Math.min(head - 1, head + (left ? 15 : -15))}
          y={63}
          width="16"
          height={133}
          rx="4"
          fill="#dfd1b6"
        />
        <rect
          x={Math.min(tail, tail + (left ? -15 : 15))}
          y="76"
          width="15"
          height="117"
          rx="4"
          fill={'url(#' + id + 'metal)'}
        />
        <path d={'M' + (tail - 13) + ' 86L' + tail + ' 65L' + (tail + 13) + ' 86Z'} fill="#c1c3c4" />
        <rect x={tail - 22} y="185" width="44" height="11" rx="3" fill="#b1b2af" />
        {view === 'play' && <line x1="23" x2="697" y1="66" y2="66" stroke="#ffffff71" strokeDasharray="6 6" />}
        {points.map(({ x, depth, f }) => (
          <g key={f}>
            <rect
              x={X(x) - 4}
              y={Y(depth)}
              width="8"
              height="15"
              rx="4"
              fill={primary === f ? tint : focus === f ? hot : 'url(#' + id + 'metal)'}
            />
            {[1, 3, 5, 8, 12, 17, 22].includes(f) && (
              <text x={X(x)} y="226" fontSize="19" fill="#fff6e0" textAnchor="middle">
                {f}
              </text>
            )}
          </g>
        ))}
        {view === 'play' && (
          <>
            {primary !== 0 && (
              <path
                d={'M' + head + ' 66L' + X(foot.x) + ' ' + Y(foot.depth)}
                stroke="#ccc4ac"
                strokeWidth="2.5"
              />
            )}
            <polyline
              points={wave(-1)}
              fill="none"
              stroke="#ffe166"
              strokeOpacity=".55"
              strokeDasharray="5 4"
              strokeWidth="2"
            />
            <polyline
              points={wave(1)}
              fill="none"
              stroke={r.buzz ? hot : '#ffe166'}
              strokeWidth="2"
              strokeDasharray="5 4"
            />
            {r.clearance
              .filter((p) => p.spare < 0)
              .map((p) => (
                <circle key={p.f} cx={X(p.x)} cy={Y(p.depth)} r="6" fill={hot} />
              ))}
          </>
        )}
        <line x1={X(a.x)} y1={Y(a.depth)} x2={X(b.x)} y2={Y(b.depth)} stroke={tint} strokeWidth="3.4" />
        {[a, b].map((p) => (
          <circle key={p.x} cx={X(p.x)} cy={Y(p.depth)} r="5" fill={tint} />
        ))}
        {view === 'play' ? (
          <>
            <text x={head} y="28" fontSize="18" fill="#e4e1da" textAnchor={left ? 'end' : 'start'}>
              Порожек
            </text>
            <text x={tail} y="28" fontSize="18" fill="#e4e1da" textAnchor={left ? 'start' : 'end'}>
              Седло
            </text>
            <text x="360" y="28" textAnchor="middle" fontWeight="600" fontSize="21" fill={tint}>
              {round(r.length, 2)} мм · {r.note}
            </text>
            {primary > 0 && (
              <path d={'M' + (X(foot.x) - 7) + ' ' + (Y(foot.depth) - 20) + 'h14l-7 11Z'} fill={tint} />
            )}
          </>
        ) : (
          <>
            <g stroke={hot} strokeWidth="3">
              <line x1={X(pin.x)} y1={from} x2={X(pin.x)} y2={to} />
              {[from, to].map((y, i) => (
                <line key={i} x1={X(pin.x) - 11} x2={X(pin.x) + 11} y1={y} y2={y} />
              ))}
              <line
                x1={X(pin.x)}
                y1="38"
                x2={X(pin.x)}
                y2={Math.min(to, from) - 4}
                strokeDasharray="4 5"
                strokeWidth="1.5"
              />
            </g>
            <text x={X(pin.x)} y="27" fontSize="22" textAnchor="middle" fontWeight="600" fill={hot}>
              {focus}-й лад · {round(view === 'bow' ? config.relief : config.action, 2)} мм
            </text>
          </>
        )}
      </g>
    </svg>
  );
}
