import { packs } from '../../src/data/packs';
import { schoolUrl } from './online';
import { safari } from './safari';
import { highlights, learning, labels, sizes } from './labels';
import { shelfLine } from './titles';
import { directory } from './directory';
import { destinations } from './targets';
const groups = [
  [
    'Главная и полка',
    'home',
    'first',
    'choose',
    'begin',
    'feature',
    'selection',
    'gear',
    'catalog',
    'catalogMiddle',
    'catalogEnd',
    'filters',
    'search',
    'tools',
  ],
  ['Карта, тренажёры и новые курсы', ...highlights.map(([key]) => key)],
  ['Школа и практика', ...Object.keys(learning)],
  [
    'Два издания «Старта»',
    'start',
    'p01',
    'p02',
    'reader',
    'bar',
    'practice',
    'lower',
    'correct',
    'quiz',
    'duration',
    'subdivision',
    'video',
  ],
  ['Чтение и развороты', 'book', 'bookHead', 'sample', 'interval'],
  [
    'Практика в книгах',
    'locator',
    'circle',
    'route',
    'triad',
    'major',
    'progression',
    'capo',
    'edit',
    'slide',
    'atlas',
    'atlasCard',
    'journal',
    'calendar',
    'melody',
    'piano',
    'solo',
    'daily',
    'mode',
    'moves',
  ],
  [
    'Тетради и задания к урокам',
    'wbCard',
    'wbPreview',
    'wbIntro',
    'wbCase',
    'wbTask',
    'wbAnswer',
    'wbGear',
    'wbLevel',
  ],
  ['Разбор и самостоятельная работа', 'chord', 'lab', 'feedback', 'dictation', 'pulse', 'arrange', 'duet'],
];
export function gallery(frames: ReadonlyMap<string, { width: number; height: number }>, publicGuide = false) {
  const top = shelfLine();
  const linked = new Set<string>();
  function tile(name: string, file: string) {
    const frame = frames.get(file);
    if (!name || !frame || linked.has(file)) throw Error('Проверьте подпись и снимок ' + file);
    linked.add(file);
    const { width, height } = frame;
    // Show the entire width of a section. Only very long pages are cropped vertically.
    const ratio = file.startsWith('safari/')
      ? width / height
      : Math.max(width === 390 ? 0.8 : 1.35, width / height);
    return `<a class="shot" href="${file}"><div style="aspect-ratio:${ratio}"><img loading="lazy" src="${file}" width="${width}" height="${height}" alt=""></div><span>${name}</span></a>`;
  }
  const escape = (s: string) =>
    s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  function wall(size: number) {
    const nav = groups.map(([title], i) => `<a href="#g-${size}-${i}">${escape(title)}</a>`).join('');
    const rows = groups
      .map(([title, ...ids], i) => {
        const cells = ids.map((id) => {
          const shot = tile(labels[id], 'after/' + size + '/' + id + '.webp');
          const path = destinations[id];
          if (!path) throw Error('Укажите страницу для снимка ' + id);
          const name = escape(labels[id]);
          const live = publicGuide
            ? `<a class="live" href="${escape(schoolUrl(path))}" aria-label="Открыть на сайте · ${name}">Открыть на сайте ↗</a>`
            : '';
          const widths = sizes
            .map(([w]) =>
              w === size
                ? `<span aria-current="true">${w}</span>`
                : `<a href="#shot-${w}-${id}" aria-label="${name} · ширина ${w} пикселей">${w}</a>`,
            )
            .join('');
          return `<article class="frame" id="shot-${size}-${id}">${shot}<div class="actions"><div class="switch" role="group" aria-label="Ширина экрана в пикселях">${widths}</div>${live}</div></article>`;
        });
        return `<h3 id="g-${size}-${i}">${escape(title)}</h3><div class="grid">${cells.join('')}</div>`;
      })
      .join('');
    return `<div class="jump">${nav}</div>${rows}`;
  }
  function subject(title: string, href: string) {
    return publicGuide
      ? `<a href="${escape(schoolUrl(href))}">${escape(title)}</a>`
      : escape(title) + '<small>' + escape(href) + '</small>';
  }
  const guides = directory()
    .map(
      ({ title, rows }) =>
        `<details><summary>${escape(title)} · ${rows.length}</summary><table aria-label="${escape(title)}">
    <thead><tr><th scope="col">Материал</th><th scope="col">Чему научитесь</th></tr></thead>
    <tbody>${rows.map((item) => '<tr><th scope="row">' + subject(item.title, item.href) + '</th><td>' + escape(item.description) + '</td></tr>').join('')}</tbody></table></details>`,
    )
    .join('');
  const phones = safari.filter(([, key]) => frames.has('safari/1170-' + key + '.webp'));
  const mobile = phones.length
    ? `<h2 id="safari">Safari на iPhone</h2><p>Дополнительные снимки с симулятора iPhone 16e.</p>
      <div class="grid narrow">${phones.map(([, key, title]) => tile(title, 'safari/1170-' + key + '.webp')).join('')}</div>`
    : '';
  const page = `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src 'self' file:;style-src 'unsafe-inline';base-uri 'none'"><title>Двойная метка · Обзор сайта</title>
 <style>
 *{box-sizing:border-box}body{margin:0;background:#f6f0e2;color:#151515;font:16px/1.42 -apple-system,BlinkMacSystemFont,Arial,sans-serif}header{color:#fffcf1;background:#161615}main,.inside,nav>div{max-width:1390px;padding-inline:5vw;margin:auto}.inside{padding-block:42px 54px}strong{color:#ff6734;font-size:14px;text-transform:uppercase;letter-spacing:.14em}strong:before{content:"•• ";letter-spacing:.06em}h1,h2,h3{margin:0;line-height:1.05;letter-spacing:-.045em}h1{font-size:clamp(44px,7vw,106px);margin:25px 0 20px;max-width:15em}em{color:#ffdc23;font-style:normal}header p{font-size:18px;max-width:37em;color:#eae8df}a{color:inherit;font-weight:640;text-decoration-thickness:1px;text-underline-offset:4px}nav{position:sticky;top:0;background:#ffdc23;border-block:2px solid;z-index:1}nav>div,header section{display:flex;gap:8px 24px;flex-wrap:wrap;padding-block:13px}header section{padding-bottom:0}h2{font-size:clamp(36px,5vw,68px);margin:62px 0 28px;padding-bottom:18px;border-bottom:3px solid;scroll-margin-top:95px}h3{margin:36px 0 22px;font-size:clamp(24px,2.7vw,36px);letter-spacing:-.02em}.grid{display:grid;align-items:start;gap:25px 19px;grid-template-columns:repeat(auto-fill,minmax(min(240px,100%),1fr))}a.shot{display:grid;grid-template-rows:auto 1fr;gap:10px;text-decoration:none}a.shot span:after{content:' ↗';color:#a3340f}a.shot div{position:relative;width:100%;overflow:hidden;background:#dad4c7;border:1px solid #161616;box-shadow:2px 3px 0 #161616}img{position:absolute;inset:0;width:100%;height:auto;display:block}a.shot:hover span{text-decoration:underline}a.shot:hover div,a:focus-visible{outline:4px solid #3566d6;outline-offset:3px}.narrow{grid-template-columns:repeat(auto-fill,minmax(174px,1fr))}footer{padding:60px 0}@media(max-width:560px){nav>div{gap:7px 14px;font-size:14px}.grid{grid-template-columns:repeat(2,minmax(0,1fr));font-size:14px;gap:26px 14px}}
 details{margin-block:16px;max-width:54rem}summary{cursor:pointer;font-weight:700;font-size:clamp(18px,2.3vw,28px);line-height:1.3}summary:focus-visible{outline:3px solid #2450b2;outline-offset:4px}table{width:100%;margin-block:16px;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:10px 5px;border-bottom:1px solid #aaa495;vertical-align:bottom}td,thead th{white-space:nowrap}th:first-child{text-align:left;width:70%;overflow-wrap:anywhere}table small{display:block;font-weight:500;color:#54514a;font-size:.85em}thead th{background:#151515;color:#ffdc23}#directory{scroll-margin-top:110px}#directory p{max-width:65ch}#directory table{table-layout:fixed}#directory :is(th,td){width:auto;white-space:normal;vertical-align:top;text-align:left;overflow-wrap:anywhere}#directory th:first-child{width:39%;padding-right:12px}#directory td,#directory thead th+th{padding-left:8px}#directory thead th+th{border-left:1px solid #675d35}#directory tbody tr:nth-child(even){background:#ece5d6}@media(max-width:570px){table{font-size:14px}th,td{padding-inline:3px}th:first-child{width:auto}h2{scroll-margin-top:116px}}
 .jump{display:flex;flex-wrap:wrap;gap:12px 22px;max-width:65rem}.jump a,.live,#directory a{color:#143d9f}.live{margin-top:5px;display:inline-block;font-size:14px}.jump a,.live,header a{padding-block:5px}h3{scroll-margin-top:110px}header section{gap:6px 18px}header section a{font-size:15px}header a:focus-visible,nav a:focus-visible{outline-color:currentColor}header .inside{display:grid;align-items:center;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4vw}.cover{position:relative;display:block;width:100%;aspect-ratio:1.6;isolation:isolate}.cover img{border-radius:3px;border:1px solid #635d52;box-shadow:7px 7px #ffda1f}.cover small{display:inline-block;position:absolute;z-index:1;right:-5px;bottom:-6px;padding:10px 14px;background:#ffda1f;color:#161615;font-size:15px}header h1{font-size:clamp(42px,5.3vw,82px)}@media(max-width:900px){header .inside{grid-template-columns:100%;gap:26px}.cover{max-width:37rem}.jump{font-size:14px;gap:5px 18px}}@media(max-width:390px){h3{scroll-margin-top:140px}}
 .frame{min-width:0;align-self:stretch;scroll-margin-top:112px;display:flex;flex-direction:column;gap:9px}.frame:target{outline:3px solid #a3340f;outline-offset:5px}.frame:target .shot span{color:#992f0b}.frame .shot span{overflow-wrap:anywhere;text-wrap:pretty}.frame .shot span:after{content:none}.actions{margin-top:auto;display:flex;align-items:center;gap:4px 13px;flex-wrap:wrap}.switch{display:inline-flex;background:#e4ddcd;max-width:100%;border-radius:4px;padding:2px;line-height:1;letter-spacing:0;font-variant-numeric:tabular-nums}.switch>*{display:grid;place-items:center;min-height:35px;min-width:0;flex:1 1 auto;font-size:13px;font-weight:650;border-radius:3px;text-decoration:none;padding:0 7px;color:#232018}.switch a:hover,.switch a:focus-visible{background:#ffdc23}.switch a:focus-visible{outline-offset:-1px;outline-width:2px}.switch span{color:#ffdc23;background:#1a1916}.live{font-size:13px;margin:0;padding-block:8px}.live:hover{text-decoration-thickness:2px}.jump a{min-height:35px}.frame .shot{grid-template-rows:auto auto}h3{scroll-margin-top:130px}
 @media(max-width:460px){.frame{scroll-margin-top:138px}.switch{display:flex;width:100%}.switch>*{padding:0 3px}.frame:target{outline-width:2px;outline-offset:4px}.frame .actions{display:block}.live{display:block;min-height:36px}.grid.narrow{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:335px){.grid,.grid.narrow{grid-template-columns:1fr}.switch{max-width:175px}}
 </style>
 <header id="top"><div class="inside"><div><strong>Двойная метка · Обзор школы</strong><h1>Гитара с нуля.<br><em>В своём темпе</em></h1><p>${top.editions} книг, ${top.lessons} уроков и ${packs.length} тетрадей по темам и уровням. Все ${top.programs} программ бесплатны. Нажмите на снимок, чтобы рассмотреть его целиком. Цифры под ним переключают ширину экрана.${publicGuide ? ' По ссылке рядом можно перейти к занятию.' : ''}</p><section><a href="review.${publicGuide ? 'html' : 'md'}">Путеводитель</a><a href="catalog.csv">Издания</a>${publicGuide ? '<a href="lessons.csv">Уроки</a><a href="programs.csv">Программы</a>' : ''}<a href="videos.${publicGuide ? 'html' : 'md'}">О видео</a></section></div>
 <a class="cover" href="${publicGuide ? schoolUrl('/') : '#size-1440'}"><img src="after/1440/first.webp" width="1440" height="900" alt=""><small>${publicGuide ? 'Открыть школу ↗' : 'Смотреть галерею ↓'}</small></a></div></header>
 <nav><div>${sizes.map(([w]) => `<a href="#size-${w}">${w} px</a>`).join('')}${mobile ? '<a href="#safari">Safari</a>' : ''}<a href="#directory">Содержание</a></div></nav>
 <main>${sizes.map(([w, h]) => `<h2 id="size-${w}">${w} × ${h}</h2>${wall(w).replaceAll('class="grid"', w === 390 ? 'class="grid narrow"' : 'class="grid"')}`).join('')}
 ${mobile}
 <section id="directory"><h2>Содержание</h2><p>Выберите цель и найдите нужное занятие. ${publicGuide ? 'Для перехода на сайт нажмите на название материала. Для этого понадобится интернет.' : 'Ссылки из путеводителя и таблицы изданий работают при запущенном локальном сайте.'}</p>${guides}</section>
 <footer><a href="#top">К началу ↑</a></footer></main></html>`;
  if (linked.size !== frames.size) throw Error('В галерее не хватает снимков');
  return page;
}
