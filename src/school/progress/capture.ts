import type { Outcome } from '../../performance/take';
import type { Execution } from '../tool-report';
import { saveTake } from '../practice/vault';

export function executionFor(out: Outcome): Execution {
  const { result: r, phrase: p, tolerance } = out;
  return {
    ref: p.key,
    tolerance,
    count: r.rows.length,
    pulse: r.inTime,
    inTune: r.inTune,
    judged: r.rows.length,
    missed: r.missed,
    extra: r.extra.length,
    uncertain: !!r.warning,
  };
}
export async function saveForComparison(out: Outcome) {
  if (out.origin === 'demo') throw Error('Только свои дубли');
  const { phrase, data, tempo, result } = out;
  return saveTake(
    { rate: data.rate, samples: data.pcm },
    phrase.title + ' · ' + tempo + ' уд/мин',
    'performance/' + phrase.key + '/' + tempo,
    result.position,
  );
}
