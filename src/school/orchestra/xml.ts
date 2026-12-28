import { desks, players, named, title, type Desk, type Lines, type VoiceNote } from './parts';
function attributes(id: Desk) {
  const { shift } = players[id];
  const key = id === 'clarinet' ? 2 : id === 'horn' ? 1 : 0;
  const clef = id === 'cello' ? '<sign>F</sign><line>4</line>' : '<sign>G</sign><line>2</line>';
  const transpose = shift
    ? '<transpose><diatonic>' +
      (id === 'clarinet' ? -1 : id === 'horn' ? -4 : 0) +
      '</diatonic><chromatic>' +
      (-shift % 12) +
      '</chromatic>' +
      (shift === 12 ? '<octave-change>-1</octave-change>' : '') +
      '</transpose>'
    : '';
  return (
    '<attributes><divisions>4</divisions><key><fifths>' +
    key +
    '</fifths><mode>major</mode></key><time><beats>4</beats><beat-type>4</beat-type></time><clef>' +
    clef +
    '</clef>' +
    transpose +
    '</attributes>'
  );
}
const types: Record<number, string> = { 2: 'eighth', 4: 'quarter', 8: 'half', 16: 'whole' };
function cell(id: Desk, len: number, n?: VoiceNote) {
  if (!types[len]) throw Error('Длительность не укладывается в нотную сетку');
  const name = n ? named(n.pitch, id, true) : '';
  const point = n
    ? '<pitch><step>' +
      name[0] +
      '</step>' +
      (name.includes('♯') ? '<alter>1</alter>' : '') +
      '<octave>' +
      name.at(-1) +
      '</octave></pitch>'
    : len === 16
      ? '<rest measure="yes"/>'
      : '<rest/>';
  const beam = len === 2 ? '<beam number="1">' + ((n?.at ?? 0) % 4 === 0 ? 'begin' : 'end') + '</beam>' : '';
  return (
    '<note>' +
    point +
    '<duration>' +
    len +
    '</duration><type>' +
    types[len] +
    '</type>' +
    beam +
    (n?.accent ? '<notations><articulations><accent/></articulations></notations>' : '') +
    '</note>'
  );
}
function bar(id: Desk, notes: VoiceNote[]) {
  let at = 0,
    xml = '';
  for (const n of notes) {
    if (n.at > at) xml += cell(id, n.at - at);
    xml += cell(id, n.length, n);
    at = n.at + n.length;
  }
  if (at < 16) xml += cell(id, 16 - at);
  return xml;
}
const marking =
  '<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>96</per-minute></metronome></direction-type><sound tempo="96"/></direction>';
const titleBlock =
  '<work><work-title>' +
  title +
  '</work-title></work><identification><creator type="composer">Двойная метка</creator></identification>';
/** All staff notes are written pitches. MusicXML transpose converts from written to sounding. */
export function musicXML(parts: Lines, only?: Desk) {
  const include = only ? [only] : desks;
  const identifier = (d: Desk) => 'P' + (desks.indexOf(d) + 1);
  const list = include
    .map((d) => {
      const id = identifier(d),
        p = players[d];
      return (
        '<score-part id="' +
        id +
        '"><part-name>' +
        p.name +
        '</part-name><part-abbreviation>' +
        p.short +
        '</part-abbreviation><score-instrument id="' +
        id +
        '-I"><instrument-name>' +
        p.name +
        '</instrument-name></score-instrument><midi-instrument id="' +
        id +
        '-I"><midi-channel>' +
        (desks.indexOf(d) + 1) +
        '</midi-channel><midi-program>' +
        p.program +
        '</midi-program></midi-instrument></score-part>'
      );
    })
    .join('');
  const music = include
    .map(
      (d, j) =>
        '<part id="' +
        identifier(d) +
        '">' +
        parts[d]
          .map(
            (m, k) =>
              '<measure number="' +
              (k + 1) +
              '">' +
              (k ? '' : attributes(d) + (j ? '' : marking)) +
              bar(d, m) +
              (k === 7 ? '<barline location="right"><bar-style>light-heavy</bar-style></barline>' : '') +
              '</measure>',
          )
          .join('') +
        '</part>',
    )
    .join('');
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<score-partwise version="4.0">' +
    titleBlock +
    '<part-list>' +
    list +
    '</part-list>' +
    music +
    '</score-partwise>\n'
  );
}
export const xmlName = (id?: Desk) => 'Tram-' + (id ?? 'score') + '.musicxml';
export function allParts(data: Lines) {
  return [undefined, ...desks].map((id) => [xmlName(id), musicXML(data, id)] as const);
}
