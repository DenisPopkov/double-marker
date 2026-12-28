import { bookById, type BookId } from '../../data/catalog';
import { readPath } from '../../data/presentation';
import { code, directory } from './directory';
export function chapterLinks(n: number) {
  return directory[n - 1][0].map(([volume, chapter]) => {
    const id = code(volume) as BookId;
    const b = bookById(id);
    const name = b.contents[chapter - 1];
    const page = b.facts?.starts?.[chapter - 1];
    if (!page || !name) throw Error('Проверьте указатель P100 → ' + id + '.' + chapter);
    return { id, chapter, name, title: b.title, page, href: readPath(b) + '?chapter=' + chapter };
  });
}
