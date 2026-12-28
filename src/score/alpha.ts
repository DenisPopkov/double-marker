import { bodyHit } from '../music/body';
import { harmonic, intervalOf, partialNames } from '../music/partials';
import { model as m, rendering, importer, exporter, Settings } from '@coderline/alphatab';
import { unzipSync } from 'fflate';
import { array, bars, size, maxTracks, fragments, type Chart, type Mark } from './model';
import { complete, insert, lineFor, readBase } from './conversion';
function preferences() {
  const s = new Settings();
  s.core.enableLazyLoading = false;
  s.core.useWorkers = false;
  return s;
}
const plucking = ['p', 'i', 'm', 'a', 'c'] as const;
const program = { plain: 25, round: 24, bright: 27, overdrive: 29 };
export function toAlpha(c: Chart, s = preferences(), start = 0, end = bars(c)) {
  const score = new m.Score();
  score.title = c.title;
  const [num, den] = c.meter.split('/').map(Number);
  for (let i = start; i < end; i++) {
    const master = new m.MasterBar();
    master.timeSignatureNumerator = num;
    master.timeSignatureDenominator = den;
    if (i === start) master.tempoAutomations.push(m.Automation.buildTempoAutomation(false, 0, c.tempo, 2));
    score.addMasterBar(master);
  }
  c.tracks.forEach((p, j) => {
    const t = new m.Track();
    t.name = p.name || 'Партия ' + (j + 1);
    t.shortName = String(j + 1);
    t.ensureStaveCount(1);
    score.addTrack(t);
    t.playbackInfo.program = program[p.voice];
    t.playbackInfo.primaryChannel = j;
    t.playbackInfo.secondaryChannel = j >= 6 ? j : j + 10;
    t.playbackInfo.volume = Math.round((p.level * 16) / 100);
    t.playbackInfo.isMute = p.mute;
    const st = t.staves[0];
    st.stringTuning = new m.Tuning('', [...p.tuning].reverse());
    st.displayTranspositionPitch = -12;
    for (const row of p.bars.slice(start, end)) {
      const bar = new m.Bar();
      st.addBar(bar);
      const voice = new m.Voice();
      bar.addVoice(voice);
      for (const f of fragments(row, size(c))) {
        const beat = new m.Beat();
        beat.duration = f.duration;
        beat.dots = f.dot ? 1 : 0;
        voice.addBeat(beat);
        const x = f.cell;
        if (!x) continue;
        if (!f.tieIn && x.stroke === 'd') beat.pickStroke = m.PickStroke.Down;
        if (!f.tieIn && x.stroke === 'u') beat.pickStroke = m.PickStroke.Up;
        if (x.fx === 'dip' && !f.tieIn)
          for (const [offset, value] of [
            [0, 0],
            [22, -2],
            [37, -2],
            [60, 0],
          ])
            beat.addWhammyBarPoint(new m.BendPoint(offset, value));
        if (x.fx === 'soft') beat.dynamics = m.DynamicValue.P;
        for (const [wire, fret] of x.fingers) {
          const n = new m.Note();
          n.string = 7 - wire;
          n.fret = fret;
          n.isTieDestination = f.tieIn;
          if (!f.tieIn && x.left?.[wire]) n.leftHandFinger = x.left[wire];
          if (x.stroke === 'T' && !f.tieIn) beat.tap = true;
          else if (x.stroke === 'F' && !f.tieIn) n.isLeftHandTapped = true;
          else if (
            x.stroke &&
            x.stroke !== 'F' &&
            x.stroke !== 'T' &&
            x.stroke !== 'd' &&
            x.stroke !== 'u' &&
            !f.tieIn
          )
            n.rightHandFinger = plucking.indexOf(x.stroke);
          if ((x.fx === 'accent' || x.fx === 'pmAccent') && !f.tieIn) n.accentuated = m.AccentuationType.Normal;
          if (x.fx === 'short') n.isStaccato = true;
          if (x.fx === 'vibrato') n.vibrato = m.VibratoType.Slight;
          if (x.fx === 'pm' || x.fx === 'pmAccent') n.isPalmMute = true;
          if (harmonic(x.fx)) {
            n.harmonicType = fret === 0 ? m.HarmonicType.Natural : m.HarmonicType.Artificial;
            n.harmonicValue = { h2: 12, h3: 7, h4: 5, h5: 4, h6: 3.2, h7: 2.7 }[x.fx];
            if (!fret) n.fret = Math.round(n.harmonicValue);
          }
          if (x.fx === 'dead' || bodyHit(x.fx)) n.isDead = true;
          if (bodyHit(x.fx) && !f.tieIn) beat.text = x.fx;
          if (x.fx === 'ring') n.isLetRing = true;
          if (x.fx === 'glide' && !f.tieOut) n.slideOutType = m.SlideOutType.Legato;
          if (x.fx === 'slide' && !f.tieOut) n.slideOutType = m.SlideOutType.Shift;
          if (x.fx === 'legato' && !f.tieOut) n.isHammerPullOrigin = true;
          if (x.fx === 'bend' && !f.tieIn) {
            n.addBendPoint(new m.BendPoint(0, 0));
            n.addBendPoint(new m.BendPoint(42, 4));
            n.addBendPoint(new m.BendPoint(60, 4));
          }
          beat.addNote(n);
        }
      }
    }
  });
  score.finish(s);
  return score;
}
export const guitarPro = (c: Chart) => new exporter.Gp7Exporter().export(toAlpha(c), preferences());
export function notation(c: Chart, index: number | null = null, current?: number) {
  const s = preferences(),
    isBar = current !== undefined;
  const score = toAlpha(c, s, current ?? 0, isBar ? current + 1 : bars(c));
  if (isBar) score.title = '';
  const out: string[] = [];
  const r = new rendering.ScoreRenderer(s);
  r.width = isBar ? 640 : 896;
  r.partialRenderFinished.on((e) => {
    if (typeof e.renderResult === 'string') out.push(e.renderResult);
  });
  r.renderScore(score, index === null ? array(c.tracks.length) : [index]);
  if (!out.length) throw Error('Не удалось вывести ноты.');
  return out;
}
function preflight(data: Uint8Array) {
  if (data.length > 4194304) throw Error('Файл больше 4 МБ.');
  // Check central directory sizes without inflating an imported ZIP.
  if (data[0] === 80 && data[1] === 75) {
    let total = 0,
      count = 0;
    unzipSync(data, {
      filter: (f) => {
        total += f.originalSize;
        if (total > 16777216 || ++count > 256) throw Error('Слишком большой распакованный файл.');
        return false;
      },
    });
  }
  const head = new TextDecoder().decode(data.subarray(0, 512));
  if (head.startsWith('BCFZ') && new DataView(data.buffer, data.byteOffset).getUint32(4, true) > 16777216)
    throw Error('Слишком большой файл GPX.');
  if (/<!ENTITY/i.test(head)) throw Error('Вложенные определения XML не поддерживаются.');
}
function readMark(n: m.Note): Mark {
  if (n.isDead && bodyHit(n.beat.text ?? '')) return n.beat.text as Mark;
  const w = n.beat.whammyBarPoints;
  if (w && w.length >= 3 && !w[0].value && !w.at(-1)!.value && Math.min(...w.map((v) => v.value)) === -2)
    return 'dip';
  if (n.harmonicType) {
    const h = Object.keys(partialNames).find((x) => intervalOf(x) === n.harmonicPitch);
    if (harmonic(h)) return h;
  }
  return n.isDead
    ? 'dead'
    : n.isPalmMute
      ? n.accentuated
        ? 'pmAccent'
        : 'pm'
      : n.hasBend
        ? 'bend'
        : n.isStaccato
          ? 'short'
          : n.vibrato
            ? 'vibrato'
            : n.slideOutType === m.SlideOutType.Legato
              ? 'glide'
              : n.slideOutType
                ? 'slide'
                : n.isHammerPullOrigin
                  ? 'legato'
                  : n.isLetRing
                    ? 'ring'
                    : n.accentuated
                      ? 'accent'
                      : n.beat.dynamics <= m.DynamicValue.P
                        ? 'soft'
                        : 'normal';
}
export function importAlpha(data: Uint8Array) {
  preflight(data);
  const score = importer.ScoreLoader.loadScoreFromBytes(data, preferences());
  const meter = (b: m.MasterBar) => [b.timeSignatureNumerator, b.timeSignatureDenominator].join('/');
  const first = score.masterBars[0];
  if (!first) throw Error('Нет тактов.');
  if (score.masterBars.some((b) => meter(b) !== meter(first)))
    throw Error('Переменный размер пока не поддерживается.');
  const count = score.masterBars.length,
    c = readBase(score.title, meter(first), score.tempo, count);
  let skipped = 0,
    extra = 0;
  for (const t of score.tracks) {
    const staff = t.staves.find((st) => st.tuning.length === 6) ?? t.staves[0];
    if (!staff || staff.isPercussion || c.tracks.length >= maxTracks) {
      extra++;
      continue;
    }
    const tuning =
      staff.tuning.length === 6 ? [...staff.tuning].reverse().map((n) => n + staff.capo) : undefined;
    const tr = lineFor(c, count, t.name, tuning);
    tr.mute = t.playbackInfo.isMute;
    tr.voice =
      t.playbackInfo.program === 24
        ? 'round'
        : t.playbackInfo.program === 29
          ? 'overdrive'
          : t.playbackInfo.program === 27
            ? 'bright'
            : 'plain';
    for (const bar of staff.bars)
      for (const beat of bar.voices[0]?.beats ?? []) {
        const at = bar.index * size(c) + beat.displayStart / 240;
        const previous = tr.bars[bar.index]?.at(-1);
        if (
          previous &&
          previous.at + previous.len === Math.round(beat.displayStart / 240) &&
          beat.notes.length === previous.fingers.length &&
          beat.notes.every(
            (n) => n.isTieDestination && previous.fingers.some(([w, f]) => w === 7 - n.string && f === n.fret),
          )
        ) {
          previous.len = Math.min(size(c) - previous.at, previous.len + Math.round(beat.displayDuration / 240));
          continue;
        }
        for (const n of beat.notes) {
          const wire = 7 - n.string,
            stroke = n.isLeftHandTapped
              ? 'F'
              : beat.tap
                ? 'T'
                : beat.pickStroke === m.PickStroke.Down
                  ? 'd'
                  : beat.pickStroke === m.PickStroke.Up
                    ? 'u'
                    : plucking[Number(n.rightHandFinger)];
          if (
            !insert(
              c,
              tr,
              at,
              beat.displayDuration / 240,
              n.realValue,
              readMark(n),
              tuning && n.isStringed
                ? [wire, n.harmonicType === m.HarmonicType.Natural && harmonic(readMark(n)) ? 0 : n.fret]
                : undefined,
              stroke,
              n.leftHandFinger,
            )
          )
            skipped++;
        }
      }
  }
  return complete(
    c,
    skipped,
    'Взяты первый голос каждой партии, начальный темп и сетка 1/16. Проверьте аппликатуру и приёмы.' +
      (extra ? ' Дорожек за пределами редактора · ' + extra + '.' : ''),
  );
}
