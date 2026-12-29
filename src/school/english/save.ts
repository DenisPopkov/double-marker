import { strToU8, zipSync } from 'fflate';
import { siteUrl } from '../../lib/host';
import { download } from '../practice/recording';
import { soundFile } from './player';
import offlineStyles from './offline.css?inline';
const origin = 'https://denispopkov.github.io/double-marker';
const basicName = /^[a-z0-9_-]+\.(wav|mp4|musicxml)$/i;
const practicePath =
  /^\/(?:en\/practice\/[\w-]+\.(?:wav|musicxml)|films\/signal\.mp4|api\/editions\/p\d{2,3}\/chapters\/\d{1,2}\/audio\/(?:1|2|b2|b6|b7)\.wav(?:\?part=(?:first|second))?)$/;
const folder = 'media/';
const safe = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]!,
  );
async function getFile(url: string, signal: AbortSignal, delay: (seconds: number) => void) {
  if (url.endsWith('.musicxml') || url.endsWith('.mp4')) {
    const response = await fetch(siteUrl(url), { signal });
    if (!response.ok) throw Error('No material');
    const data = await response.arrayBuffer();
    const head = new TextDecoder().decode(data.slice(0, 128));
    if (url.endsWith('.musicxml') ? !head.includes('<score-partwise') : !head.includes('ftyp'))
      throw Error('Unexpected media');
    return new Uint8Array(data);
  }
  return new Uint8Array(await (await soundFile(url, signal, delay)).arrayBuffer());
}
export async function savePlan(
  root: HTMLElement,
  signal: AbortSignal,
  progress: (n: number, total: number, wait?: number) => void,
) {
  const id = root.dataset.plan!,
    heading = root.querySelector('h1')!.textContent!;
  const doc = document.implementation.createHTMLDocument();
  const main = doc.createElement('main');
  const files = new Map<string, string>();
  function include(file: string, url: string) {
    if (!basicName.test(file) || !practicePath.test(url) || (files.has(file) && files.get(file) !== url))
      throw Error('Invalid name');
    files.set(file, url);
    return folder + file;
  }
  for (const item of root.querySelectorAll<HTMLElement>('[data-paper]')) {
    const block = doc.importNode(item, true);
    for (const el of block.querySelectorAll(
      '.ep-player,[data-badge],[data-live],script,style,link,object,form,iframe,source,[data-fallback],.ep-number + svg,summary > svg',
    ))
      el.remove();
    if (block instanceof HTMLDetailsElement || block.matches('.ep-step')) {
      block.setAttribute('open', '');
      block.classList.remove('ep-complete');
    }
    for (const button of block.querySelectorAll<HTMLElement>('[data-track]')) {
      const media = doc.createElement('label');
      media.className = 'sample';
      media.textContent = button.textContent;
      const audio = doc.createElement('audio');
      audio.controls = true;
      audio.preload = 'none';
      audio.setAttribute('aria-label', button.dataset.name!);
      audio.setAttribute('src', include(button.dataset.file!, button.dataset.track!));
      media.append(audio);
      button.replaceWith(media);
    }
    for (const media of block.querySelectorAll('video'))
      media.setAttribute('src', include('signal.mp4', '/films/signal.mp4'));
    for (const a of block.querySelectorAll('a')) {
      const file = a.getAttribute('download');
      if (file) {
        a.setAttribute(
          'href',
          include(file, file === 'signal.mp4' ? '/films/signal.mp4' : '/en/practice/' + file),
        );
      } else if (a.hasAttribute('hreflang')) a.remove();
      else if (!a.getAttribute('href')?.startsWith('https://')) a.remove();
    }
    for (const el of block.querySelectorAll('*')) {
      for (const key of el.getAttributeNames()) {
        if (key.startsWith('on') || key.startsWith('data-') || key === 'style') el.removeAttribute(key);
      }
    }
    main.append(block);
  }
  const home = origin + '/en/programs/' + id + '/';
  const html =
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    safe(heading) +
    ' · Double Marker</title><style>' +
    offlineStyles +
    '</style></head><body><header><strong>Double Marker / Guitar programs</strong><h1>' +
    safe(heading) +
    '</h1><p>' +
    safe(root.querySelector('.lead')!.textContent!) +
    '</p></header>' +
    main.outerHTML +
    '<footer>Play the recordings from this folder. Keep index.html and the media folder together. Progress is saved only in the <a href="' +
    home +
    '">online program</a>. External reading links need an internet connection.</footer></body></html>';
  const parts: Record<string, Uint8Array> = { 'index.html': strToU8(html) };
  let n = 0;
  progress(n, files.size);
  for (const [file, url] of files) {
    signal.throwIfAborted();
    parts[folder + file] = await getFile(url, signal, (seconds) => progress(n, files.size, seconds));
    progress(++n, files.size);
  }
  signal.throwIfAborted();
  const archive = zipSync(parts, { level: 0, mtime: new Date('2026-12-29T12:00:00Z') });
  download(new Blob([new Uint8Array(archive)], { type: 'application/zip' }), 'DoubleMarker-EN-' + id + '.zip');
}
