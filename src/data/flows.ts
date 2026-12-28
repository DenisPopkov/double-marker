import { firstSteps, lessons, lessonById } from './lessons';
import { packs, packFlow, packPath, topicPacks } from './packs';
import { paths } from './paths';
import { topicPath, two } from './topics';

// Build-time only. Both neighbours in an article and the library's resume
// link use this order. Only the ordered identifiers are needed in the library.
export const lessonFlows = [
  { key: 'all', label: 'Все уроки', url: '/lessons/', items: lessons },
  ...topicPacks.map(({ topic, items }) => ({
    key: topic!.id,
    label: topic!.title,
    url: topicPath(topic!),
    items,
  })),
  ...packs.map((pack) => ({
    key: packFlow(pack),
    label: 'Набор «' + pack.title + '»',
    url: packPath(pack),
    items: pack.items,
  })),
  { key: 'start', label: 'Первые шаги', url: '/#begin', items: firstSteps },
  ...paths.map((path) => ({
    key: 'route-' + path.slug,
    label: path.subtitle,
    url: '/learn/' + path.slug + '/',
    items: path.steps.map((step) => lessonById(step.lessonId)),
  })),
];

export const flowOrders = lessonFlows.slice(1).map(({ key, items }) => ({ key, ids: items.map((l) => l.id) }));

export function neighbours(id: string) {
  return lessonFlows
    .filter((flow) => flow.items.some((l) => l.id === id))
    .map((flow) => {
      const index = flow.items.findIndex((l) => l.id === id);
      function item(n: number) {
        const match = flow.items[n];
        return match
          ? { title: match.title, href: match.href + (flow.key === 'all' ? '' : '?via=' + flow.key) }
          : null;
      }
      return {
        key: flow.key,
        label: flow.label,
        url: flow.url,
        position: two(index + 1) + ' / ' + two(flow.items.length),
        prev: item(index - 1),
        next: item(index + 1),
      };
    });
}
