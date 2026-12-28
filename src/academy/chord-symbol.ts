// Shared by the online atlas and the offline editions. Normalise
// the pitch spelling only after distinguishing CM7 from Cm7.
const pitchNames: Record<string, string> = {
  'b#': 'c',
  cb: 'b',
  'c#': 'db',
  'd#': 'eb',
  gb: 'f#',
  'g#': 'ab',
  'a#': 'bb',
  fb: 'e',
  'e#': 'f',
};
const solfege: Record<string, string> = { до: 'C', ре: 'D', ми: 'E', фа: 'F', соль: 'G', ля: 'A', си: 'B' };
export function simplify(s: string) {
  const raw = s
    .trim()
    .normalize('NFC')
    .replace(/^(до|ре|ми|фа|соль|ля|си)/i, (n) => solfege[n.toLowerCase()])
    .replace(/[\s-]*(?:диез|♯)/gi, '#')
    .replace(/[\s-]*(?:бемоль|♭)/gi, 'b')
    .replace(/минор/gi, 'm')
    .replace(/мажор$/i, '')
    .replace(/мажор/gi, 'maj')
    .replaceAll('−', 'm')
    .replaceAll(/\s/g, '')
    .replace(/^(?:([A-Ga-g][#b]?))M(7|9|13)$/, '$1maj$2')
    .toLowerCase();
  return raw.replace(/^([a-g][b#]?)/, (name) => pitchNames[name] ?? name);
}
