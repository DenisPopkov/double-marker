import { formatPitchClass, readPitchClass, type Accidental } from './guitar';
import { wrap } from './theory';
export function transposeCapo(root: string, fret: number, reverse = false, spelling: Accidental = 'sharp') {
  const pc = readPitchClass(root);
  if (pc === undefined || !Number.isInteger(fret) || fret < 0 || fret > 12) throw new RangeError('Capo');
  return formatPitchClass(wrap(pc + (reverse ? -fret : fret)), 'latin', spelling);
}
export function capoFret(shape: string, sounding: string) {
  const a = readPitchClass(shape),
    b = readPitchClass(sounding);
  if (a === undefined || b === undefined) throw new RangeError('Pitch');
  return wrap(b - a);
}
