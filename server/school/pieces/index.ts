import {extended} from './arrange';
import { unplugged } from './unplugged';
import { grooves } from './grooves';
import { electric } from './electric';
import { checkPiece, genres } from '../../../src/school/band/spec';
export const pieces = [...unplugged, ...grooves, ...electric,...extended].map(checkPiece);
if (
  new Set(pieces.map((p) => p.id)).size !== pieces.length ||
  new Set(pieces.map((p) => p.title)).size !== pieces.length ||
  genres.some((style) => pieces.filter((p) => p.style === style).length !== 25)
)
  throw Error('Неполный репертуар группы');
