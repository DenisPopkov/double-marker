/** Fret numbers are relative to the nut or the stopped note. Offsets identify the
 * first node. The score rounds pitches, while the audio keeps the exact ratio. */
export const partialNames = {
  h2: 'Флажолет · ½ (12)',
  h3: 'Флажолет · ⅓ (7)',
  h4: 'Флажолет · ¼ (5)',
  h5: 'Флажолет · ⅕ (3,86)',
  h6: 'Флажолет · ⅙ (3,16)',
  h7: 'Флажолет · ⅐ (2,67)',
} as const;
export type PartialMark = keyof typeof partialNames;
export function harmonic(m: string | undefined): m is PartialMark {
  return !!m && Object.hasOwn(partialNames, m);
}
export const orderOf = (m: PartialMark) => Number(m.slice(1));
export const nodeOffset = (m: PartialMark) => -12 * Math.log2(1 - 1 / orderOf(m));
export const intervalOf = (m?: string) => (harmonic(m) ? Math.round(12 * Math.log2(orderOf(m))) : 0);
export const centsOf = (m: PartialMark) => 1200 * Math.log2(orderOf(m)) - 100 * intervalOf(m);
export const touchNumber = (f: number, m: PartialMark) =>
  Number((f + nodeOffset(m)).toFixed(orderOf(m) > 4 ? 2 : 0));
export function tabPoint(f: number, m?: string) {
  return harmonic(m) ? (f || '') + '◇' + String(touchNumber(f, m)).replace('.', ',') : String(f);
}
export function explainTouch(f: number, m: PartialMark) {
  return (
    (f ? 'прижим на ладу ' + f : 'открытая') +
    ', флажолет с касанием у лада ' +
    String(touchNumber(f, m)).replace('.', ',')
  );
}
