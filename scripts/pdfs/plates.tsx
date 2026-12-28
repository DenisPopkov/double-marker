// Geometry audit for the supplementary drawings, the notation and their descriptions.

import {renderToStaticMarkup} from 'react-dom/server'
import {chromium} from '@playwright/test'
import {readFileSync,existsSync} from 'node:fs'
import {works} from '../../server/press'
import {Plate} from '../../src/academy/Figure'
const targets=process.argv.slice(2).map(s=>s.toUpperCase())
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.PDF_BROWSER_PATH||['/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)})
try{
 const page=await browser.newPage()
 page.on('pageerror',e=>{throw e})
 const css=readFileSync('src/academy/figure.css','utf8')+'body{font-family:Golos,sans-serif}'+[['Golos','golos'],['Plex','plex-mono']].map(([f,p])=>'@font-face{font-family:'+f+';src:url(data:font/woff2;base64,'+readFileSync('public/fonts/'+p+'.woff2').toString('base64')+') format("woff2");font-weight:100 900}').join('')
 let count=0,errors=0;
 await page.setContent('<!doctype html><html lang="ru"><style>'+css+'</style><body></body></html>')
 for(const w of works.filter(w=>targets.length?targets.includes(w.id):+w.id.slice(1)>=49)){
 const html=w.units.map((u,i)=>[u,...u.sheets].map(({figure:f},j)=>f.kind==='table'&&f.drawing||f.kind==='bar'?renderToStaticMarkup(<div data-name={w.id+'.'+(i+1)+'.'+j}><Plate fig={f}/></div>):'').join('')).join('')
 const status=await page.evaluate(async h=>{
   document.body.innerHTML=h;await document.fonts.ready;
   const list=document.querySelectorAll<SVGSVGElement>('svg:is(.study-drawing,.staff-bar)')
   const errs:string[]=[]
   for(const svg of list){
    const box=svg.viewBox.baseVal,key=svg.closest<HTMLElement>('[data-name]')!.dataset.name!;
    const bb=svg.getBBox();
    const diag=svg.classList.contains('study-drawing')
    if(!svg.getAttribute('aria-label')?.trim())errs.push(key+' · Нет описания');
    const over=Math.max(box.x-bb.x,box.y-bb.y,bb.x+bb.width-box.x-box.width,bb.y+bb.height-box.y-box.height);
    if(over>1.3)errs.push(key+' · за краем на '+Math.round(over)+' ед. '+[bb.x,bb.y,bb.width,bb.height].map(x=>Math.round(x)).join(' '));
    const labels=Array.from(svg.querySelectorAll('text')).map(e=>({s:e.textContent,b:e.getBBox()}));
    if(diag)for(let j=0;j<labels.length;j++)for(let l=j+1;l<labels.length;l++){
     const a=labels[j].b,b=labels[l].b;
     const x=Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x),y=Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)
     if(x>1&&y>5)errs.push(key+' · подписи '+labels[j].s+' / '+labels[l].s+' ('+Math.round(x)+' × '+Math.round(y)+')')
    }
   }
   return {count:list.length,errs}
 },html)
 count+=status.count;errors+=status.errs.length
 if(status.errs.length)console.log(status.errs.join('\n'))
 }
 console.log('Схем и табулатур',count,'пометок',errors)
 if(errors||!count)process.exitCode=1
}finally{await browser.close()}
