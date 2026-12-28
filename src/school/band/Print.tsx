import { memo } from 'react';
import type { BandScore } from './model';
import { note } from '../../academy/model';

export const Paper = memo(function Paper({
  score,
  bpm,
  task,
}: {
  score: BandScore;
  bpm: number;
  task: string;
}) {
  return (
    <div className="bn-paper">
      <p>
        Двойная метка · {score.meter} · ♩ = {bpm} · {score.keyName} {score.swing ? '· свинг' : ''}
      </p>
      <h2>
        {score.title} / {score.unit}
      </h2>
      <p>{task}</p>
      <p>
        Длины указаны в шестнадцатых. Прочерк в строке длительностей означает паузу указанной длины. Струна 1
        наверху.
      </p>
      <div className="bn-staves">
        {score.bars.map((bar, i) => {
          const cells = score.cells.slice(bar.from, bar.to + 1);
          return (
            <div key={i} className="bn-line">
              <b>
                {i + 1} · {bar.part} · {bar.name}
              </b>
              <table>
                <tbody>
                  {score.strings
                    .slice()
                    .reverse()
                    .map((n, k) => (
                      <tr key={k}>
                        <th>{note(n)}</th>
                        {cells.map((s, j) => (
                          <td key={j}>{s.attack.find((h) => h.string === k + 1)?.fret ?? '·'}</td>
                        ))}
                      </tr>
                    ))}
                  <tr>
                    <th>1/16</th>
                    {cells.map((s, j) => {
                      const step = (t: number) => {
                        const offset = (t - bar.at) * 2;
                        const n = offset % 4;
                        return score.swing
                          ? offset - n + (n < 8 / 3 ? n * 0.75 : 2 + (n - 8 / 3) * 1.5)
                          : offset;
                      };
                      return (
                        <td key={j}>
                          {s.attack.length ? '' : '−'}
                          {Math.round(step(s.until) - step(s.at))}
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
    </div>
  );
});
