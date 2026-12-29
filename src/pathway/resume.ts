import { localPath } from '../lib/host';
import { readLocal, storeLocal, monthState } from '../school/local';
import { readProgress, recent } from '../lib/progress';
export const resumeKey = 'dm.pathway.return.v1';
const routes =
  /^\/(read|lessons|programs|school|tools|academy|workshop|practice|course|class|labs|sessions|library-workshop|training)\/[a-z0-9/-]+\/$/;
const keys =
  /^(chapter|sheet|practice|task|intro|level|unit|class|day|program|via|id|song|exercise|lesson|path|scene|mode|code|book|branch|drill|tech|root|type|bars|seed|tempo|tempoBpm|step)$/;
export function returnLink(raw: unknown) {
  if (
    typeof raw !== 'string' ||
    raw.length > 420 ||
    raw.includes('\\') ||
    !raw.startsWith('/') ||
    raw.startsWith('//')
  )
    return null;
  try {
    const u = new URL(raw, 'https://practice.invalid');
    if (
      u.origin !== 'https://practice.invalid' ||
      (!routes.test(u.pathname) && u.pathname !== '/academy/') ||
      u.pathname.includes('//') ||
      u.pathname.endsWith('/offline/')
    )
      return null;
    const q = new URLSearchParams();
    for (const [name, value] of u.searchParams)
      if (keys.test(name) && /^[\w.-]{1,70}$/.test(value)) q.set(name, value);
    if (u.pathname.startsWith('/read/')) {
      if (u.searchParams.get('view') === 'print') {
        q.set('view', 'print');
        const paper = u.searchParams.get('paper');
        if (paper && /^[1-9]\d{0,3}$/.test(paper)) q.set('paper', paper);
      } else if (u.searchParams.get('film') === '1' || u.hash === '#video-practice') q.set('film', '1');
      else if (u.searchParams.get('listen') === '1' || u.hash === '#audiobook') q.set('listen', '1');
    }
    return u.pathname + (q.size ? '?' + q : '') + (/^#[a-z\d-]{1,42}$/.test(u.hash) ? u.hash : '');
  } catch {
    return null;
  }
}
export function trackReturn() {
  const here = localPath(location.pathname);
  if (!returnLink(here)) return;
  const save = () => {
    const href = returnLink(localPath(location.pathname) + location.search + location.hash);
    if (!href) return;
    const title = document.title.split(' — Двойная метка')[0].trim().slice(0, 85);
    const chapter = document.querySelector('[data-chapter]')?.getAttribute('data-chapter');
    let target = href;
    if (here.startsWith('/read/')) {
      const url = new URL(href, location.origin);
      const page = document.querySelector<HTMLSelectElement>('.ac-print .dm-reader-index select');
      if (page && page.selectedIndex >= 0) {
        url.searchParams.set('view', 'print');
        url.searchParams.set('paper', String(page.selectedIndex + 1));
      } else if (chapter && /^\d+$/.test(chapter) && !url.searchParams.has('intro')) {
        url.searchParams.set('chapter', chapter);
        const video = document.querySelector<HTMLDetailsElement>('#video-practice');
        if (video?.open) {
          url.searchParams.set('film', '1');
          url.searchParams.delete('listen');
          url.hash = 'video-practice';
        } else if (video) {
          url.searchParams.delete('film');
          if (url.hash === '#video-practice') url.hash = '';
        }
      }
      target = url.pathname + url.search + url.hash;
    }
    storeLocal(resumeKey, { href: target, title });
  };
  save();
  window.addEventListener('pagehide', save);
  window.addEventListener('pageshow', save);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save();
  });
}
export function returnTo() {
  const r = readLocal<{ href: string; title: string } | null>(resumeKey, null);
  if (r && returnLink(r.href) && typeof r.title === 'string')
    return { href: returnLink(r.href)!, title: r.title.slice(0, 85) };
  const month = monthState();
  if (Object.keys(month.done).length || month.day > 1)
    return {
      href: '/school/month/?day=' + (month.done[month.day] ? Math.min(30, month.day + 1) : month.day),
      title: 'Первый месяц',
    };
  const id = recent()?.split(':')[0];
  if (id && /^[a-z]+-\d\d$/.test(id))
    return {
      href: readProgress().has(id) ? '/lessons/?status=new' : '/lessons/' + id + '/',
      title: 'Уроки по темам',
    };
  try {
    if (Object.keys(localStorage).some((k) => /^dm\.edition\.v1\.p\d+$/.test(k)))
      return { href: '/library/#reading', title: 'Начатые книги' };
  } catch {
    /* reading stays available */
  }
  return null;
}
