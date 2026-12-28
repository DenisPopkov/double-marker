import type { Progression, ProgressionBar } from './model';
import { keyTitle, inversions } from './model';
import type { Fingering } from './fingering';
import { fingers as fingerColors } from '../../music/colour-key';
import { shapeText } from '../../music/chords';

export function TonicMark({ names }: { names: string[] }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 280 120" className="hy-emblem">
      <g fill="none" stroke="currentColor" strokeWidth="1.4" opacity=".54">
        {[20, 40, 60, 80, 100].map((y) => (
          <path key={y} d={'M0 ' + y + 'h280'} />
        ))}
      </g>
      {names.map((name, i) => (
        <g key={name} transform={'translate(' + (43 + 97 * i) + ' ' + (80 - i * 20) + ') rotate(-10)'}>
          <rect
            x="-35"
            y="-29"
            width="70"
            height="58"
            rx="29"
            fill={['var(--orange)', 'var(--paper)', 'var(--yellow)'][i]}
          />
          <text
            fill="var(--black)"
            fontSize={name.length > 1 ? 28 : 32}
            dominantBaseline="central"
            textAnchor="middle"
            fontFamily="var(--display)"
            fontWeight="700"
          >
            {name}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function ChordDiagram({ bar, grip, left }: { bar: Pick<ProgressionBar, 'form'>; grip: Fingering; left: boolean }) {
  const x = (i: number) => (left ? 205 - i * 32 : 45 + i * 32);
  const y = (fret: number) => 43 + (fret - grip.first) * 32 + 16;
  const stops = grip.fingers.flatMap((finger, i) =>
    finger ? [{ finger, index: i, fret: grip.frets[i]! }] : [],
  );
  const barres = [...new Set(stops.map((s) => s.finger))]
    .map((n) => stops.filter((s) => s.finger === n))
    .filter((row) => row.length > 1);
  return (
    <svg
      className="hy-chord"
      viewBox="0 0 250 205"
      role="img"
      aria-label={
        'Форма ' +
        bar.form +
        '. Лады от шестой струны к первой ' +
        shapeText(grip.frets) +
        '. Пальцы ' +
        shapeText(grip.fingers) +
        '.'
      }
    >
      <g fill="currentColor" fontFamily="var(--mono)" fontSize="14" textAnchor="middle">
        {grip.frets.map((f, i) => (
          <g key={i}>
            <path d={'M' + x(i) + ' 43v128'} stroke="currentColor" strokeWidth={2.1 - i * 0.24} opacity=".72" />
            <text x={x(i)} y="193">
              {6 - i}
            </text>
            {f === null ? (
              <path d={'M' + (x(i) - 5) + ' 15l10 10m0 -10l-10 10'} stroke="currentColor" strokeWidth="2.1" />
            ) : f === 0 ? (
              <circle cx={x(i)} cy="20" r="6.1" stroke="currentColor" strokeWidth="2.2" fill="none" />
            ) : null}
          </g>
        ))}
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <path
              d={'M44 ' + (43 + i * 32) + 'h162'}
              stroke="currentColor"
              strokeWidth={i === 0 && grip.first === 1 ? 5 : 1.3}
            />
            {i < 4 && (
              <text x={left ? 231 : 18} y={64 + i * 32}>
                {grip.first + i}
              </text>
            )}
          </g>
        ))}
        {barres.map((row) => (
          <line
            key={row[0].finger}
            x1={x(row[0].index)}
            x2={x(row[row.length - 1].index)}
            y1={y(row[0].fret)}
            y2={y(row[0].fret)}
            stroke={fingerColors[row[0].finger]}
            strokeLinecap="round"
            strokeWidth="18"
          />
        ))}
        {stops.map((point) => (
          <g key={point.index}>
            <circle cx={x(point.index)} cy={y(point.fret)} r="12.5" fill={fingerColors[point.finger]} />
            <text x={x(point.index)} y={y(point.fret) + 5} fill="var(--paper)" fontWeight="700">
              {point.finger}
            </text>
          </g>
        ))}
      </g>
    </svg>
  );
}

export function ChordSheet({ project }: { project: Progression }) {
  return (
    <section className="hy-paper" aria-hidden="true">
      <p>Двойная метка · Мастерская гармонии</p>
      <h2>{project.title}</h2>
      <p>
        {keyTitle(project.tonic, project.mode)} · {project.meter} · {project.bpm} четвертей в минуту ·{' '}
        {project.capo ? 'Каподастр на ладу ' + project.capo : 'Без каподастра'}
      </p>
      <p>
        Стандартный строй. Читайте лады от шестой струны к первой{' '}
        {project.capo ? 'относительно каподастра' : 'от порожка'}. Ноль означает открытую струну, знак ×
        пропущенную.
      </p>
      <table>
        <thead>
          <tr>
            <th>Такт</th>
            <th>Звук</th>
            <th>Ступень</th>
            <th>Обращение</th>
            <th>Форма</th>
            <th>Лады</th>
            <th>Пальцы</th>
          </tr>
        </thead>
        <tbody>
          {project.bars.map((bar, index) => (
            <tr key={index}>
              <td>{index + 1}</td>
              <td>{bar.name}</td>
              <td>{bar.roman}</td>
              <td>{inversions[bar.inversion]}</td>
              <td>{bar.form}</td>
              <td>{shapeText(bar.frets)}</td>
              <td>{shapeText(bar.fingers)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>Пальцы от указательного (1) до мизинца (4). Повтор цифры на одном ладу обозначает баррэ.</p>
    </section>
  );
}
