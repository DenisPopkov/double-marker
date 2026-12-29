import { editionFile, leftFiles } from './editions';
import { siteUrl, localPath } from '../../lib/host';
import { fileSize } from '../../lib/file-size';

const original = new WeakMap<HTMLElement, string>();
export function switchFiles(left: boolean) {
  // Only local, authored anchors. Preserve explicit "for left-handers" links.
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href*="/api/editions/"]')) {
    if (a.origin !== location.origin || a.hasAttribute('data-orientation-fixed')) continue;
    const match = /^\/api\/editions\/([a-z0-9-]+)\/(file|book\.pdf|print\.pdf|left\.pdf|left-print\.pdf)$/.exec(
      localPath(a.pathname),
    );
    if (!match) continue;
    const [, id, file] = match;
    const sizes = leftFiles(id);
    if (!sizes) continue;
    const paper = file.endsWith('print.pdf');
    const url = siteUrl(editionFile(id, left, paper)) + a.search + a.hash;
    if (url !== a.getAttribute('href')) a.setAttribute('href', url);
    if (left) a.dataset.dmLeftFile = '';
    else delete a.dataset.dmLeftFile;
    const extra = a.querySelector<HTMLElement>('small');
    if (extra && /[КМ]Б/i.test(extra.textContent || '')) showSize(extra, left, sizes[paper ? 1 : 0]);
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-dm-bytes]')) {
    const amounts = leftFiles(el.dataset.dmBytes!);
    if (amounts) showSize(el, left, amounts[0]);
  }
}
function showSize(el: HTMLElement, left: boolean, bytes: number) {
  if (!original.has(el)) original.set(el, el.textContent!);
  el.textContent = left ? fileSize(bytes) : original.get(el)!;
  if (el.hasAttribute('data-file-size')) {
    el.dataset.dmOriginalTitle ??= el.title;
    el.title = left ? bytes + ' байт' : el.dataset.dmOriginalTitle;
  }
}
