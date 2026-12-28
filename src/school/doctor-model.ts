import type { PictureSet } from './HandView';
export type DoctorIndexItem = {
  id: string;
  title: string;
  tags: string[];
};

export const doctorGroups = [
  'Первые звуки',
  'Техника',
  'Аккорды',
  'Ритм',
  'Слух и строй',
  'Оборудование',
  'Эффекты',
  'Запись',
] as const;
export type DoctorGroup = (typeof doctorGroups)[number];
export type DoctorLink = { title: string; href: string };
export type DoctorCard = DoctorIndexItem & {
  group: DoctorGroup;
  sound: boolean;
  sources: DoctorLink[];
};
export type DoctorEnd = {
  kind: 'end';
  title: string;
  action: string;
  check: string;
};
export type DoctorChoice = { label: string; next: DoctorStep | DoctorEnd };
export type DoctorStep = {
  kind: 'step';
  instruction: string;
  ask: string;
  choices: [DoctorChoice, DoctorChoice];
};
export type DoctorTrack = { label: string; url: string; seconds: number; envelope: number[] };
export type DoctorSession = {
  id: string;
  first: DoctorStep;
  warning?: string;
  hands?: PictureSet;
  reference?: DoctorLink;
  audio?: { tip: string; tracks: [DoctorTrack, DoctorTrack] };
};

const tokens = (s: string) =>
  s
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[^a-zа-я0-9]+/gu, ' ')
    .trim()
    .split(/\s+/);
const skip = new Set([
  'или',
  'как',
  'мой',
  'моя',
  'очень',
  'почему',
  'если',
  'при',
  'есть',
  'меня',
  'моей',
  'когда',
  'все',
  'для',
  'гитара',
  'гитаре',
  'гитары',
  'струна',
  'струны',
  'звук',
]);
const stem = (s: string) =>
  s.replace(
    /(иться|ается|ятся|ится|ает|яет|ют|ут|ый|ий|ое|ые|ие|ой|ая|яя|ую|ли|ла|ов|ам|ах|ит|ат|ям|ется|ю|я|а|е|и|ы|о|ь|у)$/u,
    '',
  );
export function doctorMatches(issue: Pick<DoctorCard, 'title' | 'group' | 'tags'>, query: string) {
  const search = tokens(query.trim().slice(0, 120)).filter((x) => x.length >= 2);
  if (!search.length) return true;
  const filtered = search.filter((x) => !skip.has(x) && x !== 'не' && x !== 'на' && x !== 'со');
  const words = tokens([issue.title, issue.group, ...issue.tags].join(' '));
  return (filtered.length ? filtered : search).every((q) => {
    const prefix = q.length >= 5 ? stem(q) : q;
    return words.some((w) => w.startsWith(prefix));
  });
}
