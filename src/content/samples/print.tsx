import type { ReactNode } from 'react';
import { brand } from '../../config/brand';
import { noteAt, formatNote, fretBoundary, inlaysAt, STRINGS, type Position } from '../../music/guitar';
import { samples, pad, type BookCode } from './editions';

// All measurements are in a 600 × 750 print grid. These components are shared
// between the online reader and the PDF export, which also embeds local fonts.
export const ink = '#171A1D',
  paper = '#F9F5E9',
  orange = '#FF632E',
  blue = '#2046A8';
export const body = 'var(--body)',
  display = 'var(--display)',
  mono = 'var(--mono)';
type Anchor = 'start' | 'middle' | 'end';
interface TextProps {
  x?: number;
  y: number;
  children: ReactNode;
  fill?: string;
  font?: string;
  size?: number;
  weight?: number;
  anchor?: Anchor;
  spacing?: number;
}

export function T({
  x = 42,
  y,
  size = 22,
  fill = ink,
  weight = 500,
  font = body,
  anchor = 'start',
  spacing = 0,
  children,
}: TextProps) {
  return (
    <text
      x={x}
      y={y}
      fill={fill}
      fontSize={size}
      fontWeight={weight}
      fontFamily={font}
      textAnchor={anchor}
      letterSpacing={spacing}
    >
      {children}
    </text>
  );
}
export function Caption(props: TextProps) {
  return <T font={mono} size={16} spacing={0.3} {...props} />;
}
export function Head({
  lines,
  y = 145,
  x = 42,
  size = 68,
  accent = blue,
}: {
  lines: string[];
  y?: number;
  x?: number;
  size?: number;
  accent?: string;
}) {
  return (
    <g>
      {lines.map((line, i) => (
        <T
          key={line}
          x={x}
          y={y + i * size * 1.04}
          size={size}
          weight={700}
          font={display}
          spacing={-1.8}
          fill={i === 0 ? ink : accent}
        >
          {line}
        </T>
      ))}
    </g>
  );
}
export function Copy({
  lines,
  y,
  gap = 29,
  ...props
}: Omit<TextProps, 'children'> & { lines: string[]; gap?: number }) {
  return (
    <g>
      {lines.map((line, i) => (
        <T key={i} y={y + gap * i} {...props}>
          {line}
        </T>
      ))}
    </g>
  );
}
export function Rule({
  y,
  x = 42,
  width = 516,
  fill = ink,
  weight = 1.5,
}: {
  y: number;
  x?: number;
  width?: number;
  fill?: string;
  weight?: number;
}) {
  return <path d={`M${x} ${y}h${width}`} stroke={fill} strokeWidth={weight} />;
}

export function Sheet({ children, book, page }: { children: ReactNode; book: BookCode; page: number }) {
  const color = book === 'P01' ? blue : '#BE3405';
  const info = samples[book][page];
  return (
    <svg
      viewBox="0 0 600 750"
      width="600"
      height="750"
      xmlns="http://www.w3.org/2000/svg"
      role="group"
      aria-label={`Страница ${page + 1}. ${info.title}`}
      className="dm-paper"
    >
      <rect width="600" height="750" fill={paper} />
      <g fill={color}>
        <circle cx="48" cy="32" r="4.8" />
        <circle cx="48" cy="44" r="4.8" />
      </g>
      <Caption x={65} y={44}>
        {brand.name.toUpperCase()}
      </Caption>
      <Caption x={558} y={44} anchor="end">
        {book === 'P01' ? 'КАРТА ГРИФА' : 'ИНТЕРВАЛЫ'}
      </Caption>
      <Rule y={60} weight={2} />
      {children}
      <Rule y={687} weight={2} />
      <Caption y={719} fill={ink}>
        {book} / {book === 'P01' ? 'КАРТА НОТ' : 'ФРАГМЕНТ ИЗДАНИЯ'}
      </Caption>
      <T x={558} y={726} size={30} anchor="end" weight={700} font={display} fill={color}>
        {pad(page + 1)}
      </T>
    </svg>
  );
}

