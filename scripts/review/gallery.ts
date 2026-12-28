import { safari } from './safari';
import { learning, labels, sizes } from './views';
import { shelfLine } from './titles';
import { directory } from './directory';
const groups = [
  [
    'Главная и полка',
    'home',
    'first',
    'begin',
    'feature',
    'selection',
    'gear',
    'catalog',
    'catalogEnd',
    'filters',
    'search',
    'tools',
  ],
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
export function gallery(frames: ReadonlyMap<string, { width: number; height: number }>) {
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
  function wall(size: number) {
    return groups
      .map(
        ([title, ...ids]) =>
          `<h3>${title}</h3><div class="grid">${ids.map((id) => tile(labels[id], 'after/' + size + '/' + id + '.webp')).join('')}</div>`,
      )
      .join('');
  }
  const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const guides = directory()
    .map(
      ({ title, rows }) =>
        `<details><summary>${escape(title)} · ${rows.length}</summary><table aria-label="${escape(title)}">
    <thead><tr><th scope="col">Материал</th><th scope="col">Чему научитесь</th></tr></thead>
    <tbody>${rows.map((item) => '<tr><th scope="row">' + escape(item.title) + '<small>' + escape(item.href) + '</small></th><td>' + escape(item.description) + '</td></tr>').join('')}</tbody></table></details>`,
    )
    .join('');
  const page = `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src 'self' file:;style-src 'unsafe-inline';base-uri 'none'"><title>Двойная метка · Обзор сайта</title>
 <style>
 *{box-sizing:border-box}body{margin:0;background:#f6f0e2;color:#151515;font:16px/1.42 -apple-system,BlinkMacSystemFont,Arial,sans-serif}header{color:#fffcf1;background:#161615}main,.inside,nav>div{max-width:1390px;padding-inline:5vw;margin:auto}.inside{padding-block:42px 54px}strong{color:#ff6734;font-size:14px;text-transform:uppercase;letter-spacing:.14em}strong:before{content:"•• ";letter-spacing:.06em}h1,h2,h3{margin:0;line-height:1.05;letter-spacing:-.045em}h1{font-size:clamp(44px,7vw,106px);margin:25px 0 20px;max-width:15em}em{color:#ffdc23;font-style:normal}header p{font-size:18px;max-width:37em;color:#eae8df}a{color:inherit;font-weight:640;text-decoration-thickness:1px;text-underline-offset:4px}nav{position:sticky;top:0;background:#ffdc23;border-block:2px solid;z-index:1}nav>div,header section{display:flex;gap:8px 24px;flex-wrap:wrap;padding-block:13px}header section{padding-bottom:0}h2{font-size:clamp(36px,5vw,68px);margin:62px 0 28px;padding-bottom:18px;border-bottom:3px solid;scroll-margin-top:95px}h3{margin:36px 0 22px;font-size:clamp(24px,2.7vw,36px);letter-spacing:-.02em}.grid{display:grid;align-items:start;gap:25px 19px;grid-template-columns:repeat(auto-fill,minmax(min(240px,100%),1fr))}a.shot{display:grid;grid-template-rows:auto 1fr;gap:10px;text-decoration:none}a.shot span:after{content:' ↗';color:#a3340f}a.shot div{position:relative;width:100%;overflow:hidden;background:#dad4c7;border:1px solid #161616;box-shadow:2px 3px 0 #161616}img{position:absolute;inset:0;width:100%;height:auto;display:block}a.shot:hover span{text-decoration:underline}a.shot:hover div,a:focus-visible{outline:4px solid #3566d6;outline-offset:3px}.narrow{grid-template-columns:repeat(auto-fill,minmax(174px,1fr))}footer{padding:60px 0}@media(max-width:560px){nav>div{gap:7px 14px;font-size:14px}.grid{grid-template-columns:repeat(2,minmax(0,1fr));font-size:14px;gap:26px 14px}}
 details{margin-block:16px;max-width:54rem}summary{cursor:pointer;font-weight:700;font-size:clamp(18px,2.3vw,28px);line-height:1.3}summary:focus-visible{outline:3px solid #2450b2;outline-offset:4px}table{width:100%;margin-block:16px;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:10px 5px;border-bottom:1px solid #aaa495;vertical-align:bottom}td,thead th{white-space:nowrap}th:first-child{text-align:left;width:70%;overflow-wrap:anywhere}table small{display:block;font-weight:500;color:#54514a;font-size:.85em}thead th{background:#151515;color:#ffdc23}#directory{scroll-margin-top:110px}#directory p{max-width:65ch}#directory table{table-layout:fixed}#directory :is(th,td){width:auto;white-space:normal;vertical-align:top;text-align:left;overflow-wrap:anywhere}#directory th:first-child{width:39%;padding-right:12px}#directory td,#directory thead th+th{padding-left:8px}#directory thead th+th{border-left:1px solid #675d35}#directory tbody tr:nth-child(even){background:#ece5d6}@media(max-width:570px){table{font-size:14px}th,td{padding-inline:3px}th:first-child{width:auto}h2{scroll-margin-top:116px}}
 </style>
 <header id="top"><div class="inside"><strong>Двойная метка · Обзор сайта</strong><h1>Гитара с нуля.<br><em>Свободный доступ</em></h1><p>${top.editions} книг, ${top.workbooks} тематических тетрадей и 100 уроков. Вся библиотека и ${top.programs} программ доступны без регистрации. Откройте снимок, чтобы рассмотреть страницу целиком.</p><section><a href="review.md">Путеводитель</a><a href="catalog.csv">Список изданий</a><a href="videos.md">Видеопримеры</a></section></div></header>
 <nav><div>${sizes.map(([w]) => `<a href="#size-${w}">${w} px</a>`).join('')}<a href="#safari">Safari</a><a href="#directory">Содержание</a></div></nav>
 <main>${sizes.map(([w, h]) => `<h2 id="size-${w}">${w} × ${h}</h2>${wall(w).replaceAll('class="grid"', w === 390 ? 'class="grid narrow"' : 'class="grid"')}`).join('')}
 <h2 id="safari">Safari на iPhone</h2><p>Снимки симулятора iPhone 16e с iOS 27.2. Для проверки использован отдельный симулятор с чистой историей браузера.</p>
 <div class="grid narrow">${safari.map(([, key, title]) => tile(title, 'safari/1170-' + key + '.webp')).join('')}</div>
 <section id="directory"><h2>Содержание</h2><p>Выберите цель и найдите нужное занятие. Для перехода к урокам используйте ссылки в путеводителе или в таблице изданий при запущенном сайте.</p>${guides}</section>
 <footer><a href="#top">К началу ↑</a></footer></main></html>`;
  if (linked.size !== frames.size) throw Error('В галерее не хватает снимков');
  return page;
}
