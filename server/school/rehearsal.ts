import { bodyHit } from '../../src/music/body';
import { intervalOf, harmonic } from '../../src/music/partials';
import { demoScene, demos } from './demos';
import { earFirst } from './ear-pages';
import { workById } from '../press';
import { sessionExample, recording } from '../press/lab';
import { missing } from '../common';
import { fingering, note, seconds, standard, type Clip, type Figure } from '../../src/academy/model';
import type { Entry, Hit, Score, Slot } from '../../src/school/practice/model';

type Source = { meta: Entry; clip: Clip; figure: Figure };
const cache = new Map<string, Source[]>();
const pad = (v: number) => String(v).padStart(2, '0');
function entries(id: string) {
  const cached = cache.get(id);
  if (cached) return cached;
  const w = workById(id);
  if (!w) throw missing();
  const list: Source[] = [];
  for (const [i, u] of w.units.entries()) {
    const chapter = i + 1;
    function add(clip: Clip, figure: Figure, key: string, code: string, sheet?: number) {
      if (!clip.events.length) return;
      const meta: Entry = {
        id,
        chapter,
        key,
        code,
        title: clip.label,
        unit: u.title,
        bpm: clip.bpm,
        seconds: seconds(clip),
        duet: !!clip.second,
        demo: demos[id]?.code === code,
        ...(sheet ? { sheet } : {}),
      };
      list.push({ meta, clip, figure });
    }
    u.audio.forEach((clip, k) => add(clip, u.figure, String(k + 1), pad(chapter) + '-A' + pad(k + 1)));
    let j = 0;
    u.sheets.forEach((leaf, k) => {
      for (const clip of leaf.audio) {
        j++;
        const code = pad(chapter) + '-B' + pad(j);
        // Do not turn a listening test or an unseen answer into a score.
        if (
          leaf.dictation ||
          leaf.blind ||
          earFirst(id, chapter, k + 1) ||
          leaf.blank ||
          leaf.placement === 'key'
        )
          continue;
        add(clip, leaf.figure, 'b' + j, code, k + 1);
      }
    });
    const lab = sessionExample(id, chapter, u);
    lab?.audio.forEach((clip, k) => add(clip, lab.figure, 'lab' + (k + 1), pad(chapter) + '-L' + pad(k + 1)));
  }
  cache.set(id, list);
  return list;
}
export function practiceIndex(id: string) {
  return entries(id).map((x) => x.meta);
}
// A candidate is valid only if each sounding note can be assigned its own
// free string. Keep the hand close to the preceding chord, with at most
// four simultaneous fretted distances. Non-guitar voicings use note names.
function placement(hits: Hit[], strings: number[], busy: number[], center: number) {
  let best: number[] | undefined,
    bestScore = Infinity;
  function visit(j: number, plan: number[], score: number, low: number, high: number) {
    if (score >= bestScore) return;
    if (j === hits.length) {
      bestScore = score;
      best = plan;
      return;
    }
    const { note: n, motion } = hits[j];
    for (let s = 1; s <= strings.length; s++) {
      if (busy.includes(s) || plan.includes(s)) continue;
      const fret = n - intervalOf(hits[j].harmonic) - strings[strings.length - s];
      if (!Number.isInteger(fret) || fret < 0 || fret > 22) continue;
      if (
        motion &&
        !(motion.kind === 'release' && motion.to < n) &&
        (motion.to < strings[strings.length - s] || motion.to - strings[strings.length - s] > 24)
      )
        continue;
      const l = fret ? Math.min(low, fret) : low,
        h = fret ? Math.max(high, fret) : high;
      if (h - l > 4) continue;
      const cost = fret === 0 ? 0.05 : Math.abs(fret - center) + 0.18 * fret + Math.max(0, h - l);
      visit(j + 1, plan.concat(s), score + cost, l, h);
    }
  }
  if (hits.length + busy.length <= strings.length && hits.length <= 6) visit(0, [], 0, Infinity, 0);
  if (best)
    hits.forEach((h, i) => {
      h.string = best![i];
      h.fret = h.note - intervalOf(h.harmonic) - strings[strings.length - h.string];
    });
  return !!best;
}
function explicit(figure: Figure, index: number | undefined) {
  if (index === undefined || index < 0) return [];
  if (figure.kind === 'bar') return [figure.beats[index]].filter(Boolean).map(([s, f]) => [s, f]);
  if (figure.kind === 'map') return [figure.points[index]].filter(Boolean);
  if (figure.kind === 'grips')
    return fingering(figure.chords[index].shape).flatMap((f, i) => (f === 'x' ? [] : [[6 - i, +f]]));
  return [];
}
function timed(clip: Clip) {
  const strikes = new Map<number, Hit[]>();
  for (const [lane, events] of [clip.events, clip.second || []].entries()) {
    let now = 0;
    for (const [notes, beats, strength, shade, motion] of events) {
      const end = now + beats,
        key = Math.round(now * 1e6) / 1e6;
      const current = strikes.get(key) || [];
      for (const n of notes)
        current.push({
          note: n,
          end,
          lane,
          ...(motion ? { motion } : {}),
          ...(bodyHit(shade) ? { drum: shade } : {}),
          ...(harmonic(shade) ? { harmonic: shade } : {}),
          ...((strength ?? 0) < 0 || n < 0 ? { noise: true } : {}),
        });
      strikes.set(key, current);
      now = end;
    }
  }
  return [...strikes.entries()].sort(([a], [b]) => a - b);
}
export function practiceScore(id: string, chapter: number, key: string): Score {
  const source = entries(id).find((s) => s.meta.chapter === chapter && s.meta.key === key);
  if (!source) throw missing();
  const { meta, figure, clip } = source;
  const strings =
    'tuning' in figure && figure.tuning.length === 6
      ? figure.tuning
      : id === 'p40'
        ? [28, 33, 38, 43]
        : id === 'p41'
          ? [30, 35, ...standard]
          : standard;
  const meter = figure.kind === 'bar' ? figure.meter : undefined;
  const duration = clip.events.reduce((t, item) => t + item[1], 0);
  const base = { ...meta, meter, duration, fixedTone: !!clip.sourceBank };
  const timeline = timed(clip).filter(([at]) => at < duration - 1e-6);
  if (meta.demo) {
    const scene = demoScene(id),
      demo = demos[id];
    const cells = scene.tab.map((t) => ({
      at: t.at,
      until: t.until,
      label: t.label,
      cue: t.cue,
      attack: t.attack.map((p) => {
        const rows = timeline.find(([a]) => Math.abs(a - t.at) < 0.0001)?.[1] || [];
        const match =
          rows.find((h) => h.note === p.note && Math.abs(h.end - p.end) < 0.0001) ||
          rows.find((h) => h.note === p.note);
        return {
          note: p.note,
          string: p.string,
          fret: match?.harmonic
            ? p.note -
              (scene.strings ?? standard)[(scene.strings ?? standard).length - p.string] -
              scene.capo -
              intervalOf(match.harmonic)
            : p.fret,
          ...(match?.harmonic ? { harmonic: match.harmonic } : {}),
          end: p.end,
          lane: match?.lane ?? 0,
          ...(p.drum ? { noise: true, drum: p.drum } : {}),
          motion: p.motion,
        };
      }),
    }));
    return {
      ...base,
      kind: 'manual',
      strings: scene.strings ?? standard,
      cells,
      capo: scene.capo,
      task: demo.task,
    };
  }
  const markers = recording(clip, figure).markers;
  const cells: Slot[] = [];
  let hinted = true,
    hasTab = true,
    center = 3;
  for (const [i, [at, attack]] of timeline.entries()) {
    const until = timeline[i + 1]?.[0] ?? duration;
    const label = attack.map((h) => h.drum ?? (h.noise ? '×' : note(h.note))).join(' + ') || '·';
    const exact = clip.second ? [] : explicit(figure, markers?.[i]);
    const pitched = attack.filter((h) => !h.noise);
    const busy = cells.flatMap((c) =>
      c.attack.filter((h) => h.end > at + 0.00001 && h.string).map((h) => h.string!),
    );
    if (pitched.length) {
      if (
        exact.length === pitched.length &&
        exact.every(
          ([s, f], i) =>
            s > 0 &&
            f >= 0 &&
            f <= 24 &&
            strings[strings.length - s] + f + intervalOf(pitched[i].harmonic) === pitched[i].note,
        )
      ) {
        pitched.forEach((h, i) => {
          h.string = exact[i][0];
          h.fret = exact[i][1];
        });
      } else {
        hinted = false;
        if (!placement(pitched, strings, busy, center)) hasTab = false;
      }
      const frets = pitched.map((h) => h.fret ?? 0).filter(Boolean);
      if (frets.length) center = Math.min(...frets);
    }
    cells.push({ at, until, attack, label });
  }
  return { ...base, capo: 0, cells, strings, kind: hasTab ? (hinted ? 'chart' : 'variant') : 'notes' };
}
