import { dictionary } from '../glossary';
import { sections } from './groups';

const short = new Map(dictionary.map((term) => [term.name, term]));
export const glossary = Object.entries(sections).flatMap(([section, articles]) =>
  articles.map(([id, name, aliases, chapter, see, example, definition]) => {
    const hint = short.get(name);
    const brief = definition ?? hint?.brief;
    if (!brief) throw new Error('Нет определения для ' + id);
    return {
      id,
      section,
      name,
      aliases,
      chapter,
      related: see.split(' '),
      example,
      brief,
      sound: hint && { notes: hint.notes, listen: hint.listen, tone: hint.tone },
    };
  }),
);
