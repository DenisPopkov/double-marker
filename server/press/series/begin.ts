// Shared typesetting and pitch checks for acoustic, electric, classical and fingerstyle studies.
import { diagram } from '../books/author';
import { pitch, tones, clip, page, line, type Tone, type Figure, type Clip } from './author';
export { diagram };
export * from './author';

// The instrument parts use the same string/fret notation as the printed studies.
// A fret pattern plays a full voicing. '-' is a rest, 'x' is an unpitched attack.
// The suffixes !, ?, ~, ^ provide emphasis, a quiet note, palm mute and overdrive.
// Validate each bar and each voice at authoring time. Units are eighths.
function read(label: string, score: string, beats: number): Tone[] {
  return score
    .trim()
    .split('|')
    .flatMap((measure) => {
      const events = measure
        .trim()
        .split(/\s+/)
        .map((token): Tone => {
          const row =
            /^(-|x|[1-6]\/\d{1,2}|[0-9x]{6}|(?:\d{1,2}|x)(?:-(?:\d{1,2}|x)){5})(?::(\d+(?:\.5)?))?([!?]?)([~^]?)$/.exec(
              token,
            );
          if (!row) throw Error(label + ' · запись ' + token);
          const [, key, len, accent, colour] = row;
          const [string, fret] = key.split('/').map(Number);
          const ns =
            key === '-' ? [] : key === 'x' ? [52] : key.includes('/') ? [pitch(string, fret)] : tones(key);
          if (fret > 24 || ns.some((n) => n < 36 || n > 96) || (!ns.length && key !== '-'))
            throw Error(label + ' · ноты ' + token);
          const event: Tone = [
            ns,
            Number(len ?? 1),
            key === 'x' ? -1 : accent === '!' ? 1.25 : accent === '?' ? 0.57 : 0.9,
          ];
          if (colour) event.push(colour === '~' ? 'muted' : 'overdrive');
          return event;
        });
      if (events.reduce((a, e) => a + e[1], 0) !== beats)
        throw Error(label + ' · размер ' + beats + '/8 · ' + measure);
      return events;
    });
}
export function sound(label: string, s: string, bpm = 64, beats = 8, other?: string): Clip {
  const c = clip(label, read(label, s, beats), bpm, other ? read(label, other, beats) : undefined);
  if (c.second && c.second.reduce((a, e) => a + e[1], 0) !== c.events.reduce((a, e) => a + e[1], 0))
    throw Error(label + ' · длина голосов');
  return c;
}
// A separately scored recording may be level or stress a melody between beats.
// Reserve the metrical defaults for studies that generate their audio from the tab.
export function tab(title: string, s: string, meter = '4/4', accents: number[] = []): Figure {
  return line(title, s, meter, accents);
}
export function etude(
  title: string,
  intro: string,
  s: string,
  walk: string,
  ask: string,
  answer: string,
  bpm = 64,
  meter = '4/4',
  section = 'Этюд',
  blind = false,
) {
  const accents = meter === '6/8' ? [0, 3] : meter === '3/4' || meter === '2/4' ? [0] : [0, 4];
  const fig = tab('Струна и лад · ' + meter, s, meter, accents);
  if (fig.kind !== 'bar') throw Error('Проверьте табулатуру');
  let t = 0;
  const audio = clip(
    'Весь такт',
    fig.beats.map(([str, fret, dur, mark]): Tone => {
      const accent = fig.accents.includes(t);
      t += dur;
      return [str ? [pitch(str, fret)] : [], dur, mark === 'x' ? -1 : accent ? 1.17 : 0.84];
    }),
    bpm,
  );
  return page(section, title, intro, fig, walk, ask, answer, [audio], { blind });
}
