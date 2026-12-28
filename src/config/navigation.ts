import { bookById } from '../data/catalog';
import { readPath } from '../data/presentation';

export const navigation = [
  { href: '/lessons/', label: 'Уроки' },
  { href: '/books/', label: 'Книги' },
  { href: '/programs/', label: 'Программы' },
  { href: '/gear/', label: 'Оборудование' },
  { href: '/tools/', label: 'Тренажёры' },
] as const;
export const links = {
  start: '/start/',
  reader: readPath(bookById('P01')),
  lessons: '/lessons/',
};
