import { fold, shelfQuery, pageMatches, type VolumeIndex } from './shelf-locator';
import type { Destination } from '../../src/academy/locator';

const field = document.querySelector<HTMLInputElement>('#find-book')!;
const filters = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-filter]'));
const status = document.querySelector<HTMLElement>('[role=status]')!;
const empty = document.querySelector<HTMLElement>('#empty')!;
const index = JSON.parse(document.getElementById('volume-index')!.textContent!) as VolumeIndex[];
const books = Array.from(document.querySelectorAll('article'), (card) => {
  const link = (name: string) => card.querySelector<HTMLAnchorElement>(name)?.getAttribute('href');
  const box = card.querySelector<HTMLElement>('.matches')!;
  const book = index.find((v) => v.id === card.id.toLowerCase())!;
  return {
    card,
    box,
    book,
    summary: fold(card.dataset.search + ' ' + card.textContent),
    pdf: link('.read')!,
    paper: link('.paper'),
    audio: link('.listen'),
  };
});
type ListedBook = (typeof books)[number];

function anchor(href: string, label: string, cls: string) {
  const a = document.createElement('a');
  a.className = cls;
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  a.textContent = label;
  return a;
}
function result(b: ListedBook, hit: Destination) {
  const el = document.createElement('div');
  el.className = 'hit';
  const page = '#page=' + hit.page;
  const title = hit.form ? hit.title + ' · форма ' + 'АБВ'[hit.form - 1] : hit.title;
  const main = anchor(b.pdf + page, '', 'hit-title');
  const text = document.createElement('span');
  text.textContent = title;
  const number = document.createElement('b');
  number.textContent = 'Стр. ' + hit.page;
  main.append(number, text);
  el.append(main);
  const line = document.createElement('div');
  line.className = 'hit-links';
  if (b.paper) {
    const print = anchor(b.paper + page, 'Для печати', 'paper-page');
    print.setAttribute('aria-label', 'Страница ' + hit.page + ' для печати');
    line.append(print);
  }
  const playable = b.audio?.endsWith('/index.html');
  const codes = document.createElement('div');
  codes.className = playable ? 'click-tracks' : 'track-names';
  if (!playable && hit.codes?.length) {
    const hint = document.createElement('span');
    hint.textContent = b.audio ? 'В плеере из ZIP' : 'Коды в PDF';
    codes.append(hint);
  }
  for (const code of hit.codes ?? []) {
    const tag = playable ? anchor(b.audio + '#' + code, code, 'play-code') : document.createElement('code');
    if (playable) tag.setAttribute('aria-label', 'Открыть запись ' + code + ' в плеере');
    else tag.textContent = code;
    if (code === hit.code || (hit.form && hit.codes?.length === 1)) tag.dataset.match = 'true';
    codes.append(tag);
  }
  if (codes.childElementCount) line.append(codes);
  if (line.childElementCount) el.append(line);
  return el;
}

function showPages(b: ListedBook, hits: Destination[]) {
  const { box } = b;
  box.replaceChildren();
  box.hidden = !hits.length;
  b.card.toggleAttribute('data-hits', hits.length > 0);
  if (!hits.length) return;
  const h = document.createElement('strong');
  h.textContent = 'Найдено страниц · ' + hits.length;
  if (hits.length > 1) box.append(h);
  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'next-hits';
  let drawn = 0;
  function add(batch: number, focus = false) {
    const end = Math.min(drawn + batch, hits.length);
    more.remove();
    const start = drawn;
    for (; drawn < end; drawn++) {
      const item = result(b, hits[drawn]);
      box.append(item);
      if (focus && start === drawn) item.querySelector('a')!.focus({ preventScroll: true });
    }
    if (end < hits.length) {
      more.textContent = 'Показать ещё · осталось ' + (hits.length - end);
      box.append(more);
    }
  }
  more.onclick = () => add(8, true);
  add(3);
}

function select(item: HTMLButtonElement) {
  for (const b of filters) b.setAttribute('aria-pressed', String(b === item));
}
function filter() {
  const key = filters.find((b) => b.getAttribute('aria-pressed') === 'true')!.dataset.filter;
  const query = shelfQuery(field.value);
  let n = 0,
    count = 0;
  for (const b of books) {
    const eligible =
      key === 'all' ||
      (key === 'intro' && b.card.dataset.intro === '1') ||
      b.card.dataset.series === key ||
      b.card.dataset.section === key ||
      b.card.dataset.ed === key;
    const { show, hits } = eligible ? pageMatches(b.book, b.summary, query) : { show: false, hits: [] };
    b.card.hidden = !show;
    if (show) n++;
    showPages(b, hits);
    count += hits.length;
  }
  status.textContent = count
    ? 'Найдено книг — ' + n + ' · страниц — ' + count
    : 'Показано ' + n + ' из ' + books.length;
  status.parentElement!.toggleAttribute('data-found', count > 0);
  empty.hidden = n > 0;
}
for (const b of filters)
  b.onclick = () => {
    select(b);
    filter();
  };
field.addEventListener('input', filter);
field.closest('nav')!.hidden = false;
function bringIntoView() {
  if (field.getBoundingClientRect().top > 100) field.closest('.lookup')!.scrollIntoView({ block: 'start' });
}
field.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.isComposing) {
    field.blur();
    bringIntoView();
  }
});
function fill(query: string) {
  select(filters[0]);
  field.value = query;
  filter();
  if (query) bringIntoView();
  else field.focus();
}
empty.querySelector('button')!.onclick = () => fill('');
for (const demo of document.querySelectorAll<HTMLButtonElement>('[data-example]')) {
  demo.onclick = () => fill(demo.dataset.example!);
}
// A file URL can be bookmarked, without relying on browser storage or a server.
function jump() {
  if (location.hash.startsWith('#find=')) {
    const q = new URLSearchParams(location.hash.slice(1)).get('find') ?? '';
    fill(q.slice(0, 160));
  } else filter();
}
window.addEventListener('hashchange', jump);
jump();
