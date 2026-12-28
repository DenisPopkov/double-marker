import { gesturePitch } from '../music/gesture';
import { bodyHit } from '../music/body';
import { intervalOf, harmonic, touchNumber } from '../music/partials';
import { parseMidi, writeMidi, type MidiEvent } from 'midi-file';
import { note, pitch } from '../academy/model';
import { fragments, size, bars, maxTracks, signatures, type Chart, type Signature } from './model';
import { complete, readBase, insert, lineFor } from './conversion';
const chars = (x: string) => Array.from(new TextEncoder().encode(x), (b) => String.fromCharCode(b)).join('');
function readName(x: string) {
  const decoded = new TextDecoder().decode(new Uint8Array([...x].map((c) => c.charCodeAt(0))));
  return decoded.includes('�') ? x : decoded;
}
export function midi(c: Chart) {
  const [numerator, denominator] = c.meter.split('/').map(Number),
    end = bars(c) * size(c) * 120;
  const meta: MidiEvent[] = [
    { type: 'trackName', deltaTime: 0, text: chars(c.title) },
    { type: 'timeSignature', deltaTime: 0, numerator, denominator, metronome: 24, thirtyseconds: 8 },
    { type: 'setTempo', deltaTime: 0, microsecondsPerBeat: Math.round(6e7 / c.tempo) },
    { type: 'endOfTrack', deltaTime: end },
  ];
  const tracks = c.tracks.map((t, channel) => {
    const list: MidiEvent[] = [
      { type: 'trackName', text: chars(t.name), deltaTime: 0 },
      {
        type: 'programChange',
        programNumber: { plain: 25, bright: 27, overdrive: 29, round: 24 }[t.voice],
        channel,
        deltaTime: 0,
      },
    ];
    t.bars.forEach((bar, k) =>
      bar.forEach((x) => {
        if (x.fx === 'dip' || x.fx === 'vibrato') {
          // MIDI pitch bend uses the default +/-2 semitone range. All strings of the chord move together.
          const duration = (x.len * 15) / c.tempo;
          const steps = x.fx === 'dip' ? 48 : Math.ceil(duration * 96);
          for (let i = 0; i <= steps; i++) {
            const value =
              Math.round(
                gesturePitch(
                  0,
                  x.fx === 'dip' ? { kind: 'release', to: -1 } : { kind: 'vibrato', to: 0, swing: 0.22 },
                  i / steps,
                  (i * duration) / steps,
                ) * 4096,
              ) || 0;
            list.push({
              type: 'pitchBend',
              channel,
              deltaTime: (k * size(c) + x.at) * 120 + Math.round((x.len * 120 * i) / steps),
              value,
            });
          }
        }
        for (const [wire, f] of x.fingers) {
          const out = bodyHit(x.fx) ? 9 : channel,
            noteNumber = bodyHit(x.fx)
              ? { K: 36, T: 76, R: 38 }[x.fx]
              : pitch(wire, f, t.tuning) + intervalOf(x.fx),
            at = (k * size(c) + x.at) * 120;
          const velocity = Math.max(
            1,
            Math.round(
              t.level *
                (x.fx === 'accent' || x.fx === 'pmAccent'
                  ? 1.25
                  : x.fx === 'soft'
                    ? 0.49
                    : x.fx === 'dead'
                      ? 0.36
                      : 1),
            ),
          );
          list.push(
            { type: 'noteOn', deltaTime: at, noteNumber, channel: out, velocity },
            { type: 'noteOff', deltaTime: at + x.len * 120, noteNumber, channel: out, velocity: 0 },
          );
        }
      }),
    );
    list.push({ type: 'endOfTrack', deltaTime: end });
    list.sort((a, b) => a.deltaTime - b.deltaTime);
    let start = 0;
    for (const e of list) {
      const t = e.deltaTime;
      e.deltaTime -= start;
      start = t;
    }
    return list;
  });
  return Uint8Array.from(
    writeMidi({
      header: { format: 1, numTracks: tracks.length + 1, ticksPerBeat: 480 },
      tracks: [meta, ...tracks],
    }),
  );
}
export function importMidi(bytes: Uint8Array) {
  if (bytes.length > 1024 * 1024 || bytes.length < 12) throw Error('MIDI должен занимать до 1 МБ.');
  const src = parseMidi(bytes),
    ppq = src.header.ticksPerBeat;
  if (!ppq || src.header.format === 2) throw Error('Нужен MIDI 0 или 1 с долями PPQ.');
  let bpm = 0,
    meter = '',
    stop = 0,
    title = '',
    skipped = 0;
  const result: { name: string; events: { at: number; len: number; midi: number }[] }[] = [];
  for (const [id, track] of src.tracks.entries()) {
    let pos = 0,
      name = '';
    const open = new Map<number, number[]>(),
      events: { at: number; len: number; midi: number }[] = [];
    for (const x of track) {
      pos += x.deltaTime;
      if (x.type === 'setTempo' && !bpm) bpm = 6e7 / x.microsecondsPerBeat;
      if (x.type === 'timeSignature') {
        const time = x.numerator + '/' + x.denominator;
        if (meter && meter !== time) throw Error('Переменный размер пока не поддерживается.');
        meter = time;
      }
      if (x.type === 'trackName') {
        name = readName(x.text);
        if (!id) title = name;
      }
      if (x.type !== 'noteOn' && x.type !== 'noteOff') continue;
      if (x.channel === 9) continue;
      const key = x.channel * 128 + x.noteNumber;
      if (x.type === 'noteOn' && x.velocity) {
        if (!open.has(key)) open.set(key, []);
        open.get(key)!.push(pos);
      } else {
        const begin = open.get(key)?.shift();
        if (begin !== undefined)
          events.push({ at: (4 * begin) / ppq, len: ((pos - begin) * 4) / ppq, midi: x.noteNumber });
      }
    }
    stop = Math.max(stop, pos);
    if (events.length) {
      if (result.length >= maxTracks) skipped += events.length;
      else result.push({ name, events });
    }
  }
  if (!result.length) throw Error('В MIDI нет доступных партий с нотами.');
  meter ||= '4/4';
  const n = Math.ceil((stop * 4) / ppq / (signatures[meter as Signature] || 16)),
    c = readBase(title, meter, bpm, n);
  for (const x of result) {
    const t = lineFor(c, n, x.name);
    x.events.sort((a, b) => a.at - b.at || a.midi - b.midi);
    for (const e of x.events) if (!insert(c, t, e.at, e.len, e.midi)) skipped++;
  }
  return complete(
    c,
    skipped,
    'MIDI · ноты округлены до 1/16, взят начальный темп. Струны подобраны автоматически, ударные пропущены.',
  );
}
function encoded(s: string) {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
function tone(n: number, t = false) {
  const k = t ? 'tuning-' : '',
    p = note(n);
  return (
    '<' +
    k +
    'step>' +
    p[0] +
    '</' +
    k +
    'step>' +
    (p.includes('♯') ? '<' + k + 'alter>1</' + k + 'alter>' : '') +
    '<' +
    k +
    'octave>' +
    (Math.floor(n / 12) - 1) +
    '</' +
    k +
    'octave>'
  );
}
export function xml(c: Chart) {
  const [num, den] = c.meter.split('/');
  const parts = c.tracks
    .map(
      (t, j) => '<score-part id="P' + (j + 1) + '"><part-name>' + encoded(t.name) + '</part-name></score-part>',
    )
    .join('');
  const content = c.tracks
    .map((t, j) => {
      const tuning = t.tuning
        .map((n, i) => '<staff-tuning line="' + (i + 1) + '">' + tone(n, true) + '</staff-tuning>')
        .join('');
      const head =
        '<attributes><divisions>4</divisions><time><beats>' +
        num +
        '</beats><beat-type>' +
        den +
        '</beat-type></time><clef><sign>TAB</sign><line>5</line></clef><staff-details><staff-lines>6</staff-lines>' +
        tuning +
        '</staff-details></attributes><direction><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>' +
        c.tempo +
        '</per-minute></metronome></direction-type><sound tempo="' +
        c.tempo +
        '"/></direction>';
      const body = t.bars
        .map((bar, k) => {
          const line = fragments(bar, size(c))
            .map(({ cell: x, unit, duration, dot, tieIn, tieOut }) => {
              const type = (
                { 1: 'whole', 2: 'half', 4: 'quarter', 8: 'eighth', 16: '16th' } as Record<number, string>
              )[duration];
              const tie = (name: string) =>
                (tieIn ? '<' + name + ' type="stop"/>' : '') + (tieOut ? '<' + name + ' type="start"/>' : '');
              const time =
                '<duration>' +
                unit +
                '</duration>' +
                tie('tie') +
                '<voice>1</voice><type>' +
                type +
                '</type>' +
                (dot ? '<dot/>' : '');
              if (!x) return '<note><rest/>' + time + '</note>';
              const pick =
                !x.stroke || tieIn
                  ? ''
                  : x.stroke === 'T' || x.stroke === 'F'
                    ? '<tap>' + x.stroke + '</tap>'
                    : x.stroke === 'd'
                      ? '<down-bow/>'
                      : x.stroke === 'u'
                        ? '<up-bow/>'
                        : '<pluck>' + x.stroke + '</pluck>';
              if (bodyHit(x.fx))
                return (
                  '<note><unpitched><display-step>' +
                  (x.fx === 'K' ? 'F' : x.fx === 'R' ? 'C' : 'G') +
                  '</display-step><display-octave>' +
                  (x.fx === 'K' ? 4 : 5) +
                  '</display-octave></unpitched>' +
                  time +
                  '<notehead>x</notehead><notations><technical><other-technical>' +
                  x.fx +
                  '</other-technical></technical></notations></note>'
                );
              const tech =
                x.fx === 'bend'
                  ? '<bend><bend-alter>2</bend-alter></bend>'
                  : x.fx === 'normal' || harmonic(x.fx)
                    ? ''
                    : '<other-technical>' + (x.fx === 'pmAccent' ? 'pm' : x.fx) + '</other-technical>';
              const art =
                x.fx === 'soft'
                  ? '<dynamics><p/></dynamics>'
                  : x.fx === 'accent' || x.fx === 'pmAccent'
                    ? '<articulations><accent/></articulations>'
                    : x.fx === 'short'
                      ? '<articulations><staccato/></articulations>'
                      : '';
              return x.fingers
                .map(
                  ([w, f], i) =>
                    '<note>' +
                    (i ? '<chord/>' : '') +
                    '<pitch>' +
                    tone(pitch(w, f, t.tuning) + intervalOf(x.fx)) +
                    '</pitch>' +
                    time +
                    '<notations>' +
                    tie('tied') +
                    '<technical>' +
                    (harmonic(x.fx)
                      ? '<harmonic>' +
                        (f ? '<artificial/>' : '<natural/>') +
                        '<sounding-pitch/></harmonic><other-technical>' +
                        x.fx +
                        ' @ ' +
                        touchNumber(f, x.fx) +
                        '</other-technical>'
                      : '') +
                    (!tieIn && x.left?.[w] ? '<fingering>' + x.left[w] + '</fingering>' : '') +
                    '<string>' +
                    w +
                    '</string><fret>' +
                    f +
                    '</fret>' +
                    pick +
                    tech +
                    '</technical>' +
                    art +
                    '</notations></note>',
                )
                .join('');
            })
            .join('');
          return '<measure number="' + (k + 1) + '">' + (!k ? head : '') + line + '</measure>';
        })
        .join('');
      return '<part id="P' + (j + 1) + '">' + body + '</part>';
    })
    .join('');
  return new TextEncoder().encode(
    '<?xml version="1.0" encoding="UTF-8"?>\n<score-partwise version="4.0"><work><work-title>' +
      encoded(c.title) +
      '</work-title></work><part-list>' +
      parts +
      '</part-list>' +
      content +
      '</score-partwise>',
  );
}
