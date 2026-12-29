import type { CSSProperties } from 'react';
import { ChordFinder, ChordBuilder } from '../../src/components/tools/Chords';
import Rhythm from '../../src/components/tools/Rhythm';
import Intervals from '../../src/components/tools/Intervals';
import Scales from '../../src/components/tools/Atlas';
import Metronome from '../../src/components/practice/Metronome';
import KeyWheel from '../../src/components/practice/KeyWheel';
import Capo from '../../src/components/practice/CapoCalculator';
import '../../src/components/tools/tools.css';
import '../../src/components/practice/reference.css';
import { referenceNames } from './manifest';
const ref = {
  metronome: Metronome,
  'chord-builder': ChordBuilder,
  'chord-finder': ChordFinder,
  rhythm: Rhythm,
  intervals: Intervals,
  scales: Scales,
  'circle-of-fifths': KeyWheel,
  'capo-calculator': Capo,
};
export const references = Object.fromEntries(
  Object.entries(ref).map(([k, Tool]) => {
    const name = k as keyof typeof ref;
    const theme = ['metronome', 'circle-of-fifths', 'capo-calculator'].includes(name) ? 'rf' : 'mt-main';
    return [
      k,
      () => (
        <article className={theme + ' paper-print'} style={{ '--accent': '#ffd600' } as CSSProperties}>
          <div className="wrap">
            <header className="mt-heading">
              <h1 className="display">{referenceNames[name]}</h1>
            </header>
            <Tool />
          </div>
        </article>
      ),
    ];
  }),
) as Record<keyof typeof ref, () => React.JSX.Element>;
