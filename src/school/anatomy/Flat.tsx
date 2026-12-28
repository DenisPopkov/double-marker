import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  body,
  head,
  guard,
  dotFrets,
  fretCount,
  fretY,
  strings,
  cableX,
  pickupCenters,
  pots,
  catalog,
  type Outline,
  type Part,
  type Perspective,
} from './instrument';
const path = (f: Outline) =>
  f.map((p, i) => (i ? (p.length === 2 ? 'L' : 'C') : 'M') + p.join(' ')).join(' ') + ' Z';
const list: Part[] = [
  'buttons',
  'body',
  'plate',
  'neck',
  'rod',
  'board',
  'wires',
  'guard',
  'frets',
  'nut',
  'tuners',
  'bridge',
  'saddles',
  'single',
  'humbucker',
  'jack',
  'selector',
  'volume',
  'tone',
  'strings',
];
const fills: Record<Part, string> = {
  body: '#d75233',
  plate: '#ccd4da',
  buttons: '#a7b6c7',
  neck: '#e6af72',
  rod: '#ebbd70',
  board: '#522b1e',
  frets: '#dad4c6',
  wires: '#f6915b',
  guard: '#f4eacb',
  nut: '#fffada',
  tuners: '#dae4f3',
  bridge: '#bbbfc6',
  saddles: '#f1f4e7',
  single: '#fffce0',
  humbucker: '#333333',
  jack: '#b4bccc',
  selector: '#202225',
  volume: '#fff7d6',
  tone: '#fff7d6',
  strings: '#ddd5ce',
};
const svgPart = (p: Part): ReactNode => {
  switch (p) {
    case 'body':
      return <path d={path(body)} />;
    case 'neck':
      return (
        <>
          <path d={path(head)} />
          <path d="M-.285 1.65 L-.2 6.52 H.2 L.285 1.65Z" />
        </>
      );
    case 'board':
      return (
        <>
          <path d="M-.28 1.685 L-.211 6.48 H.211 L.28 1.685Z" />
          {dotFrets.flatMap((f) =>
            (f === 12 ? [-0.1, 0.1] : [0]).map((x) => (
              <circle key={x + f} cx={x} cy={(fretY(f - 1) + fretY(f)) / 2} r=".039" fill="#faf2da" />
            )),
          )}
        </>
      );
    case 'guard':
      return <path d={path(guard)} />;
    case 'rod':
      return <rect x="-.044" width=".088" y="1.835" height="4.69" />;
    case 'frets':
      return Array.from({ length: fretCount }, (_, i) => (
        <path key={i} d={'M-.235 ' + fretY(i + 1) + ' h.47'} stroke="currentColor" strokeWidth=".018" />
      ));
    case 'plate':
      return <rect x="-.26" y="1.7" width=".52" height=".62" rx=".03" />;
    case 'buttons':
      return [
        [-0.994, 3.35],
        [0, -1.34],
      ].map(([x, y]) => <circle key={y} cx={x} cy={y} r=".089" />);
    case 'strings':
      return strings.map((s) => (
        <path
          key={s.number}
          d={'M' + s.bridge + ' -0.16 L' + s.nut + ' 6.48 L' + s.keyX + ' ' + s.keyY}
          stroke="currentColor"
          strokeWidth={0.008 + s.gauge * 0.00015}
          fill="none"
        />
      ));
    case 'saddles':
      return strings.map((s) => (
        <rect key={s.number} x={s.bridge - 0.044} y={-s.comp - 0.1} width=".088" height=".19" />
      ));
    case 'bridge':
      return <rect x="-.38" y="-.29" height=".38" width=".76" rx=".04" />;
    case 'nut':
      return <rect x="-.211" y="6.48" width=".422" height=".064" />;
    case 'tuners':
      return strings.map(({ number, keyX: x, keyY: y }) => (
        <g key={number}>
          <path stroke="currentColor" strokeWidth=".06" d={'M' + x + ' ' + y + ' H' + 0.5 * Math.sign(x)} />
          <circle cx={Math.sign(x) * 0.51} cy={y} r=".087" />
          <circle cx={x} cy={y} r=".061" />
        </g>
      ));
    case 'humbucker':
    case 'single':
      return (p === 'single' ? pickupCenters.slice(1) : [0.326, 0.514]).map((y) => (
        <g key={y}>
          <rect x="-.354" y={y - 0.094} width=".708" height=".188" rx=".052" />
          {strings.map((s, i) => (
            <circle key={s.number} cx={cableX(i, y)} cy={y} r=".026" fill="#afb2b3" />
          ))}
        </g>
      ));
    case 'tone':
    case 'volume': {
      const [cx, cy] = pots[p === 'volume' ? 0 : 1];
      return (
        <>
          <circle cx={cx} cy={cy} r=".132" />
          <circle cx={cx} cy={cy} r=".077" />
        </>
      );
    }
    case 'selector':
      return <path d="M.64 .62 L.93 1.06" stroke="currentColor" strokeWidth=".08" />;
    case 'wires':
      return (
        <path
          d="M0 .4 L.8 .776 L0 .96 M0 1.44 L.84 .78 L.74 .33 L.93 -.08 L.6 -.66"
          fill="none"
          stroke="currentColor"
          strokeWidth=".048"
        />
      );
    case 'jack':
      return (
        <>
          <ellipse cx=".62" cy="-.715" rx=".265" ry=".14" transform="rotate(31 .62 -.715)" />
          <circle cx=".62" cy="-.715" r=".076" fill="#161723" />
        </>
      );
  }
};
export function Flat({
  model,
  choose,
  challenge,
}: {
  model: Perspective;
  choose: (p: Part) => void;
  challenge: boolean;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [box, set] = useState('-2 -8.8 4 10.4');
  const [wide, size] = useState(false);
  const { part, hidden, view, left, distance } = model;
  const visible = view === 'alone' ? [part] : list.filter((k) => !hidden.includes(k));
  useEffect(() => {
    const node = svg.current!;
    const resize = new ResizeObserver(() => size(node.clientWidth > node.clientHeight));
    resize.observe(node);
    return () => resize.disconnect();
  }, []);
  useEffect(() => {
    const node = svg.current!;
    const target = node.querySelector<SVGGElement>(
      view === 'near' ? 'g[data-piece="' + part + '"]' : 'g[data-assembly]',
    )!;
    const bounds = target.getBBox();
    const matrix = node.getScreenCTM()!.inverse().multiply(target.getScreenCTM()!);
    const c = new DOMPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2).matrixTransform(matrix);
    const width = Math.abs(bounds.width * matrix.a) + Math.abs(bounds.height * matrix.c);
    const height = Math.abs(bounds.width * matrix.b) + Math.abs(bounds.height * matrix.d);
    const w = Math.max(0.57, width) * 1.14,
      h = Math.max(0.49, height) * 1.14;
    set([c.x - w / 2, c.y - h / 2, w, h].join(' '));
  }, [part, hidden, left, view, distance, wide]);
  return (
    <svg ref={svg} className="ax-drawing" viewBox={box} aria-hidden="true">
      <g data-assembly="" transform={'scale(' + (left ? -1 : 1) + ' -1) rotate(' + (wide ? -68 : 5) + ')'}>
        {visible.map((p) => {
          const [x, y, z] = catalog[p].offset;
          const t = view === 'alone' ? 0 : distance / 100;
          const active = part === p && !challenge;
          const color = active ? '#ffe027' : fills[p];
          return (
            <g
              key={p}
              data-piece={p}
              transform={'translate(' + (x - z * 0.58) * t + ' ' + y * t + ')'}
              fill={color}
              color={color}
              stroke={active ? '#fff293' : '#202229'}
              strokeWidth=".011"
              onClick={() => choose(p)}
            >
              {svgPart(p)}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