export function Pick({
  x,
  y,
  label,
  color = orange,
  angle = 12,
}: {
  x: number;
  y: number;
  label: string;
  color?: string;
  angle?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`} aria-hidden="true">
      <path d="M-45 -21C-45 -47 45 -47 45 -21C45 2 15 52 0 52C-15 52 -45 2 -45 -21Z" fill={color} />
      <path
        d="M-38 -20C-38 -39 38 -39 38 -20C38 1 10 44 0 44C-10 44 -38 1 -38 -20Z"
        stroke={ink}
        fill="none"
        strokeWidth={1.4}
      />
      <T x={0} y={9} size={32} anchor="middle" font={display} weight={700}>
        {label}
      </T>
    </g>
  );
}

// Use guitar.ts both for the printed value and for fret and dot positions.
export const noteLabel = (p: Position) => formatNote(p.midi).replace('♯', '#');
export const tuning = [...STRINGS].reverse().map((s) => noteAt(s, 0));

export function Marker({
  x,
  y,
  label,
  color = blue,
  radius = 18,
}: {
  x: number;
  y: number;
  label: string;
  color?: string;
  radius?: number;
}) {
  const size = label.length > 2 ? radius * 0.93 : radius * 1.1;
  return (
    <g aria-hidden="true">
      <circle cx={x} cy={y} r={radius} fill={color} stroke={color === orange ? ink : paper} strokeWidth={1.8} />
      <T
        x={x}
        y={y + size * 0.35}
        size={size}
        fill={color === orange ? ink : paper}
        weight={750}
        anchor="middle"
        spacing={-0.6}
      >
        {label}
      </T>
    </g>
  );
}

export function MapFigure({
  marks,
  end = 12,
  y,
  step = 37,
  tint,
}: {
  marks: readonly Position[];
  end?: number;
  y: number;
  step?: number;
  tint?: (p: Position) => string;
}) {
  const left = 112,
    right = 554;
  // Decimal rounding keeps server V8 and Safari aligned on the last bit of 2**x.
  const boundary = (f: number) =>
    Number((left + ((right - left) * fretBoundary(f)) / fretBoundary(end)).toFixed(5));
  const center = (f: number) => (f === 0 ? 86 : (boundary(f) + boundary(f - 1)) / 2);
  const height = (STRINGS.length - 1) * step;
  const desc = marks.map((m) => `Струна ${m.string}, лад ${m.fret} — ${formatNote(m.midi, 'ru')}`).join('. ');
  return (
    <g
      transform={`translate(0 ${y})`}
      role="img"
      aria-label={desc || `Пустая схема грифа для отметок с 0 по ${end} лад`}
    >
      {Array.from({ length: end + 1 }, (_, f) => {
        const dots = inlaysAt(f);
        return (
          <g key={f}>
            <Caption x={center(f)} y={-26} anchor="middle" size={17} fill={f === 0 ? blue : ink}>
              {f}
            </Caption>
            <path d={`M${boundary(f)} -7v${height + 14}`} stroke={ink} strokeWidth={f === 0 ? 6 : 1.35} />
            {dots === 1 && <circle cx={center(f)} cy={height / 2} r={5} fill="#B2B0A7" />}
            {dots === 2 &&
              [1.5, 3.5].map((row) => <circle key={row} cx={center(f)} cy={row * step} r={5} fill="#B2B0A7" />)}
          </g>
        );
      })}
      {STRINGS.map((s, i) => (
        <g key={s}>
          <Caption x={50} y={i * step + 6} size={17} anchor="middle">
            {s}
          </Caption>
          <Rule x={67} y={i * step} width={right - 67} weight={1.2 + i * 0.45} />
        </g>
      ))}
      {marks.map((p) => (
        <Marker
          key={`${p.string}-${p.fret}`}
          x={center(p.fret)}
          y={(p.string - 1) * step}
          label={noteLabel(p)}
          radius={end > 9 ? 15.3 : Math.min(step / 2 - 1.5, 20)}
          color={tint?.(p) ?? blue}
        />
      ))}
    </g>
  );
}
