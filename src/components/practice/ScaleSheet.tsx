import { useState, useLayoutEffect } from 'react';
import { STRINGS } from '../../music/guitar';
import { integer, oneOf, practicePath, octavePath, type GuitarScale, type Variant } from '../../music/practice';
import { positionText, russian, writtenPitch, intervalName } from '../../music/theory';
import { scaleTones, scales } from '../../music/scales';
import { Listen, VoiceGroup } from '../tools/Practice';
import ShareLink from './ShareLink';
import DiatonicTriads from './DiatonicTriads';
import './scale-sheet.css';

const minorVariants = ['minor', 'harmonic', 'melodic'] as const;

export default function ScaleSheet({ slug }: { slug: GuitarScale }) {
  const isMinor = slug === 'a-minor';
  const root = isMinor ? 'A' : 'C';
  const [id, setId] = useState<Variant>(isMinor ? 'minor' : 'major');
  const [closed, setClosed] = useState(false);
  const [down, setDown] = useState(false);
  const [step, setStep] = useState(0);
  const [chord, setChord] = useState(0);
  useLayoutEffect(() => {
    const params = new URLSearchParams(location.search);
    setId(isMinor ? oneOf(params.get('kind'), minorVariants, 'minor') : 'major');
    setClosed(params.get('closed') === '1');
    setDown(params.get('down') === '1');
    setStep(integer(params.get('step'), 1, 8, 1) - 1);
    setChord(integer(params.get('chord'), 1, 7, 1) - 1);
  }, [isMinor]);
  const columns = octavePath(slug, id, closed, down);
  const selected = columns[step];
  const { p, tone } = selected;
  const first = closed ? (isMinor ? 5 : 7) : 1;
  const scale = scaleTones(root, id === 'melodic' && down ? 'minor' : id);
  const atlas = practicePath('/tools/scales/', {
    root,
    scale: id,
    direction: down ? 'down' : 'up',
    position: first,
    pick: p.string + '-' + p.fret,
    labels: 'degrees',
  });
  const path = practicePath('/scales/' + slug + '/', {
    kind: id,
    closed,
    down,
    step: step + 1,
    chord: chord + 1,
  });
  const heading = scales.find((s) => s.id === id)!;
  const steps = columns.slice(1).map((c, i) => Math.abs(c.p.midi - columns[i].p.midi));
  return (
    <VoiceGroup>
      <div className="mt">
        <div className="mt-config scale-settings">
          {isMinor && (
            <label className="mt-field mt-grow">
              Вид минора
              <select value={id} onChange={(e) => setId(e.target.value as Variant)}>
                {minorVariants.map((k) => (
                  <option key={k} value={k}>
                    {scales.find((s) => s.id === k)!.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="mt-field">
            Позиция
            <select value={closed ? 'closed' : 'open'} onChange={(e) => setClosed(e.target.value === 'closed')}>
              <option value="open">С открытыми струнами</option>
              <option value="closed">От {isMinor ? '5-го' : '7-го'} лада</option>
            </select>
          </label>
          <div className="rf-choice" role="group" aria-label="Направление гаммы">
            <button type="button" aria-pressed={!down} onClick={() => setDown(false)}>
              Вверх ↑
            </button>
            <button type="button" aria-pressed={down} onClick={() => setDown(true)}>
              Вниз ↓
            </button>
          </div>
        </div>
        <div className="mt-split">
          <div>
            <div className="dm-tab" role="group" aria-label="Гамма по струнам и ладам">
              <div aria-hidden="true">
                <span>№</span>
                <b>↓</b>
                {STRINGS.map((n) => (
                  <small key={n}>{n}</small>
                ))}
              </div>
              {columns.map(({ p, tone }, i) => (
                <button
                  key={i}
                  type="button"
                  aria-pressed={i === step}
                  onClick={() => setStep(i)}
                  aria-description={
                    writtenPitch(p, tone.note) + ', ' + positionText(p) + ', ступень ' + tone.degree
                  }
                >
                  <span>{tone.degree}</span>
                  <b>{tone.note}</b>
                  {STRINGS.map((n) => (
                    <span key={n} className="dm-rung">
                      {n === p.string && <strong>{p.fret}</strong>}
                    </span>
                  ))}
                </button>
              ))}
            </div>
            <p className="mt-hint">
              Это табулатура. Сверху первая струна. Число на линии обозначает лад, 0 — открытую струну. Выберите
              столбец, чтобы проверить звук.
            </p>
            <div className="dm-steps">
              <span className="label">Шаги в полутонах</span>
              <strong>{steps.join(' · ')}</strong>
            </div>
            <p>{heading.note}</p>
          </div>
          <div className="mt-result">
            <div role="status" aria-atomic="true">
              <p className="label">От нижней тоники · {tone.degree}</p>
              <h2 className="mt-big">{writtenPitch(p, tone.note)}</h2>
              <p className="mt-type">
                {russian(tone.note)} · {positionText(p)}
              </p>
              <p>
                {intervalName(tone.number, tone.steps)} · {tone.steps} полут.
                {tone.number !== 1 && ' от ' + root}
              </p>
            </div>
            <div className="mt-actions">
              <Listen pitches={[p.midi]} label="Слушать ноту" />
              <a className="mt-link" href={atlas}>
                Весь гриф →
              </a>
            </div>
            <ShareLink path={path} label="Ссылка на гамму" />
          </div>
        </div>
        <DiatonicTriads tones={scale} index={chord} choose={setChord} />
      </div>
    </VoiceGroup>
  );
}
