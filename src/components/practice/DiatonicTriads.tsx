import { degreeChords } from '../../music/keys';
import { chordType } from '../../music/chords';
import type { Tone } from '../../music/theory';
import { Listen } from '../tools/Practice';
import './triads.css';
export default function DiatonicTriads({
  tones,
  index,
  choose,
}: {
  tones: Tone[];
  index: number;
  choose: (i: number) => void;
}) {
  const triads = degreeChords(tones);
  const chord = triads[index];
  return (
    <section className="rf-block dm-triads">
      <div className="rf-columns">
        <div>
          <p className="eyebrow">Гармония</p>
          <h2>Трезвучия по ступеням</h2>
        </div>
        <p>
          Начиная с выбранной ноты, возьмите ещё две через одну ступень. После седьмой продолжайте с первой.
          Римские цифры обозначают номера ступеней.
        </p>
      </div>
      <div className="dt-options" role="group" aria-label="Трезвучия по ступеням">
        {triads.map((item, i) => (
          <button type="button" key={i} aria-pressed={i === index} onClick={() => choose(i)}>
            <small>{item.label}</small>
            <strong>{item.name}</strong>
            <span>{item.tones.map((t) => t.note).join(' ')}</span>
          </button>
        ))}
      </div>
      <div className="dt-picked">
        <div role="status">
          <strong>{chord.name}</strong>
          <div>
            <b>{chordType(chord.id).title}</b>
            <p>{chord.tones.map((t) => t.note).join(' · ')}</p>
          </div>
        </div>
        <div className="mt-actions">
          <Listen label={'Слушать ' + chord.name} pitches={chord.pitches} />
          <a className="mt-link" href={chord.target.href}>
            Аппликатуры {chord.target.label} →
          </a>
        </div>
      </div>
      {chord.target.label !== chord.name && (
        <p className="mt-hint">
          В конструкторе тот же звук назван {chord.target.label}. В гамме мы сохранили буквенное имя ступени.
        </p>
      )}
    </section>
  );
}
