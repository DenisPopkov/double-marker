// A listening pass in the reader. The printed reference stays available in the book.
const trials: Record<string, string[]> = {
  p29: ['2.1', '7.1', '9.2', '14.2'],
  p30: ['3.2', '5.4', '9.3', '13.2'],
  p31: ['2.4', '7.2', '13.4', '20.1'],
  p32: ['5.2', '9.4', '11.3', '13.2'],
  p33: ['19.3', '21.3', '22.1', '22.2'],
  p34: ['2.2', '5.1', '11.4', '14.1'],
  p35: ['3.4', '8.3', '11.4', '20.2'],
};
export function earFirst(id: string, chapter: number, page: number) {
  return trials[id]?.includes(chapter + '.' + page);
}
