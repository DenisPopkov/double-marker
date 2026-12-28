import type { Match } from '../results';
import type { Term } from '../notebook-model';
export type ChapterRef = { book: string; chapter: number };
export type Guide = ChapterRef & {
  title: string;
  name: string;
  page: number;
  href: string;
  paper: string;
  marked: string;
  detail: string;
  example: string;
  pitches: number[];
};
export type Card = {
  guide?: Guide;
  issue?: string;
  paper?: string;
  title: string;
  source: string;
  href: string;
  body: string;
  example?: string;
  exercise: string;
  check: string;
  practice: string;
  term?: Term;
  context?: ChapterRef;
  next?: ChapterRef;
};
export type Answer = {
  card?: Card;
  also: Match[];
};
export const prompts = [
  'Как держать гитару?',
  'Из чего состоит гитара?',
  'Что такое звук?',
  'Как настроить гитару?',
  'Как держать медиатор?',
  'Что значит ноль в табах?',
  'Как извлечь звук из гитары?',
  'Почему дребезжит струна?',
  'Что такое октава?',
  'Как не сбиваться с ритма?',
];
