import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { brand } from './brand';
const env = { ...(existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {}), ...process.env };
const url = new URL(env.PUBLIC_SITE_URL || 'http://localhost:4321');
if (!['http:', 'https:'].includes(url.protocol) || url.href !== url.origin + '/')
  throw Error('PUBLIC_SITE_URL должен указывать на корень сайта без параметров.');
export const origin = url.origin + (env.PUBLIC_PAGES_BASE || '');
export const allowRobots =
  env.SEARCH_INDEXABLE === 'true' &&
  url.protocol === 'https:' &&
  !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
  !url.hostname.endsWith('.local');
export const privateSections = ['library', 'school', 'search', 'admin', 'api', 'private', '404.html', '404'];
export const canIndex = (path: string) =>
  !privateSections.some((section) => path === '/' + section || path.startsWith('/' + section + '/'));
const groups: Record<string, string> = {
  books: 'Издания',
  packs: 'Рабочие тетради',
  topics: 'Темы',
  lessons: 'Уроки',
  tools: 'Тренажёры',
  learn: 'Обучение',
  guides: 'Вопросы гитаристов',
  legal: 'Документы',
  programs: 'Программы',
  read: 'Читать онлайн',
  theory: 'Справочник гитариста',
  downloads: 'Скачать материалы',
};
export const canonicalPath = (path: string) =>
  path === '/404' || path === '/404/'
    ? '/404.html'
    : path.endsWith('/') || path.endsWith('.html')
      ? path
      : path + '/';
export function meta(raw: string, title: string, description: string, language = 'ru') {
  const path = canonicalPath(raw);
  const [, group, slug] = path.split('/');
  const url = origin + path;
  const lang = language === 'ru' ? 'ru-RU' : 'en';
  const org = {
    '@type': 'Organization',
    '@id': origin + '/#publisher',
    name: brand.name,
    url: origin + '/',
    logo: origin + '/mark.svg',
  };
  const publisher = { '@id': org['@id'] };
  const site = {
    '@type': 'WebSite',
    '@id': origin + '/#site',
    name: brand.name,
    url: origin + '/',
    publisher,
    inLanguage: 'ru-RU',
  };
  const reading = ['lessons', 'read', 'guides', 'chords', 'scales', 'notes', 'theory'].includes(group) && slug;
  const book = ['books', 'packs'].includes(group) && slug;
  const englishPrograms = group === 'en' && slug === 'programs';
  const program = (group === 'programs' && slug) || (englishPrograms && path.split('/')[3]);
  const practice = (group === 'tools' && slug) || group === 'diagnostic' || group === 'challenges';
  const type = book
    ? 'Book'
    : reading || practice
      ? 'LearningResource'
      : program
        ? 'Course'
        : englishPrograms || (groups[group] && !slug)
          ? 'CollectionPage'
          : 'WebPage';
  const image =
    origin +
    '/share/' +
    (path === '/' || (env.PUBLIC_PAGES_BASE && slug)
      ? 'home'
      : path.slice(1).replace(/\/$/, '').replaceAll('/', '-').replace('.html', '')) +
    '.jpg';
  const item = {
    '@type': type,
    '@id': url + '#content',
    url,
    name: title,
    description,
    image,
    inLanguage: lang,
    publisher,
    isPartOf: { '@id': site['@id'] },
    isAccessibleForFree: true,
    ...(type === 'Course' ? { provider: publisher } : {}),
    ...(reading || practice ? { learningResourceType: practice ? 'Exercise' : 'Lesson' } : {}),
    ...(book ? { bookFormat: 'https://schema.org/EBook' } : {}),
  };
  const trails = [{ name: language === 'ru' ? 'Главная' : 'Home', item: origin + '/' }];
  if (englishPrograms && program) trails.push({ name: 'Guitar programs', item: origin + '/en/programs/' });
  if (slug && groups[group] && group !== 'read' && group !== 'topics')
    trails.push({ name: groups[group], item: origin + '/' + group + '/' });
  if (slug && ['chords', 'notes', 'scales'].includes(group))
    trails.push({ name: groups.theory, item: origin + '/theory/' });
  if (slug && group === 'topics') trails.push({ name: groups[group], item: origin + '/lessons/' });
  if (slug && group === 'read') trails.push({ name: groups.books, item: origin + '/books/' });
  if (path !== '/') trails.push({ name: title, item: url });
  const breadcrumb = {
    '@type': 'BreadcrumbList',
    itemListElement: trails.map((v, i) => ({ '@type': 'ListItem', position: i + 1, ...v })),
  };
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [org, site, item, ...(trails.length > 1 ? [breadcrumb] : [])],
  };
  return {
    url,
    reading,
    image,
    publicContent: canIndex(path),
    indexable: allowRobots && canIndex(path),
    schema: JSON.stringify(schema).replaceAll('<', '\\u003c'),
  };
}
