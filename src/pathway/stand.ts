import {readLocal,storeLocal} from '../school/local';
import './stand.css';
export function stand(){
const panel=document.getElementById('practice-stand');
const entry=document.querySelector<HTMLElement>('.stand-entry');
if(!panel||!entry)return;
const find=(id:string)=>document.getElementById('stand-'+id)!;
const open=document.getElementById('open-stand')!,run=find('run'),awake=find('awake'),tune=find('tune'),side=find('hand'),fs=find('fs'),options=find('options'),msg=find('update');
const pace=tune.querySelector('input')!,out=tune.querySelector('output')!;
const saved=readLocal<{speed:number;left:boolean}>('dm.stand.v1',{speed:18,left:false});
let left=saved.left===true;
pace.value=String(Number.isInteger(saved.speed)?saved.speed:18);
let frame=0,pos=0,last=0,wanted=false,session=0;
let lock:WakeLockSentinel|undefined;
function pressed(el:HTMLElement,value:boolean){el.setAttribute('aria-pressed',String(value))}
function settings(){
 panel!.classList.toggle('stand-left',left);pressed(side,left);
 out.value=pace.value;
}
function save(){settings();storeLocal('dm.stand.v1',{speed:+pace.value,left})}
settings();
function pause(){cancelAnimationFrame(frame);frame=0;run.textContent='▶ Прокрутка';pressed(run,false)}
function scroll(y:number){window.scrollTo({top:y,behavior:'instant'})}
function advance(now:number){
 const end=(document.querySelector('main')?.getBoundingClientRect().bottom??0)+scrollY-innerHeight+panel!.offsetHeight;
 if(pos>=end||document.hidden||document.querySelector('dialog[open]')||panel!.hidden){pause();return}
 pos+=Math.min(120,now-last)*Number(pace.value)/1000;last=now;
 scroll(pos);frame=requestAnimationFrame(advance);
}
function hideTools(){tune.hidden=true;options.setAttribute('aria-expanded','false')}
function toggle(){
 if(frame)return pause();
 hideTools();pos=scrollY;last=performance.now();run.textContent='Ⅱ Пауза';pressed(run,true);
 frame=requestAnimationFrame(advance)
}
async function release(){
 session++;wanted=false;pressed(awake,false);const old=lock;lock=undefined;await old?.release().catch(()=>{});
}
async function keep(){
 if(!wanted||document.hidden||panel!.hidden||lock&&!lock.released)return;
 if(!window.isSecureContext||!('wakeLock'in navigator)){wanted=false;msg.textContent='Эта функция требует поддержки браузера и HTTPS или localhost. Откройте помощь для телефона.';return}
 const ticket=++session;
 try{
 const active=await navigator.wakeLock.request('screen');
 if(ticket!==session||!wanted||panel!.hidden){await active.release();return}
 lock=active;pressed(awake,true);msg.textContent='Экран останется включённым, пока вкладка активна и это разрешено устройством.';
 active.addEventListener('release',()=>{
 if(active!==lock)return;lock=undefined;pressed(awake,false);
 if(wanted&&!document.hidden){wanted=false;msg.textContent='Устройство сняло удержание экрана. Включите ещё раз или проверьте режим энергосбережения.'}
 });
 }catch{if(ticket===session){wanted=false;msg.textContent='Не удалось удержать экран. Проверьте настройки энергосбережения браузера и устройства.'}}
}
const root=document.documentElement;
function focusMode(enabled:boolean){root.classList.toggle('dm-focus',enabled);pressed(fs,enabled);fs.textContent=enabled?'Обычный вид':'Во весь экран'}
async function fullscreen(){
 if(root.classList.contains('dm-focus')){
 if(document.fullscreenElement===root)await document.exitFullscreen().catch(()=>{});
 focusMode(false);return
 }
 focusMode(true);
 try{await root.requestFullscreen({navigationUI:'hide'})}
 catch{msg.textContent='Верхняя панель скрыта. Для полноэкранного режима на телефоне можно открыть сайт с домашнего экрана.'}
}
function close(){
 pause();hideTools();panel!.hidden=true;root.classList.remove('has-stand');open.setAttribute('aria-expanded','false');
 if(document.fullscreenElement===root)void document.exitFullscreen().catch(()=>{});
 focusMode(false);void release();msg.textContent='';open.focus({preventScroll:true})
}
entry.hidden=false;
open.onclick=()=>{if(!panel.hidden){close();return}panel.hidden=false;root.classList.add('has-stand');open.setAttribute('aria-expanded','true');run.focus({preventScroll:true})};
run.onclick=toggle;
options.onclick=()=>{pause();tune.hidden=!tune.hidden;options.setAttribute('aria-expanded',String(!tune.hidden))};
side.onclick=()=>{left=!left;save()};
awake.onclick=()=>{if(wanted){void release();msg.textContent='Удержание экрана выключено.'}else{wanted=true;void keep()}};
fs.onclick=()=>void fullscreen();
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)focusMode(false)});
find('close').onclick=close;
pace.oninput=save;
for(const [el,sign] of [[find('up'),-1],[find('down'),1]] as const)el.onclick=()=>{pause();scroll(scrollY+sign*Math.max(80,(innerHeight-panel.offsetHeight)*.52))};
const manual=(e:Event)=>{if(frame&&!panel.contains(e.target as Node))pause()};
window.addEventListener('pointerdown',manual,{passive:true});
window.addEventListener('wheel',manual,{passive:true});
document.addEventListener('keydown',e=>{
 if(panel.hidden||document.querySelector('dialog[open]'))return;
 if(e.key==='Escape'){if(!tune.hidden)hideTools();else close()}
 if(['PageDown','PageUp','Home','End','ArrowDown','ArrowUp'].includes(e.key))pause();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else if(wanted)void keep()});
window.addEventListener('pagehide',()=>{pause();void release()});
}
