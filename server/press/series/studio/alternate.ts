import {strokes,type Stroke} from '../../../../src/academy/strokes'
import type {LineDrawing} from '../../../../src/academy/model'
import {draw,path,dot,label,type PlateMaker} from './plots'
import {pitched,type Score} from './score'
export function shaft(d:LineDrawing,x:number,y:number,len:number,t:Stroke,accent=false,c=1){
 if(t!=='d'&&t!=='u'){label(d,x,y+6,t,c);return}
 const a=t==='d'?1:-1;
 path(d,'M'+x+' '+(y-a*len/2)+'v'+len*a+'m-7 '+(-a*9)+'l7 '+(a*9)+'l7 '+(-a*9),c,6,accent?4.5:2.5)
}
export function strokeRows(a:Score,b:Score,show:'frets'|'strings'|'ticks'='strings'){
 const d=draw('По атакам. '+[a,b].map((s,j)=>(j?'Ответ. ':'Мотив. ')+s.beats.map(([str,f],i)=>str?str+'/'+f+' '+strokes[s.strokes![i]!]: 'пауза').join(', ')).join('. '));
 for(const [i,s]of [a,b].entries()){
 const y=3+i*78,times=show==='ticks';
 label(d,31,y+46,i?'Б':'А',i+1);
 const cell=581/(times?s.ticks:s.beats.length);
 let at=0;
 s.beats.forEach(([n,f,len],j)=>{
 const span=times?cell*len:cell;
 const left=59+cell*(times?at:j),x=left+span/2;
 const c=i+1,accent=s.accents.includes(at),same=j>0&&s.beats[j-1][0]===n;
 if(!same&&j)path(d,'M'+left+' '+(y+3)+'v66',0,6,2);
 path(d,'M'+(left+2)+' '+(y+3)+'h'+(span-4)+'v65h-'+(span-4)+'Z',accent?c:8,n?accent?c+2:7:5,accent?2:1);
 if(n){
 label(d,x,y+23,show==='frets'?n+'/'+f:String(n));
 shaft(d,x,y+46,25,s.strokes![j]!,accent,c)
 }else label(d,x,y+41,'—');
 at+=len;
 })
 }
 d.alt+=' Вверху каждой ячейки '+(show==='frets'?'струна и лад.':'номер струны.')+' Заливка под нотой показывает акцент, прочерк обозначает паузу.';
 return d
}
export function route(a:Score){
 const ps=pitched(a)
 const d=draw('Движение по струнам во времени, шестая сверху. Номер лада в круге. '+ps.map(e=>e.b[0]+'/'+e.b[1]+' '+strokes[a.strokes![e.event]!]).join('. '));
 for(let i=0;i<6;i++){
 const y=19+24*i;
 path(d,'M61 '+y+'H643',8,6,2.4-i*.31);label(d,31,y+6,String(6-i))
 }
 const dx=547/Math.max(1,ps.length-1),at=ps.map((e,i)=>[82+dx*i,19+(6-e.b[0])*24]);
 path(d,'M'+at.map(p=>p.join(' ')).join('L'),0);
 at.forEach(([x,y],i)=>{
 const e=ps[i],hot=a.accents.includes(e.tick),p=a.strokes![e.event]!,c=hot?2:1;
 dot(d,x,y,12,c,hot?4:7);label(d,x,y+6,''+e.b[1])
 shaft(d,x-19,y,26,p,hot,c)
 })
 return d
}
function pick(d:LineDrawing,x:number,y:number,scale:number,spin:number,c:number){
 const u=(X:number,Y:number)=>Math.round(x+scale*(X*Math.cos(spin)-Y*Math.sin(spin)))+' '+Math.round(y+scale*(Y*Math.cos(spin)+X*Math.sin(spin)));
 path(d,'M'+u(0,0)+'Q'+u(-19,-4)+' '+u(-49,-64)+'C'+u(-85,-136)+' '+u(84,-135)+' '+u(48,-64)+'Q'+u(18,-4)+' '+u(0,0)+'Z',c,c+2,2.6)
 path(d,'M'+u(-15,-24)+'Q'+u(0,-13)+' '+u(16,-24),c,6,1.5)
}
export const alternate:PlateMaker=(k,a,b)=>{
 if(k===1){
 const d=draw('Три струны в порядке от толстой к тонкой. Медиатор идёт через третью вниз к второй или вверх к четвёртой.');
 for(let j=0;j<3;j++){
 const y=22+57*j;label(d,38,y+6,String(4-j));path(d,'M70 '+y+'H628',0,6,3-j*.7)
 }
 pick(d,185,45,.53,-1.48,1);pick(d,485,113,.53,-1.68,2)
 shaft(d,185,83,61,'d',true,1);shaft(d,485,76,61,'u',true,2);
 label(d,260,108,'вниз');label(d,562,63,'вверх')
 return d;
 }
 if(k===2||k===3){
 const side=k===2;
 const d=draw(side?'Вид вдоль струны. Два одинаковых кончика пересекают её на разную глубину.':'Вид сверху на деку. Лежащий вдоль струны край и повёрнутый край. Дуга показывает направление поворота.');
 for(let i=0;i<2;i++){
 const x=167+i*319,c=i+1;
 if(side){
 path(d,'M'+(x-124)+' 74h248',8,6,1.5)
 pick(d,x,i?107:86,.61,.18,c);dot(d,x-10,74,8,0,7)
 path(d,'M'+(x+38)+' 74h16v'+(i?33:12)+'h-16',c,6,3)
 label(d,x,143,i?'глубже':'мельче')
 }else{
 path(d,'M'+(x-134)+' 53h268',0,6,4)
 if(i){path(d,'M'+(x-61)+' 25l133 51l-6 16l-133 -51Z',c,4);path(d,'M'+(x+99)+' 53q0 17 -10 36l-3 -11m3 11l10 -3',c)}
 else path(d,'M'+(x-74)+' 44h148v18h-148Z',c,3)
 label(d,x,129,i?'сначала ребро':'прямо')
 }
 }
 return d
 }
 if(k===9||k===10){
 const inside=k===9,d=draw('Вид вдоль струн, третья слева, вторая справа. '+(inside?'Удары из промежутка наружу.':'Удары снаружи к середине.'))
 label(d,332,23,inside?'из середины':'с двух сторон')
 for(let i=0;i<2;i++){
 const x=i?451:207,dir=(i?1:-1)*(inside?1:-1),c=i+1;
 label(d,x,91,String(3-i));
 path(d,'M'+(x-88*dir)+' 67q'+(88*dir)+' 34 '+(176*dir)+' 0l'+(-dir*15)+' 2m'+(dir*15)+' -2l'+(-dir*2)+' 15',c,6,3.5)
 dot(d,x,84,14,0,7);label(d,x,137,dir>0?'вниз':'вверх',c)
 }
 return d
 }
 if(k===11||k===12||k===14){
 const d=draw('Срез вдоль струн, дека внизу. '+(k===11?'Уход наверх влево после движения к толстым.':k===12?'Уход наверх вправо после движения к тонким.':'Оба конца дуги над уровнем струн.'));
 path(d,'M30 82H631M30 142H631',8,6,1.5)
 for(let j=0;j<5;j++)dot(d,82+j*124,82,10-j,0,5)
 const curve=k===14?'M240 37Q329 127 420 37':k===11?'M424 123L238 38':'M238 123L424 38';
 path(d,curve,2,6,4)
 if(k!==12)path(d,k===14?'M258 46l-18 -9l3 19':'M258 35l-20 3l11 16',2,6,3)
 if(k!==11)path(d,k===14?'M402 46l18 -9l-3 19':'M406 35l18 3l-9 16',2,6,3)
 label(d,97,36,'к толстым');label(d,550,36,'к тонким');label(d,331,24,k===11?'USX':k===12?'DSX':'DBX',1)
 label(d,98,132,'дека');return d
 }
 return [7,15,18,21].includes(k)?route(a):strokeRows(a,b,[4,6,16].includes(k)?'ticks':[5,13,19,20].includes(k)?'frets':'strings')
}
