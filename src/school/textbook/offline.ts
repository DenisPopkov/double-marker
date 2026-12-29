import mirrors from '../orientation/mirror.css?inline';
import charts from '../../academy/figure.css?inline';
import paper from './paper.css?inline';
import { studyFetch } from '../../lib/host';
import { download } from '../practice/recording';
import { sendDraft, type Textbook } from './model';
import type { Passage } from './data';

export const outside = 'https://denispopkov.github.io/double-marker';
const safeName = (title: string) =>
  title
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .trim()
    .replace(/[. ]+$/, '') || 'Мой учебник';
export function jsonBook(book: Textbook, notes = false) {
  const contents = sendDraft(book, notes);
  download(
    new Blob([contents], { type: 'application/json;charset=utf-8' }),
    'Двойная метка — ' + safeName(book.title) + '.json',
  );
}
const toData = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(Error('Не удалось сохранить звук.'));
    r.readAsDataURL(blob);
  });
const allowed =
  /^(?:\/api\/editions\/p\d{2,3}\/chapters\/\d{1,2}\/audio\/[bq]?\d+\.wav|\/terms\/[a-z0-9-]+\.mp3|\/api\/studies\/\d{3}\.mp4)$/;
function stopped(signal: AbortSignal) {
  if (signal.aborted) throw new DOMException('Загрузка отменена', 'AbortError');
}
export async function makeHTML(
  root: HTMLElement,
  title: string,
  entries: Passage[],
  embed: boolean,
  signal: AbortSignal,
  report: (count: number, max: number) => void,
) {
  const copy = root.cloneNode(true) as HTMLElement;
  for (const node of copy.querySelectorAll(
    'script,object,iframe,form,button,input,textarea,select,template,link,img,video,audio,style,embed,source,base,foreignObject,[data-screen]',
  ))
    node.remove();
  for (const node of [copy, ...copy.querySelectorAll('*')]) {
    for (const attr of node.getAttributeNames()) {
      if (
        /^on|^data-react/i.test(attr) ||
        [
          'contenteditable',
          'src',
          'srcdoc',
          'srcset',
          'style',
          'xlink:href',
          'formaction',
          'tabindex',
        ].includes(attr)
      )
        node.removeAttribute(attr);
    }
    const href = node.getAttribute('href');
    if (href && !/^#tb-[a-z0-9-]+$/.test(href)) {
      if (!href.startsWith(outside + '/')) node.removeAttribute('href');
      else {
        node.setAttribute('rel', 'noopener noreferrer');
        node.setAttribute('target', '_blank');
      }
    }
  }
  const seen = new Map<string, { uri: string; bytes: number }>();
  const players = [...copy.querySelectorAll<HTMLElement>('[data-sound-id]')];
  let used = 0,
    done = 0;
  for (const block of players) {
    stopped(signal);
    const track = entries.find((p) => p.page.id === block.dataset.soundId)?.body?.media;
    block.removeAttribute('data-sound-id');
    if (!embed || !track) {
      block.remove();
      continue;
    }
    if (!allowed.test(track.url)) throw Error('Неизвестная запись.');
    if (!seen.has(track.url)) {
      const r = await studyFetch(track.url, {
        credentials: 'omit',
        mode: 'same-origin',
        redirect: 'error',
        signal,
      });
      if (!r.ok)
        throw Error(
          'Не загрузилась запись «' + track.label + '». Повторите попытку или сохраните книгу без звука.',
        );
      const raw = await r.arrayBuffer();
      const type =
        track.type === 'video' ? 'video/mp4' : track.url.endsWith('.mp3') ? 'audio/mpeg' : 'audio/wav';
      const header = new TextDecoder('latin1').decode(raw.slice(0, 12));
      if (
        raw.byteLength < 64 ||
        !(type === 'video/mp4'
          ? header.slice(4, 8) === 'ftyp'
          : type === 'audio/wav'
            ? header.startsWith('RIFF')
            : header.startsWith('ID3') || new Uint8Array(raw)[0] === 255)
      )
        throw Error('Получена неполная запись.');
      seen.set(track.url, { uri: await toData(new Blob([raw], { type })), bytes: raw.byteLength });
    }
    const { uri, bytes } = seen.get(track.url)!;
    used += bytes;
    if (used > 48 * 1024 * 1024)
      throw Error('Записи занимают больше 48 МБ. Сохраните два отдельных тома или отключите медиа.');
    const player = document.createElement(track.type);
    player.controls = true;
    player.preload = 'none';
    if (track.type === 'video') player.setAttribute('playsinline', '');
    player.setAttribute('aria-label', track.label);
    player.src = uri;
    block.append(player);
    report(++done, players.length);
  }
  stopped(signal);
  const head = document.createElement('title');
  head.textContent = title + ' · Двойная метка';
  const html =
    '<!doctype html><html lang="ru" data-dm-hand="' +
    (document.documentElement.dataset.dmHand === 'left' ? 'left' : 'right') +
    '"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src ' +
    "'none'; style-src 'unsafe-inline'; media-src data:; base-uri 'none'; form-action 'none'" +
    '">' +
    head.outerHTML +
    '<style>*{box-sizing:border-box}body{margin:0;background:#eae7dd;color:#191919;--body:Arial,sans-serif;--mono:monospace;--display:Arial,sans-serif}a{color:inherit}' +
    charts +
    mirrors +
    paper +
    '</style></head><body><main>' +
    copy.outerHTML +
    '</main></body></html>';
  return new Blob(['\uFEFF', html], { type: 'text/html;charset=utf-8' });
}
export function saveHTML(file: Blob, title: string) {
  download(file, 'Двойная метка — ' + safeName(title) + '.html');
}
