import mirror from '../orientation/mirror.css?inline';
import base from '../../academy/figure.css?inline';
import print from './paper.css?inline';
import { canonical } from './model';
import { download } from '../practice/recording';

export function savePages(node: HTMLElement, teacher: boolean) {
  const copy = node.cloneNode(true) as HTMLElement;
  for (const a of copy.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    const address = a.getAttribute('href')!;
    if (!address.startsWith(canonical + '/read/')) {
      a.removeAttribute('href');
      continue;
    }
    a.rel = 'noreferrer noopener';
  }
  for (const el of copy.querySelectorAll(
    'script,iframe,form,object,embed,input,button,link,source,video,style,img',
  ))
    el.remove();
  for (const el of [copy, ...copy.querySelectorAll('*')]) {
    for (const name of el.getAttributeNames()) {
      if (/^on/i.test(name) || ['contenteditable', 'src', 'srcdoc', 'style'].includes(name))
        el.removeAttribute(name);
    }
  }
  const title = teacher ? 'Для преподавателя' : 'Занятия по гитаре';
  const content =
    '<!doctype html><html lang="ru" data-dm-hand="'+(document.documentElement.dataset.dmHand==='left'?'left':'right')+'"><head><meta charset="utf-8">' +
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'\">" +
    '<meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' +
    title +
    ' · Двойная метка</title><style>' +
    '*{box-sizing:border-box}body{background:#ece8dd;margin:0;--body:Arial,sans-serif;--display:Arial,sans-serif;--mono:monospace} .tc-paper :is(figure,p,h1,h2,h3,h4,ul,ol){margin:0} .tc-print-wrap{padding:20px 14px} @media print{body{background:#fff}.tc-print-wrap{padding:0}}' +
    base +
    '\n' +
    print + mirror +
    '</style></head><body><main class="tc-print-wrap">' +
    copy.outerHTML +
    '</main></body></html>';
  download(
    new Blob(['\uFEFF', content], { type: 'text/html;charset=utf-8' }),
    teacher ? 'double-marker-answers.html' : 'double-marker-lessons.html',
  );
}
