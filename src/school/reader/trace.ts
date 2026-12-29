import type { EarTrace, Tone } from '../../academy/model';
import { durationName, spokenNote } from '../access/notation';

const motions = {
  hammer: 'восходящее легато',
  pull: 'нисходящее легато',
  slide: 'слайд',
  glide: 'плавный переход',
  bend: 'подтяжка',
  release: 'возврат после подтяжки',
  vibrato: 'вибрато',
};
export const spanText = (eighths: number) =>
  eighths === 0.75 ? 'три тридцать вторых' : eighths === 2.5 ? 'пять шестнадцатых' : durationName(eighths * 2);
export function describeHit([notes, , power, colour, move]: Tone) {
  if (!notes.length) return 'Пауза';
  if (power != null && power < 0) return 'Шумовой удар';
  const pitch = notes.map(spokenNote).join(' + ');
  const label = colour === 'muted' ? ' · приглушённо' : colour === 'overdrive' ? ' · перегруз' : '';
  if (!move) return pitch + label;
  let ending = '';
  if (move.kind !== 'vibrato') {
    const delta = move.to - notes[0];
    ending = Number.isInteger(move.to)
      ? ' к ' + spokenNote(move.to)
      : ' на ' + Math.round(Math.abs(delta) * 100) + ' центов ' + (delta > 0 ? 'вверх' : 'вниз');
  }
  return pitch + label + ' · ' + motions[move.kind] + ending;
}
function lane(events: Tone[]) {
  let start = 0;
  const strengths = events.filter(([notes, , v]) => notes.length && (v ?? 1) > 0).map((e) => e[2] ?? 1);
  const maximum = Math.max(0, ...strengths),
    minimum = Math.min(...strengths);
  return events.map((t) => {
    const [notes, length, level] = t;
    const force = notes.length ? (level ?? 1) : 0;
    const emphasis =
      maximum - minimum > 0.1 && force > 0
        ? force === maximum
          ? 'сильнее'
          : force === minimum
            ? 'тише'
            : ''
        : '';
    const hit = {
      start,
      end: start + length,
      pitch: describeHit(t),
      duration: spanText(length),
      emphasis,
      pause: !notes.length,
      weight: force < 0 ? 0.4 : maximum ? force / maximum : 0,
    };
    start += length;
    return hit;
  });
}
export function describeTrace(trace: EarTrace) {
  const parts = [lane(trace.events)];
  if (trace.second?.length) parts.push(lane(trace.second));
  return { parts, duration: parts[0].at(-1)?.end ?? 0 };
}
