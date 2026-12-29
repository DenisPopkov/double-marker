import { readFile, stat } from 'node:fs/promises';
import sharp from 'sharp';
import {
  type Pack,
  packs,
  topicPacks,
  levelPacks,
  workbookRevision,
  workbookPages,
  workbookStart,
} from '../../src/data/packs';
import { lessons } from '../../src/data/lessons';
import { lessonCount, two } from '../../src/data/topics';
import { fileSize } from '../../src/lib/file-size';
import { studyFor } from '../../server/workshops';
import { sheetFonts } from './shelf';

export const zipName = 'DoubleMarker-Workbooks.zip';
export const localWorkbook = (p: Pack) => 'workbooks/' + p.id + '.pdf';
export const zipWorkbook = (p: Pack) =>
  'workbooks/' + (p.kind === 'topic' ? 'T' : 'U') + p.number.slice(1) + '-' + p.id + '.pdf';
const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const coverCache = new Map<string, string>();
async function cover(p: Pack) {
  if (!coverCache.has(p.id)) {
    const bytes = await sharp(await readFile('public/previews/' + p.id + '/cover.webp'))
      .resize(410)
      .webp({ quality: 88 })
      .toBuffer();
    coverCache.set(p.id, bytes.toString('base64'));
  }
  return coverCache.get(p.id)!;
}

