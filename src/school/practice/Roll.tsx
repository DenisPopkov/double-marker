import { Steps } from '../access/Steps';
import { spokenNote, durationName } from '../access/notation';
import { bodyNames, bodyRow } from '../../music/body';
import { tabPoint, explainTouch } from '../../music/partials';
import { useEffect, useRef, useMemo, type CSSProperties } from 'react';
import { note } from '../../academy/model';
import type { Hit, Score, Slot } from './model';

const techniques = {
  bend: 'бенд',
  release: 'возврат',
  hammer: 'хаммер',
  pull: 'пулл-офф',
  slide: 'слайд',
  glide: 'скольжение',
  vibrato: 'вибрато',
};
function cue(h: Hit) {
  if (h.drum) return bodyNames[h.drum];
  if (h.noise) return 'Глухой удар';
  const m = h.motion;
  const action =
    m?.kind === 'release' && m.to < h.note
      ? ' · рычаг вниз до ' + note(m.to) + ' и обратно'
      : m
        ? ' · ' + techniques[m.kind] + (m.kind === 'vibrato' ? '' : ' к ' + note(m.to))
        : '';
  return (
    (h.string
      ? h.string +
        ' стр., ' +
        (h.harmonic ? explainTouch(h.fret ?? 0, h.harmonic) : h.fret === 0 ? 'открытая' : h.fret + ' лад') +
        ' · '
      : '') +
    note(h.note) +
    action
  );
}
function hint(s: Slot) {
  const label = s.attack.map(cue).join(' / ') || 'Без новой атаки';
  return (s.cue ? s.cue + ' · ' : '') + label;
}
export function Roll({
  score,
  first,
  last,
  active,
  playing,
  select,
  zoom,
}: {
  score: Score;
  first: number;
  last: number;
  active: number;
  playing: boolean;
  select: (i: number) => void;
  zoom: number;
}) {
  const view = useRef<HTMLDivElement>(null);
  const words = useMemo(
    () => ({
      title: 'Партия по шагам',
      intro:
        score.title +
        '. ' +
        (score.meter ? 'Размер ' + score.meter + '. ' : '') +
        (score.capo ? 'Каподастр на ладу ' + score.capo + '. ' : '') +
        'Номер шага соответствует столбцу в проигрывателе.',
      lines: score.cells.map((s) => {
        const hit = s.attack.map((h) => {
          const duration = (h.end - s.at) * 2;
          const length =
            duration > 0 && Number.isInteger(duration) ? ' Длительность — ' + durationName(duration) + '.' : '';
          return cue(h) + '.' + (h.drum || h.noise ? '' : ' Звучит ' + spokenNote(h.note) + '.') + length;
        });
        return (
          (s.cue ? s.cue + '. ' : '') +
          (hit.length > 1 ? 'Вместе. ' : '') +
          (hit.join(' ') || 'Новой атаки нет.')
        );
      }),
    }),
    [score],
  );
  const strings = score.strings.slice().reverse();
  const tab = score.kind !== 'notes';
  useEffect(() => {
    const panel = view.current;
    const target = panel?.querySelector<HTMLElement>('[data-current="true"]');
    if (!panel || !target) return;
    const p = panel.getBoundingClientRect(),
      c = target.getBoundingClientRect();
    if (c.right > p.right - 38 || c.left < p.left + 61)
      panel.scrollLeft += c.left - p.left - Math.max(62, p.width * 0.24);
  }, [active, zoom, playing]);
  return (
    <div className="rp-sheet">
      <div className="rp-scroll" ref={view} style={{ '--scale': zoom / 100 } as CSSProperties}>
        <div className="rp-staff">
          <div className="rp-head">
            <b>№</b>
            {tab ? (
              strings.map((n, i) => (
                <span key={i} title={'Струна ' + (i + 1)}>
                  {note(n)}
                </span>
              ))
            ) : (
              <span>Звук</span>
            )}
            <b>{tab ? 'TAB' : 'Ноты'}</b>
          </div>
          {score.cells.map((s, i) => {
            const mark = first === i && last === i ? 'A·B' : first === i ? 'A' : last === i ? 'B' : '';
            const noise = s.attack.some((h) => h.noise);
            const drum = s.attack.find((h) => h.drum)?.drum;
            const ring = tab
              ? score.cells
                  .slice(0, i)
                  .flatMap((x) => x.attack)
                  .filter((h) => h.end > s.at + 0.0001)
              : [];
            return (
              <button
                key={i}
                type="button"
                className="rp-cell"
                style={{ '--unit': Math.max(45, Math.min(144, (s.until - s.at) * 55)) + 'px' } as CSSProperties}
                title={hint(s)}
                data-current={i === active}
                data-inside={i >= first && i <= last}
                data-mark={mark}
                aria-description={hint(s)}
                aria-pressed={i === active}
                onClick={() => select(i)}
              >
                <strong className="rp-sr">Позиция {i + 1} · </strong>
                <b>{mark || String(i + 1).padStart(2, '0')}</b>
                {tab ? (
                  strings.map((_, k) => {
                    const h = s.attack.find((h) => h.string === k + 1),
                      sustain = ring.find((t) => t.string === k + 1);
                    const value = h
                      ? (h.drum ?? tabPoint(h.fret ?? 0, h.harmonic))
                      : sustain
                        ? '—'
                        : noise && k === (drum ? bodyRow(drum) - 1 : Math.floor(strings.length / 2))
                          ? (drum ?? '×')
                          : '';
                    return (
                      <span key={k}>
                        {value !== '' && (
                          <i data-lane={(h || sustain)?.lane}>
                            {value}
                            {h?.motion && (
                              <sup>
                                {h.motion.kind === 'release' && h.motion.to < h.note
                                  ? '↘↗'
                                  : h.motion.kind === 'vibrato'
                                    ? '~'
                                    : h.motion.to > h.note
                                      ? '↗'
                                      : '↘'}
                              </sup>
                            )}
                          </i>
                        )}
                      </span>
                    );
                  })
                ) : (
                  <span className="rp-chord">
                    {s.label.split(' + ').map((n, j) => (
                      <i key={j}>{n}</i>
                    ))}
                  </span>
                )}
                <b>{tab ? s.label.replaceAll(/ ?\+ ?/g, '·') : i + 1}</b>
              </button>
            );
          })}
        </div>
      </div>
      <div className="rp-read">
        <b>
          {active + 1} / {score.cells.length}
        </b>
        <span>{hint(score.cells[active])}</span>
      </div>
      <Steps description={words} active={active} />
    </div>
  );
}
