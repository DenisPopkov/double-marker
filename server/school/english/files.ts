import type { ProgramId } from '../../../src/data/english-programs';
import { workById } from '../../press';
import { cycleFor, lessonChart } from '../score-books';
import { exportIR, preset } from '../../../src/school/impulses/bank';
import { pcmWav } from '../../../src/school/practice/recording';
import { stem, wave, shots } from '../../../src/school/film/signal';
import { assembleTakes, parts, takeFile, encode24 } from '../../../src/school/session/takes';
import { desks, assemble, players, title as tram } from '../../../src/school/orchestra/parts';
import { chamber, mix } from '../../../src/school/orchestra/sound';
import { allParts } from '../../../src/school/orchestra/xml';
import { partsFor, roles, studioParts, sum } from '../../../src/school/pocket/desk';
import { xml } from '../../../src/score/interchange';
import { size, type Chart } from '../../../src/score/model';
import { pitch } from '../../../src/academy/model';
import { phraseBuffer } from '../../../src/music/sequence';
import { makeReading, practiceAudio } from '../../../src/school/reading/phrase';
export type StudyAsset = {
  file: string;
  title: string;
  url: string;
  kind: 'listen' | 'score' | 'ir' | 'video';
};
export const filmEvents = shots.map(([frame], i) => ({
  frame,
  title: [
    'Blue hour at the pier',
    'The boat appears',
    'A cabin light comes on',
    'The tower window',
    'A shadow moves',
    'The lamp behind the shutters',
    'The boat draws near',
    'The shutters open',
    'The lighthouse over the water',
    'The beacon lights up',
    'The boat enters the beam',
    'Cut to black',
  ][i],
}));
export const sightReading = [0, 1, 2].map((level) => ({
  name: ['Landmarks', 'Changing strings', 'Accidentals'][level],
  bars: makeReading([5021, 4402, 5115][level], level, '4/4'),
  file: 'Reading-' + (level + 1) + '.wav',
}));
const subjects: [ProgramId, number, string][] = [
  ['pick-set', 60, 'Shifting Light'],
  ['independent-set', 65, 'The last tap'],
  ['color-set', 67, 'Ripples'],
  ['space-set', 74, 'Ebb tide'],
  ['odd-set', 77, 'Moving gate'],
  ['cinema-set', 78, 'Signal at the Pier'],
  ['chain-set', 82, 'A seat in the hall'],
  ['microphone-set', 87, 'Second room'],
  ['switch-set', 98, 'Solo cue'],
  ['take-set', 89, 'Rain Band'],
  ['jazz-set', 94, 'Steps outside the club'],
  ['trio-set', 97, 'Third Exit'],
  ['concert-set', 100, 'Return Address'],
];
function chart(id: number) {
  const c = cycleFor(workById('p' + id)!, id === 100 ? 33 : 18);
  if (!c) throw Error('Missing score p' + id);
  return structuredClone(c);
}
// Use the two prepared classroom parts. Keep the whole time window, including the final rest.
function playChart(c: Chart, on: number[]) {
  const step = 15 / c.tempo,
    bar = size(c);
  const events = on.flatMap((j) =>
    c.tracks[j].bars.flatMap((cells, k) =>
      cells.map((x) => ({
        start: (k * bar + x.at) * step,
        length: x.len * step,
        notes: x.fingers.map(([s, f]) => pitch(s, f, c.tracks[j].tuning)),
        level: (j ? 0.48 : 0.7) * (x.fx === 'accent' ? 1.25 : x.fx === 'soft' ? 0.68 : 1),
      })),
    ),
  );
  return pcmWav({ samples: phraseBuffer(events, bar * step * c.tracks[0].bars.length), rate: 24000 });
}
const instruments = {
  flute: ['Flute', 'Fl.'],
  clarinet: ['B♭ clarinet', 'Cl.'],
  horn: ['Horn in F', 'Hn.'],
  violin: ['Violin', 'Vln.'],
  guitar: ['Guitar', 'Gtr.'],
  cello: ['Cello', 'Vc.'],
};
export function makeMaterials() {
  const byCourse = new Map<ProgramId, StudyAsset[]>(),
    files = new Map<string, Blob>();
  function add(
    id: ProgramId,
    file: string,
    title: string,
    data: Blob | string,
    kind: StudyAsset['kind'] = 'listen',
  ) {
    if (files.has(file) || !/^[a-zA-Z0-9_-]+\.(musicxml|wav)$/.test(file))
      throw Error('Duplicate or invalid file ' + file);
    const blob =
      typeof data === 'string' ? new Blob([data], { type: 'application/vnd.recordare.musicxml+xml' }) : data;
    files.set(file, blob);
    if (!byCourse.has(id)) byCourse.set(id, []);
    byCourse.get(id)!.push({ title, kind, url: '/en/practice/' + file, file });
  }
  const music = (id: ProgramId, file: string, title: string, value: string) => {
    if (/[а-яё]/i.test(value)) throw Error('Untranslated score ' + file);
    add(id, file, title, value, 'score');
  };
  for (const [id, n, title] of subjects) {
    const c = chart(n);
    c.title = title;
    c.tracks[0].name = n === 65 ? 'Treble and percussion' : 'Guitar';
    c.tracks[1].name = n === 97 ? 'Bass' : n === 65 ? 'Bass strings' : 'Accompaniment';
    music(id, 'Study-' + n + '.musicxml', title, new TextDecoder().decode(xml(c)));
    if (n === 100 || n === 94) {
      add(id, 'Study-' + n + '-mix.wav', title + ' · full study', playChart(c, [0, 1]));
      add(id, 'Study-' + n + '-backing.wav', 'Backing only', playChart(c, [1]));
    }
  }
  const cinema = 'cinema-set';
  byCourse
    .get(cinema)!
    .unshift({ url: '/films/signal.mp4', file: 'signal.mp4', title: 'Silent picture · 24 fps', kind: 'video' });
  const theme = stem(chart(78), 0),
    bed = stem(chart(78), 1);
  add(cinema, 'Signal-Theme.wav', 'Theme', wave(theme));
  add(cinema, 'Signal-Bed.wav', 'Bed', wave(bed));
  add(cinema, 'Signal-Mix.wav', 'Mix', wave(theme.map((n, i) => n + bed[i])));
  const rain = assembleTakes(chart(89));
  for (const k of parts)
    add(
      'take-set',
      takeFile(k),
      k + ' · ' + { DI: 'Direct guitar', AMP: 'Amp sound', BED: 'Backing', REF: 'Reference mix' }[k],
      new Blob([encode24(rain[k])], { type: 'audio/wav' }),
    );
  const lines = assemble(chart(91));
  for (const [file, score] of allParts(lines)) {
    const desk = desks.find((d) => file === 'Tram-' + d + '.musicxml');
    let english = score.replaceAll(tram, 'Tram on the Bridge').replaceAll('Двойная метка', 'Double Marker');
    for (const k of desks) {
      const p = players[k];
      english = english
        .replaceAll('>' + p.name + '<', '>' + instruments[k][0] + '<')
        .replaceAll('>' + p.short + '<', '>' + instruments[k][1] + '<');
    }
    music('voices-set', file, desk ? instruments[desk][0] : 'Tram on the Bridge · score', english);
  }
  const ens = chamber(lines);
  add('voices-set', 'Tram-mix.wav', 'Ensemble', pcmWav(mix(ens)));
  for (const k of desks) add('voices-set', 'Tram-' + k + '.wav', instruments[k][0], pcmWav(mix(ens, [k])));
  for (const i of [0, 2]) {
    const ir = preset(0, i);
    add(
      'microphone-set',
      'Filter-' + ir.value + '.wav',
      ir.value + ' Hz · 48 kHz, 200 ms',
      pcmWav(exportIR(ir.h, 200)),
      'ir',
    );
  }
  const trio = chart(97),
    bus = studioParts(partsFor(trio, 18, 3), trio.tempo, 0);
  const labels = { kick: 'Kick', snare: 'Snare', hat: 'Hi-hat', bass: 'Bass', guitar: 'Guitar' };
  add('trio-set', 'Third-Exit-mix.wav', 'Third Exit · full trio', pcmWav(sum(bus, roles)));
  add(
    'trio-set',
    'Third-Exit-backing.wav',
    'Without guitar',
    pcmWav(
      sum(
        bus,
        roles.filter((k) => k !== 'guitar'),
      ),
    ),
  );
  for (const k of roles) add('trio-set', 'Third-Exit-' + k + '.wav', labels[k], pcmWav(sum(bus, [k])));
  const chart16 = lessonChart(workById('p97')!, 16)!;
  for (const ms of [0, 40]) {
    const segment = partsFor(chart16, 16, 2);
    const shifted = studioParts(segment, chart16.tempo, ms);
    add(
      'trio-set',
      'Bass-' + ms + '.wav',
      ms ? 'Bass 40 ms later' : 'Bass on the grid',
      pcmWav(sum(shifted, ['kick', 'bass'])),
    );
  }
  for (const row of sightReading)
    add(
      'sight-set',
      row.file,
      row.name + ' · 64 BPM',
      pcmWav({ rate: 24000, samples: practiceAudio(row.bars, 64, 24000, true) }),
    );
  return { files, byCourse };
}
let bank: ReturnType<typeof makeMaterials> | undefined;
export const materials = () => (bank ??= makeMaterials());
