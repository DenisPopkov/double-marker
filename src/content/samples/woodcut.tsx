import { blue, ink, paper, orange } from './print';

// Decorative woodcut in the margin. The book's fret diagrams live in print.tsx.
const silhouette =
  'M -47 139 L -47 65 Q -47 44 -63 29 L -74 18 L -74 -70 Q -74 -90 -60 -95 L -13 -118 Q 0 -124 13 -118 L 60 -95 Q 74 -90 74 -70 L 74 18 L 63 29 Q 47 44 47 65 L 47 139 Z';
const pegs = [-69, -30, 9];

export function Peghead() {
  const rays = Array.from({ length: 24 }, (_, i) => (
    <path key={i} d="M-4 -85L0 -119L4 -85" transform={`rotate(${i * 15})`} fill={orange} />
  ));
  return (
    <g transform="translate(463 206) rotate(19) scale(.94)" aria-hidden="true">
      <g transform="translate(0 -4) scale(.85)">
        <circle r={90} fill={orange} />
        {rays}
      </g>
      <g transform="scale(.86)">
        <path d={silhouette} transform="translate(5 4)" fill={ink} />
        <path d={silhouette} fill={blue} stroke={paper} strokeWidth="6" />
        <path d={silhouette} fill="none" stroke={ink} strokeWidth="2" />
        <g stroke={paper} strokeWidth={1.5} fill="none">
          <path d="M-66 -70Q-66 -84 -53 -90L-10 -110Q0 -114 10 -110L53 -90Q66 -84 66 -70L66 13L52 24Q39 34 37 53H-37Q-39 34 -52 24L-66 13Z" />
          <path d="M-35 -75L-7 -91Q0 -95 7 -91L35 -75" />
        </g>
        <path fill={paper} d="M0 -84L4 -65L20 -60L4 -55L0 -36L-4 -55L-20 -60L-4 -65Z" />
        <circle r={4} cy={-20} fill={paper} />
        <circle r={4} cy={-6} fill={paper} />
        <rect x="-47" y="62" width={94} height={78} fill={ink} />
        <rect x="-47" y="57" width={94} height={8} fill={paper} stroke={ink} strokeWidth="2" />
        <rect x="-47" y="122" width={94} height={3} fill={paper} />
        {[-1, 1].map((side) => (
          <g key={side} transform={`scale(${side} 1)`}>
            {pegs.map((y, i) => (
              <g key={i} transform={`translate(0 ${y})`}>
                <path
                  d="M74 -4 H87 V4 H74Z M85 -12 Q93 -19 103 -11 V11 Q93 19 85 12 Z"
                  stroke={ink}
                  strokeWidth="2.5"
                  fill={paper}
                />
                <path d="M94 -11V12 M98 -10V11" stroke={blue} strokeWidth="1.5" />
                <circle cx={49} r={11} fill={ink} stroke={paper} strokeWidth="2" />
                <circle cx={49} r={6.5} fill={paper} />
                <circle cx={49} r={3} fill={ink} />
                <path
                  d={`M46 1 L${8 + i * 16} ${57 - y} V${139 - y}`}
                  stroke={paper}
                  strokeWidth={side < 0 ? 2.2 : 1.3}
                  fill="none"
                />
              </g>
            ))}
          </g>
        ))}
      </g>
    </g>
  );
}

export function PitchedWave({ x, y, cycles, color }: { x: number; y: number; cycles: number; color: string }) {
  // Explanatory waveforms use the same width and time window.
  const points = Array.from({ length: 180 }, (_, i) =>
    [x + (i / 179) * 300, y - 21 * Math.sin((i / 179) * 2 * cycles * Math.PI)].join(','),
  );
  return (
    <g aria-hidden="true">
      <path stroke="#8D887E" strokeDasharray="4 4" d={`M ${x} ${y}h300`} />
      <polyline fill="none" stroke={color} strokeWidth="3.6" points={points.join(' ')} />
    </g>
  );
}
