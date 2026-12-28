import { words } from '../../server/press/books/author';
import type { Work } from '../../server/press/kit';
import { readerPages, audioIndex, pad } from '../../server/press/pagination';

const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export function trackPages(w: Work) {
  const data = new Map<string, { page: number; title: string; chapter: number }>();
  for (const [i, p] of readerPages(w).entries()) {
    for (const code of p.codes ?? []) {
      const title = code[3] === 'Q' ? 'Задание ' + Number(code.slice(4)) : p.title;
      data.set(code, { page: i + 1, title, chapter: Number(code.slice(0, 2)) });
    }
  }
  return data;
}
export function offlinePlayer(w: Work, title: string) {
  const info = trackPages(w);
  const items = audioIndex(w)
    .map(({ code, caption, clip }) => {
      const { chapter, page, title } = info.get(code)!;
      const seconds = Math.ceil((clip.events.reduce((s, e) => s + e[1], 0) * 30) / clip.bpm);
      return `<li data-chapter="${chapter}" data-page="${page}"><a href="${code}.wav" data-code="${code}" data-bpm="${clip.bpm}"><b>${code}</b><span>${escape(caption)}<small>${escape(title)}</small></span><em>Стр. ${page}<small>${clip.bpm} уд/мин · ${seconds} с</small></em></a></li>`;
    })
    .join('');
  return String.raw`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none';media-src 'self' file:;style-src 'unsafe-inline';script-src 'unsafe-inline';base-uri 'none'">
 <title>${w.id} · ${escape(title)} · Слушать</title>
 <style>
 *{box-sizing:border-box}body{margin:0;background:#f8f5ea;color:#151514;font:16px/1.45 -apple-system,BlinkMacSystemFont,Arial,sans-serif}
 header,.desk{background:#171716;color:#fffbef}main,header>div,.desk .in{width:min(900px,92vw);margin:auto}header>div{padding:32px 0 16px}
 .brand,b,em,summary{font:700 14px/1.45 ui-monospace,Menlo,monospace}.brand{text-transform:uppercase;color:#ff6a36;letter-spacing:.09em}
 h1{max-width:20em;font-size:clamp(27px,5vw,48px);letter-spacing:-.04em;line-height:1.06;margin:13px 0 8px}
 p{margin:6px 0}.desk{position:sticky;top:0;z-index:1;border-bottom:4px solid #ff6130}.in{padding-block:12px 18px}
 #now{display:block;color:#ffda23;font-weight:bold;overflow-wrap:anywhere}audio{display:block;width:100%;margin:10px auto 12px;height:40px}
 .controls,.find{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.find{align-items:end;margin:18px 0 6px}.find label{flex:1 1 230px;min-width:0}select,input,button{font:inherit;color:inherit}
 button,select,input[type=search]{background:transparent;border:1px solid currentColor;border-radius:5px;min-height:42px;padding:6px 10px;min-width:0}button,select,summary{cursor:pointer}
 input[type=checkbox]{width:18px;height:18px;vertical-align:middle;accent-color:#ff6338}
 .find select,.find input{display:block;margin-top:4px;width:100%;background:white}.controls select{color:#151515;background:#fff9e9}.controls label+label{margin-left:auto}
 button:hover,button:focus-visible{background:#ffd923;color:#111}button:disabled{opacity:.4;cursor:default}ul{list-style:none;padding:0;margin:12px 0 24px}li{border-top:1px solid #b9b6ac}
 li a{display:grid;grid-template-columns:78px 1fr auto;align-items:start;text-decoration:none;color:inherit;padding:13px 12px;gap:12px;overflow-wrap:anywhere}
 li a:is(:focus-visible,:hover){background:#eae5d6}li a[aria-current=true]{background:#ffdd2c}li b{font-size:16px}li span{font-size:18px;font-weight:700}
 small{display:block;font:400 14px/1.4 -apple-system,Arial,sans-serif;margin-top:3px}li em{text-align:right}details{margin:20px 0}summary{font-size:16px}footer{border-top:2px solid;padding:20px 0 40px}
 @media(max-width:580px){header>div{padding-top:19px}.find{gap:10px}li a{grid-template-columns:1fr auto;gap:4px;padding-inline:6px}li span{grid-column:1/-1}li em{grid-column:2;grid-row:1}li em small{display:inline;margin-left:10px}.controls{gap:6px;font-size:14px}button,.controls select{padding:5px 8px}.controls label+label{margin:0}li span{font-size:16px}.in{padding-bottom:12px}}@media(max-height:530px){.desk{position:static}}
 </style></head>
 <body><header><div><div class="brand">●● Двойная метка · ${w.id}</div><h1>${escape(title)}</h1><p>${w.units.length} гл. · ${words(info.size, 'запись', 'записи', 'записей')} · WAV</p></div></header>
 <div class="desk"><div class="in"><strong id="now" aria-live="polite">Выберите пример из списка</strong>
 <audio controls preload="none" id="song" aria-label="Проигрыватель примеров"></audio>
 <div class="controls"><button type="button" id="prev" aria-label="Предыдущая запись">←</button><button type="button" id="next" aria-label="Следующая запись">→</button>
 <button type="button" id="again">Сначала</button><label><input type="checkbox" id="loop"> Повтор</label>
 <label><select id="speed" aria-label="Скорость">${[0.5, 0.65, 0.75, 0.85, 0.9, 1, 1.1, 1.25].map((x) => `<option value="${x}"${x === 1 ? ' selected' : ''}>${(100 * x).toFixed(0)}%</option>`).join('')}</select></label>
 </div><div id="message" role="alert"></div></div></div>
 <main><div class="find"><label>Код, страница или слово<input type="search" id="query" placeholder="01-A01 или стр. 5" enterkeyhint="search"></label>
 <label>Глава<select id="chapter"><option value="">Все главы</option>${w.units.map((u, i) => `<option value="${i + 1}">${pad(i + 1)} · ${escape(u.title)}</option>`).join('')}</select></label>
 <button type="button" id="clear">Сбросить</button></div><p id="count" role="status"></p>
 <details><summary>Как заниматься без сети</summary><p>Распакуйте архив целиком и оставьте WAV рядом с этим файлом. На странице PDF найдите код записи. Две цифры до дефиса указывают главу. A означает разбор, B — практический лист, Q — вопрос.</p><p>Попробуйте сначала сыграть в медленном темпе. Включите повтор и проверьте, удаётся ли сохранять пульс при возвращении к началу. Для работы с отдельными партиями откройте упражнение в читалке сайта.</p></details>
 <ul>${items}</ul><footer>Двойная метка · ${w.id} · Учебные примеры синтезированы по нотам из книги. Для воспроизведения достаточно браузера или любого плеера с поддержкой WAV.</footer></main>
 <script>
 const get=id=>document.getElementById(id), audio=get('song'), items=Array.from(document.querySelectorAll('li a')),field=get('query'),sel=get('chapter'),rate=get('speed')
 let shown=items,track
 const norm=s=>s.toLowerCase().normalize('NFKC').replace(/\.wav$/,'').replace(/[а]/g,'a').replace(/[в]/g,'b').replace(/ё/g,'е').replace(/[–—]/g,'-').replace(/[\s-]+/g,'')
 function controls(){
  const i=shown.indexOf(track)
  get('prev').disabled=i<1;get('next').disabled=!shown.length||i===shown.length-1
 }
 function refresh(){
  if(!track)return
  audio.defaultPlaybackRate=Number(rate.value);audio.playbackRate=Number(rate.value)
  get('now').textContent=track.dataset.code+' · '+track.querySelector('span').firstChild.textContent+' · '+Math.round(Number(track.dataset.bpm)*audio.playbackRate)+' уд/мин'
 }
 function play(){
  get('message').textContent=''
  audio.play().catch(e=>{if(e.name!=='AbortError')get('message').textContent='Откройте распакованную папку и проверьте, лежит ли рядом файл '+track.dataset.code+'.wav.'})
 }
 function pick(a,listen){
  if(!a)return
  if(track)track.removeAttribute('aria-current')
  track=a;a.setAttribute('aria-current','true')
  audio.src=a.getAttribute('href');refresh();controls()
  if(listen)play()
 }
 for(const a of items)a.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();pick(a,true)})
 function filter(){
  const input=field.value.trim(),page=input.match(/^(?:стр(?:аница)?\.?\s*|с\.\s*|#\s*)(\d+)$/i),term=norm(input)
  shown=items.filter(a=>{const ok=(!sel.value||a.parentNode.dataset.chapter===sel.value)&&(page?Number(a.parentNode.dataset.page)===Number(page[1]):norm(a.textContent).includes(term));a.parentNode.hidden=!ok;return ok})
  get('count').textContent=shown.length?'Найдено записей — '+shown.length:'Записей нет. Проверьте код или выберите все главы.'
  controls()
 }
 get('prev').onclick=()=>pick(shown[shown.indexOf(track)-1],true)
 get('next').onclick=()=>pick(shown[shown.indexOf(track)+1],true)
 get('again').onclick=()=>{audio.currentTime=0;play()}
 get('loop').onchange=e=>audio.loop=e.target.checked
 rate.onchange=refresh
 get('clear').onclick=()=>{sel.value='';field.value='';filter();field.focus()}
 field.oninput=filter;sel.onchange=filter
 field.onkeydown=e=>{if(e.key==='Enter'&&shown.length&&!e.isComposing)pick(shown[0],true)}
 pick(items.find(a=>a.dataset.code===location.hash.slice(1))||items[0],false);filter()
 </script></body></html>`;
}
