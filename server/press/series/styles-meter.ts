import { standard, clip, type Tone } from './author';
import { dropD } from '../../../src/academy/model';
import { grid } from './styles';

type Options = {
  division?: 8 | 16;
  string?: 1 | 2 | 3 | 4 | 5 | 6;
  drop?: boolean;
  colour?: 'muted' | 'plain' | 'overdrive';
  guide?: 'groups' | number[];
};

// One character = one subdivision. A space starts a group, slash a new bar.
// A guide is optional. Its one-based indices span the entire score, including
// rests. Printed indices restart with each bar, as does the step column.
export function steps(title: string, meter: string, score: string, tempo = 72, options: Options = {}) {
  const { division = 8, string = 6, drop = false, colour = 'muted', guide } = options;
  const tuning = drop ? dropD : standard;
  const meters = meter.split(' ');
  const bars = score.split('/');
  const notes: Tone[] = [],
    pulses: Tone[] = [];
  const rows: string[] = [];
  let clock = 0;
  if (meters.length !== bars.length) throw Error(title + ' — число тактов');
  for (const [n, source] of bars.entries()) {
    const [count, unit] = meters[n].split('/').map(Number);
    let pos = 0;
    for (const group of source.trim().split(/\s+/)) {
      const start = pos + 1;
      const frets: string[] = [],
        marks: number[] = [];
      for (const [i, token] of [...group].entries()) {
        const length = 8 / division;
        clock++;
        pos++;
        const isPulse = guide === 'groups' ? i === 0 : guide?.includes(clock);
        if (isPulse) marks.push(pos);
        if (guide) pulses.push([isPulse ? [76] : [], length, 0.7, 'muted']);
        if (token === '~') {
          const prev = notes.at(-1);
          if (!prev?.[0].length || prev[2] === -1) throw Error(title + ' — нечего продлить');
          prev[1] += length;
          frets.push('=');
        } else if (token === '.') {
          notes.push([[], length]);
          frets.push('–');
        } else if (token === 'x') {
          notes.push([[52], length, -1]);
          frets.push('x');
        } else {
          if (!/^[0-9a-f]$/.test(token)) throw Error(title + ' — код ' + token);
          const fret = parseInt(token, 16);
          frets.push(String(fret));
          notes.push([[tuning[6 - string] + fret], length, i === 0 ? 1.25 : 0.74, colour]);
        }
      }
      const barName = (bars.length > 1 ? n + 1 + ' · ' : '') + meters[n];
      rows.push(
        [
          barName,
          start === pos ? String(pos) : start + '–' + pos,
          frets.join(' '),
          ...(guide ? [marks.join(' ') || '–'] : []),
        ].join('|'),
      );
    }
    if (pos !== (count * division) / unit) throw Error(title + ' — ' + meters[n] + ' на ' + pos + ' шагов');
  }
  if (
    Array.isArray(guide) &&
    (!guide.length ||
      new Set(guide).size !== guide.length ||
      guide.some((s) => !Number.isInteger(s) || s < 1 || s > clock))
  )
    throw Error(title + ' — дорожка отсчёта');
  const cols = [
    'Такт',
    division === 8 ? 'Восьмые' : 'Шестнадцатые',
    string + '-я струна',
    ...(guide ? ['Опора'] : []),
  ];
  return {
    fig: grid(title, cols.join('|'), ...rows).fig,
    audio: [clip(title, notes, tempo, guide ? pulses : undefined)],
  };
}
