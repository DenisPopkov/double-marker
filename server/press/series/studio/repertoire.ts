import {draw,dot,path,label,type PlateMaker} from './plots'
import {cards} from './memory'
import {pitched} from './score'
import {note} from '../../../../src/academy/model'
export const repertoire:PlateMaker=(k,a,b)=>{
 if(k===15)return cards([['60','76','88'],['назвать','связать','проверить']])
 if(k===19){
 const d=draw('Четыре прохода вперёд от всё более ранней точки. Последние доли 15, затем четыре доли 16.');
 for(let n=0;n<6;n++){
 const x=121+86*n;
 label(d,x,25,(n<2?'15 · ':'16 · ')+((n+2)%4+1),n<2?1:2)
 path(d,'M'+(x-40)+' 33V149',n===2?2:8,6,n===2?3:1);
 }
 ;[4,3,2,0].forEach((start,i)=>{
 const x=121+86*start,y=51+29*i;
 path(d,'M'+x+' '+y+'H582m-10 -8l10 8l-10 8',0);dot(d,x,y,8);
 });return d
 }
 if(k===20){
 const d=draw('Шестнадцать тактов в четырёх группах. Начала групп при 88 четвертях в минуту. После 43,6 секунды — снятие.');
 for(let j=0;j<16;j++){
 const x=29+37*j,c=Math.floor(j/4)%2+1;
 path(d,'M'+x+' 30h34v55h-34Z',c,c+2,j%4?1.2:3)
 label(d,x+17,63,String(j+1));
 if(!(j%4))label(d,x+28,124,['0 с','10,9 с','21,8 с','32,7 с'][j/4])
 }
 label(d,606,124,'43,6 с')
 return d
 }
 const joined=k<=8;
 const events=[pitched(a),pitched(b)],h=joined?89:38;
 const all=events.flatMap(r=>r.map(e=>e.m));
 const lo=Math.min(...all),hi=Math.max(...all);
 const d=draw((joined?'Высоты и длительности двух тактов слева направо. ':'Две версии друг над другом. ')+'Длительности в восьмых. '+[a,b].map((s,i)=>(joined?'Такт '+(k*2-1+i):i?'Ответ':'Мотив')+'. '+s.voices.map(([ns,t])=>(ns.length?note(ns[0]):'пауза')+' × '+String(t).replace('.',',')).join(', ')).join('. '));
 events.forEach((row,i)=>{
 const left=joined?46+i*302:66,dy=joined?0:i*77,t=joined?37:22,w=(joined?299:558)/8;
 if(joined)label(d,left+150,21,'такт '+(k*2-1+i),i+1)
 else label(d,30,dy+46,i?'Б':'А',i+1)
 for(let n=0;n<=8;n++){
 const x=left+n*w;
 path(d,'M'+x+' '+(dy+t-8)+'v'+(h+16),n===4&&k>=9&&k<=12?2:n===0?0:8,6,n===4?2:n%2?.6:1.1)
 }
 for(const e of row){
 const x=left+w*e.tick,y=dy+t+Math.round((hi-e.m)*h/Math.max(1,hi-lo));
 const c=k===16&&(i?e.tick===6:e.tick===4)?2:i+1;
 const length=e.len*w;
 path(d,'M'+(x+3)+' '+y+'h'+(length-7),c,6,5)
 dot(d,x+5,y,(i?b:a).accents.includes(e.tick)?7:5,c,c+2)
 if(k===17||k===18)label(d,x+length/2,y-7,note(e.m))
 }
 if(joined)for(let n=0;n<4;n++)label(d,left+(2*n+1)*w,153,String(n+1))
 });
 return d
}