async function card(p: Pack, owner: boolean) {
  const href = owner ? localWorkbook(p) : zipWorkbook(p);
  const bytes = (await stat('private/' + localWorkbook(p))).size;
  return `<article data-kind="${p.kind}" data-number="${p.number}" style="--tone:${p.tint}">
   <div class="jacket">
    <a class="cover" href="${href}" aria-label="Открыть PDF «${escape(p.title)}»"><img width="410" height="580" src="data:image/webp;base64,${await cover(p)}" alt=""></a>
    <div class="about">
      <p class="tag"><b>${p.number}</b> ${lessonCount(p.items.length)} <i></i> ${workbookPages(p)} стр.</p>
      <h2>${escape(p.title)}</h2><p class="desc">${escape(p.description)}</p>
      <a class="pdf" href="${href}">Открыть PDF <small>${fileSize(bytes)}</small> ↗</a>
    </div>
   </div>
   <details>
    <summary>Оглавление <span data-all="${lessonCount(p.items.length)}">${lessonCount(p.items.length)}</span></summary>
    <ol>${p.items
      .map((l, i) => {
        const f = studyFor(l.id),
          n = workbookStart(p.items.length, i);
        return `<li data-id="${l.id}">
       <div class="name"><b>${two(i + 1)}</b><h3>${escape(l.title)}</h3></div>
       <div class="steps">
        <a href="${href}#page=${n}"><em>Урок</em><span>${escape(l.lead)}</span><b>${n}</b></a>
        <a href="${href}#page=${n + 1}"><em>Разбор</em><span>${escape(f.title)}</span><b>${n + 1}</b></a>
        <a href="${href}#page=${n + 2}"><em>Задача</em><span>${escape(f.project)}</span><b>${n + 2}</b></a>
       </div>
      </li>`;
      })
      .join('')}</ol>
   </details>
  </article>`;
}
export async function workbookShelf(owner: boolean) {
  const { assets, licenses } = await sheetFonts();
  const sheets = await Promise.all(packs.map((p) => card(p, owner)));
  const total = topicPacks.reduce((sum, p) => sum + workbookPages(p), 0);
  const skin = await readFile(new URL('./workbook-shelf.css', import.meta.url), 'utf8');
  return String.raw`<!DOCTYPE html><html lang="ru">
 <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none';font-src data:;img-src data:;script-src 'unsafe-inline';style-src 'unsafe-inline';form-action 'none';base-uri 'none'">
 <title>Двойная метка · Тетради гитариста</title>
 <style>${assets}${skin}</style></head><body>
 <header id="top"><div>
  <div class="brand"><strong>Двойная метка</strong>
   ${owner ? '<a href="books.html">К книгам серии P ↗</a>' : '<span>Редакция ' + workbookRevision + ' · PDF</span>'}
  </div>
  <div class="head">
   <div><p class="eyebrow">От первого щипка до записи</p><h1>Тетради <span>гитариста</span></h1></div>
   <p class="numbers"><b>${lessons.length} <small>уроков</small></b><b>${2 * lessons.length} <small>примеров</small></b><b>${total} <small>страниц по темам</small></b></p>
  </div>
 </div></header>
 <main>
  <div class="intro"><p>В каждом уроке три страницы. Из оглавления можно сразу перейти к объяснению, примерам или задаче.${owner ? ' <a href="practice.html">С чего начать занятие ↗</a>' : ''}</p>
    ${owner ? ' <a href="' + zipName + '" download>Все 14 PDF в ZIP ↓</a>' : '<p>Распакуйте архив целиком. Если программа открывает только обложку, введите номер страницы справа от задания.</p>'}
  </div>
  <nav aria-label="Группировка тетрадей" hidden>
   <div role="group" aria-label="Выберите порядок">
    <button type="button" data-set="topic" aria-pressed="true">По темам · ${topicPacks.length}</button>
    <button type="button" data-set="level" aria-pressed="false">По уровню · ${levelPacks.length}</button>
   </div>
   <input type="search" placeholder="Найти урок, пример или задачу" aria-label="Поиск по тетрадям">
  </nav>
  <div class="hint"><p>В сборниках по уровню те же ${lessons.length} уроков расположены в другом порядке.</p><p role="status" aria-live="polite"></p></div>
  <div id="cards">${sheets.join('')}</div>
  <p id="empty" hidden>Совпадений нет. <button type="button">Очистить поиск</button></p>
  <noscript><p>Вначале идут тетради по темам, затем четыре сборника по уровню.</p></noscript>
 </main>
 <footer><details><summary>Лицензии шрифтов</summary><pre>${licenses}</pre></details><a href="#top">К началу ↑</a></footer>
 <script>
 const buttons=Array.from(document.querySelectorAll('[data-set]')),cards=Array.from(document.querySelectorAll('article')),input=document.querySelector('input')
 const simple=s=>s.trim().toLowerCase().replace(/ё/g,'е').replace(/(^|\s)t(?=\d)/g,'$1т').replace(/(^|\s)u(?=\d)/g,'$1у').replace(/\s+/g,' ')
 const index=cards.map(c=>{const meta=simple(c.querySelector('.jacket').textContent);return{meta,items:Array.from(c.querySelectorAll('li'),li=>({li,text:meta+' '+li.dataset.id+' '+simple(li.textContent)}))}})
 let kind='topic',started=false
 function update(){
  const q=simple(input.value),words=q.split(' ')
  let n=0,found=0
  cards.forEach((card,i)=>{
    const d=card.querySelector('details'),rows=index[i].items
    if(q&&!started)d.dataset.before=String(d.open)
    if(!q&&started)d.open=d.dataset.before==='true'
    card.hidden=kind!==card.dataset.kind
    if(card.hidden)return
    let count=0
    for(const row of rows){row.li.hidden=!words.every(w=>row.text.includes(w));if(!row.li.hidden)count++}
    if(!count){card.hidden=true;return}
    card.querySelector('summary span').textContent=q?'Найдено '+count:card.querySelector('summary span').dataset.all
    if(q)d.open=!words.every(w=>index[i].meta.includes(w))
    found+=count;n++
  })
  started=!!q
  document.querySelector('[role=status]').textContent=q?'Уроков найдено · '+found:''
  document.getElementById('empty').hidden=n>0
 }
 buttons.forEach(b=>b.onclick=()=>{kind=b.dataset.set;buttons.forEach(other=>other.setAttribute('aria-pressed',String(b===other)));update()})
 input.addEventListener('input',update)
 document.querySelector('#empty button').onclick=()=>{input.value='';update();input.focus()}
 document.querySelector('nav').hidden=false
 update()
 </script></body></html>`;
}
