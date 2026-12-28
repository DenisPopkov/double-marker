import { topics, levels, two, type Topic, type TopicId } from './topics';
import { lessons, forTopic, type Lesson } from './lessons';
import type { Level } from './lessons/schema';

export type Pack = {
  id: string;
  kind: 'topic' | 'level';
  number: string;
  name: string;
  title: string;
  description: string;
  tint: string;
  illustration: string;
  items: Lesson[];
  topic?: Topic;
  level?: Level;
};
export const topicPacks: Pack[] = topics.map((topic, i) => ({
  id: topic.id,
  kind: 'topic',
  number: 'Т' + two(i + 1),
  name: topic.short,
  title: topic.title,
  description: topic.description,
  tint: topic.tint,
  illustration: '/assets/etch-' + topic.id + '.webp',
  items: forTopic(topic),
  topic,
}));
const series = [
  {
    name: 'С нуля',
    tint: '#fcdb1c',
    illustration: 'etch-hands',
    description:
      'Если вы впервые берёте гитару в руки. Пройдите путь от первого щипка и посадки до настройки, простых табов и подключения к комбику.',
  },
  {
    name: 'Практика',
    tint: '#ff8865',
    illustration: 'etch-tape',
    description:
      'Если открытые струны уже знакомы. Научитесь глушить лишние звуки, играть в ритме и менять аккорды. Поработайте с тембром гитары.',
  },
  {
    name: 'Уверенно',
    tint: '#92ddd6',
    illustration: 'etch-broadcast',
    description:
      'Если вы играете аккордами и держите темп. Разберите свинг и синкопу, обращения аккордов и работу эффектов в цепи сигнала.',
  },
  {
    name: 'Глубже',
    tint: '#ff89b7',
    illustration: 'etch-harmony',
    description:
      'Если вы уже слышите функции аккордов и уверенно пользуетесь усилителем. Изучите необычные гармонические ходы и тонкости работы со звуком.',
  },
];
export const levelPacks: Pack[] = series.map((design, i) => {
  const level = i as Level;
  const items = lessons.filter((lesson) => lesson.level === level);
  return {
    id: 'level-' + i,
    kind: 'level',
    number: 'У' + two(i + 1),
    level,
    title: levels[level],
    name: design.name,
    description: design.description,
    tint: design.tint,
    illustration: '/assets/' + design.illustration + '.webp',
    items,
  };
});
export const packs = [...topicPacks, ...levelPacks];
export function packByTopic(id: TopicId) {
  return topicPacks.find((p) => p.id === id)!;
}
export const packPath = (p: Pack) => '/packs/' + p.id + '/';
export const packPdf = (p: Pack) => '/api/editions/' + p.id + '/file';
export const packType = (p: Pack) => (p.kind === 'level' ? 'По уровню' : 'По теме');

export const workbookTocPages = (count: number) => Math.ceil(count / 21);
export const workbookRevision = 2;
export const pagesPerLesson = 3;
export const workbookStart = (count: number, index: number) =>
  2 + workbookTocPages(count) + pagesPerLesson * index;
export const workbookPages = (p: Pack) => workbookStart(p.items.length, p.items.length) - 1;
export const packFlow = (p: Pack) => (p.kind === 'level' ? p.id : 'pack-' + p.id);
