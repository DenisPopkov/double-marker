import workbooks from '../../data/left-workbooks.json' with { type: 'json' };
import sizes from '../../data/left-editions.json' with { type: 'json' };

export function leftFiles(id: string) {
  if (Object.hasOwn(workbooks, id)) return [(workbooks as Record<string, number>)[id]];
  return Object.hasOwn(sizes, id) ? (sizes as Record<string, number[]>)[id] : undefined;
}
export function editionFile(id: string, left: boolean, print = false) {
  const base = '/api/editions/' + id + '/';
  return (
    base +
    (left && leftFiles(id)?.[Number(print)]
      ? print
        ? 'left-print.pdf'
        : 'left.pdf'
      : print
        ? 'print.pdf'
        : 'file')
  );
}
