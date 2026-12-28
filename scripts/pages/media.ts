import { Buffer } from './bytes';
const samples = new Map<string, Buffer>();
const root = new URL('./instruments/', import.meta.url).href;
export class SampleNeeded extends Error {
  constructor(public href: string) {
    super('Не загружена струна');
  }
  async load() {
    const r = await fetch(this.href, { credentials: 'omit', redirect: 'error', mode: 'same-origin' });
    if (!r.ok) throw Error('Не удалось загрузить звук');
    const data = new Buffer(await r.arrayBuffer());
    if (!data.length || data.length % 2) throw Error('Неполный файл');
    samples.set(this.href, data);
  }
}
export function readFileSync(url: URL) {
  if (!url.href.startsWith(root) || !/^(nylon|electric|direct)\/\d{2}\.pcm$/.test(url.href.slice(root.length)))
    throw Error('Неизвестный звук');
  const sample = samples.get(url.href);
  if (!sample) throw new SampleNeeded(url.href);
  return sample;
}
// Demo films and book pages are served directly on the static site.
export async function open() {
  throw Error('Недоступно в браузере');
}
export const readFile = open;
