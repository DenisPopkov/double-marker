import { sessions, shots, shotFor, type Session, type Shot } from './scenes';

export const fps = 25;
export type Frame = { shot: Shot; frame: number };
export type Cut = { start: number; end: number };
export type Selection = Frame & { session: Session; still?: Frame };
export const whole = (shot: Shot): Cut => ({ start: 0, end: shot.frames - 1 });
export const clock = (frame: number) => (frame / fps).toFixed(2).replace('.', ',') + ' с';
export const shown = (frame: number, total: number) =>
  'Кадр ' + (frame + 1) + ' из ' + total + ', ' + clock(frame);
export const limit = (shot: Shot, n: number) =>
  Math.max(0, Math.min(shot.frames - 1, Number.isFinite(n) ? Math.trunc(n) : 0));
export function readSelection(search: string): Selection {
  const url = new URLSearchParams(search);
  const session = sessions.find((s) => s.id === url.get('lesson')) ?? sessions[0];
  const shot = shotFor(session.views.find((s) => s === url.get('view')) ?? session.views[0]);
  const at = (key: string, s: Shot) => {
    const value = url.get(key) ?? '';
    return /^\d{1,4}$/.test(value) ? limit(s, Number(value) - 1) : 0;
  };
  const pin = shots.find((s) => s.id === url.get('pin'));
  return {
    session,
    shot,
    frame: at('frame', shot),
    still: pin ? { shot: pin, frame: at('still', pin) } : undefined,
  };
}
export function linkFor({ session, shot, frame, still }: Selection) {
  const params = new URLSearchParams({ lesson: session.id, view: shot.id });
  if (frame) params.set('frame', String(frame + 1));
  if (still) {
    params.set('pin', still.shot.id);
    params.set('still', String(still.frame + 1));
  }
  return '/school/hands/?' + params;
}
// Both ends of a loop are inclusive. Retain at least five frames for playback.
export function mark(shot: Shot, cut: Cut, which: keyof Cut, n: number): Cut {
  const f = limit(shot, n);
  if (which === 'start')
    return { start: Math.min(f, shot.frames - 5), end: f + 4 <= cut.end ? cut.end : shot.frames - 1 };
  return { start: cut.start + 4 <= f ? cut.start : 0, end: Math.max(4, f) };
}
export function commonSpan(durations: number[], cues: number[]) {
  const start = Math.min(...cues);
  const end = Math.min(...durations.map((length, i) => length - cues[i]));
  return { start: -start, end };
}
