import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Description } from './notation';

type Props = { description?: Description; active?: number; children?: ReactNode; staticNotes?: boolean };
export function Steps({ description, active, children, staticNotes }: Props) {
  const [mounted, show] = useState(false);
  useEffect(() => show(true), []);
  // Exportable worksheets need the complete list even before the first effect.
  if ((!mounted && !staticNotes) || !description) return null;
  return (
    <Guide
      key={description.title + '|' + description.lines.join('|')}
      description={description}
      active={active}
      staticNotes={staticNotes}
    >
      {children}
    </Guide>
  );
}
function Guide({ description, active, children, staticNotes }: Props & { description: Description }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [at, move] = useState(0),
    [one, solo] = useState(false);
  const { title, intro, lines } = description;
  useEffect(() => {
    if (ref.current) ref.current.open = document.documentElement.dataset.dmDescribe === 'true';
  }, []);
  return (
    <details className="dm-note-steps" data-dm-description="" ref={ref}>
      <summary>{title}</summary>
      <div className="dm-step-inside">
        <p>{intro}</p>
        {!staticNotes && lines.length > 1 && (
          <div className="dm-step-controls">
            <button type="button" aria-pressed={one} onClick={() => solo(!one)}>
              По одному шагу
            </button>
            {one && (
              <>
                <button type="button" aria-disabled={!at} onClick={() => move(Math.max(0, at - 1))}>
                  ← Назад
                </button>
                <button
                  type="button"
                  aria-disabled={at === lines.length - 1}
                  onClick={() => move(Math.min(at + 1, lines.length - 1))}
                >
                  Вперёд →
                </button>
              </>
            )}
          </div>
        )}
        {one && !staticNotes ? (
          <p role="status" aria-live="polite" aria-atomic="true" className="dm-current">
            <b>
              Шаг {at + 1} из {lines.length}.{' '}
            </b>
            {lines[at]}
          </p>
        ) : (
          lines.length > 0 && (
            <ol>
              {lines.map((line, i) => (
                <li key={i} aria-current={active === i ? 'step' : undefined}>
                  {line}
                </li>
              ))}
            </ol>
          )
        )}
        {children}
      </div>
    </details>
  );
}
