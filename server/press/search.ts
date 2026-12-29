import { atlasDirectory } from './books/atlas';
import { findCards } from './atlas-query';
export function searchCards(input: Parameters<typeof findCards>[1]) {
  return findCards(atlasDirectory, input);
}
