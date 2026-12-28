import { handPhotos, handVideos } from '../../src/school/hand-photos';
import type { PictureSet } from '../../src/school/HandView';
const photos: Record<string, number[]> = {
  'hands-01': [0, 1, 3, 4],
  'hands-02': [0, 4],
  'hands-04': [2, 3, 4],
  'hands-05': [1, 2],
  'hands-06': [3, 2],
  'hands-07': [4, 5],
  'hands-08': [4, 5, 6],
  'hands-09': [2, 3],
  'hands-10': [1, 2, 3],
  'notes-04': [4, 5],
  'notes-05': [5, 6, 7],
  'p01-1': [0, 1, 3, 4],
  'p01-2': [2, 4],
  'p02-1': [1, 2],
  'p06-1': [5, 6],
  'p07-1': [1, 2],
  'p09-1': [5, 6, 7],
  'p10-1': [5, 7],
  'p12-1': [6, 7],
  'p18-1': [2, 3],
  'p19-1': [2, 4],
  'p20-1': [5, 6, 7],
  'p21-1': [0, 1, 3, 4],
  'p22-1': [1, 4],
  'p23-1': [1, 3],
};
export function photosFor(key: string): PictureSet | undefined {
  const ids = photos[key];
  if (!ids) return;
  const videos = handVideos.filter((v) =>
    v.topic === 'pick'
      ? ids.some((i) => i === 1 || i === 2)
      : v.topic === 'chord'
        ? ids.some((i) => i >= 5)
        : ids.includes(3),
  );
  return { photos: ids.map((i) => handPhotos[i]), videos };
}
