// The same eighth-note cells feed the printed two-part scores and the reader's
// independently playable stems. A note lasts through a dot in the source, and
// a hyphen is silence. Dynamics are rendered, never counted as extra attacks.
import { clip, page, pitch, standard, table, type Clip, type Figure, type Tone } from './begin';
type Meter = '2/4' | '3/4' | '4/4' | '6/8';
export type Phrase = { figure: Figure; track: Clip; meter: Meter; tuning: number[] };
export function duet(
  name: string,
  low: string,
  high: string,
  bpm = 58,
  meter: Meter = '4/4',
  tuning = standard,
): Phrase {
  const per = meter === '6/8' ? 3 : 2;
  const count = (Number(meter[0]) * 8) / Number(meter[2]);
  const rows = low.split('|').map((s, i) => [s, high.split('|')[i]] as const);
  if (rows.length !== high.split('|').length || tuning.length !== 6) throw Error(name + ' · длина партий');
  const voices: [Tone[], Tone[]] = [[], []];
  const output: string[] = [];
  for (const [measure, col] of rows.entries()) {
    const used = Array.from({ length: count }, () => new Map<number, number>());
    for (const [v, track] of col.entries()) {
      const strings = track.trim().split(/\s+/);
      if (strings.length !== count) throw Error(name + ' · размер ' + track);
      const printed: string[] = [];
      let notes: number[][] = [];
      for (const [t, word] of strings.entries()) {
        const at = name + ' · ' + (measure + 1) + '/' + (t + 1) + ' · ' + word;
        if (word === '.') {
          if (!t) throw Error(at + ' · нет предыдущей ноты');
          voices[v].at(-1)![1]++;
          printed.push(notes.length ? '–' : '·');
        } else {
          const plain = word.replace(/[!?~]+$/, '');
          notes =
            plain === '-'
              ? []
              : plain.split('+').map((s) => {
                  if (!/^[1-6]\/([0-9]|1[012])$/.test(s)) throw Error(at + ' · нота');
                  return s.split('/').map(Number);
                });
          const tone: Tone = [
            notes.map(([s, f]) => pitch(s, f, tuning)),
            1,
            word.includes('!') ? 1.3 : word.includes('?') ? 0.52 : v === 0 ? 0.77 : 0.98,
          ];
          if (word.includes('~')) tone[3] = 'muted';
          voices[v].push(tone);
          printed.push(notes.length ? plain : '·');
        }
        for (const [s, f] of notes) {
          if (used[t].has(s)) throw Error(at + ' · одна струна в двух голосах ' + s);
          used[t].set(s, f);
        }
        const pressed = Array.from(used[t].values()).filter((f) => f > 0);
        if (pressed.length > 4 || Math.max(...pressed) - Math.min(...pressed) > 4)
          throw Error(at + ' · слишком широкая постановка');
      }
      const fields = [(rows.length > 1 ? measure + 1 + ' · ' : '') + (v ? 'Верх' : 'Бас')];
      for (let n = 0; n < count; n += per) fields.push(printed.slice(n, n + per).join(' '));
      output.push(fields.join('|'));
    }
  }
  const headings = Array.from({ length: count / per }, (_, i) => i + 1 + (per === 2 ? ' и' : ' и а'));
  return {
    figure: table(name, [meter, ...headings].join('|'), ...output),
    track: clip(name, voices[0], bpm, voices[1]),
    meter,
    tuning,
  };
}
export function join(name: string, bpm: number, ...phrases: Phrase[]): Clip {
  const { meter, tuning } = phrases[0];
  if (phrases.some((p) => p.meter !== meter || p.tuning.join() !== tuning.join()))
    throw Error(name + ' · разный строй или размер');
  return clip(
    name,
    phrases.flatMap((p) => p.track.events),
    bpm,
    phrases.flatMap((p) => p.track.second!),
  );
}
export function study(
  section: string,
  title: string,
  intro: string,
  part: Phrase,
  walk: string,
  ask: string,
  answer: string,
  blind = false,
) {
  return page(section, title, intro, part.figure, walk, ask, answer, [part.track], { blind });
}
