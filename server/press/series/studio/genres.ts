import {draw,label,dot,path,type PlateMaker} from './plots'
import {type Score} from './score'
import {note} from '../../../../src/academy/model'
const events=(s:Score)=>{let t=0;
return s.voices.map(([v,len,m])=>{const start=t;t+=len;return {start,len,noise:(m??0)<0,pitch:v[0]}})}
const segments:Record<number,[string[],string[],number[]?,string[]?]>={
 1:[['такт А','такт Б'],['до середины','до цели'],[3,3],['1','2','3','4','5','6']],
 8:[['A','A','B'],['A7 · A7 · A7 · A7','D7 · D7 · A7 · A7','E7 · D7 · A7 · E7'],[4,4,4]],
 11:[['первый','второй','третий'],['А ведёт','Б ведёт','А ведёт']],
 17:[['А','А','Б'],['мотив','предупредить','снять на 4']],
 18:[['фрагмент','копия','копия'],['0 → 8','8 → 16','16 → 24'],[8,8,8]],
 19:[['бас','оба','с середины'],['4 удара','4 удара','4 удара'],[4,4,4]],
};
export const genres:PlateMaker=(k,a,b)=>{
 if(segments[k]){
 const [tags,text,sizes=tags.map(()=>1)]=segments[k],total=sizes.reduce((a,b)=>a+b);
 const d=draw('Следуйте слева направо. '+tags.map((t,i)=>t+' — '+text[i]).join('. '));
 const dx=602/total;
 let pos=0;
 tags.forEach((t,i)=>{
 const x=29+dx*pos,w=sizes[i]*dx,c=1+(i%2);
 path(d,'M'+(x+2)+' 14h'+(w-4)+'v76h-'+(w-4)+'Z',c,c+2,2);
 label(d,x+w/2,43,t,c);label(d,x+w/2,74,text[i]);pos+=sizes[i];
 })
 path(d,'M29 111H631',0);
 for(let j=0;j<total;j++){const x=29+dx*(j+.5);dot(d,x,111,4);label(d,x,142,''+(j+1))}
 return d
 }
 if(k===4||k===6||k===2){
 const n=k===4?12:k===6?4:3;
 const d=draw(k===4?'Номера отсчётов от единицы наверху и от двенадцати внизу. Выделены начала групп 3, 3, 2, 2, 2.':k===6?'Участники передают вопрос по кругу А, Б, В, Г и возвращаются к А.':'Три доли образуют оборот. У первой обведённый бас, затем два более лёгких созвучия.');
 if(k===4){
 for(let j=0;j<12;j++){
 const x=51+j*50,v=[0,3,6,8,10].includes(j);
 path(d,'M'+x+' 49V109',v?1:8,6,v?3:1);
 for(const i of [0,1]){
 const y=31+i*94;
 dot(d,x,y,17,v?i+1:8,v?i+3:7);label(d,x,y+6,''+(i?(j||12):j+1))
 }
 if(v)path(d,'M'+(x-23)+' 18V138',0)
 }
 return d
 }
 const pt=(i:number)=>[329+214*Math.cos(i*2*Math.PI/n+Math.PI),78+55*Math.sin(i*2*Math.PI/n+Math.PI)];
 for(let j=0;j<n;j++){
 const [x,y]=pt(j),[u,v]=pt(j+1),x2=x*.33+u*.67,y2=y*.33+v*.67,angle=Math.atan2(v-y,u-x);
 path(d,'M'+x+' '+y+'L'+u+' '+v,8);
 const wing=(a:number)=>(x2-Math.cos(a)*12)+' '+(y2-Math.sin(a)*12);
 path(d,'M'+wing(angle-.52)+'L'+x2+' '+y2+'L'+wing(angle+.52),1,6,3)
 }
 for(let j=0;j<n;j++){
 const [x,y]=pt(j);
 dot(d,x,y,j?19:22,j?1:2,j?3:4);
 label(d,x,y+6,k===6?'АБВГ'[j]:String(j+1));
 }
 if(k===2){label(d,52,83,'бас',2);label(d,567,36,'аккорд');label(d,567,133,'аккорд')}
 return d
 }
 if(k===3||k===10||k===5||k===13){
 const pairs=k===3||k===10;
 const rows=pairs?[a,b]:[a],total=a.ticks*rows.length;
 const d=draw((pairs?'Два такта и паузы на стыке. ':'Длительности одного такта. ')+rows.map(s=>events(s).map(e=>(e.pitch?note(e.pitch):'пауза')+' × '+e.len).join(', ')).join('. '));
 const step=598/total;
 for(let t=0;t<total;t++){label(d,31+step*(t+.5),22,String(t%a.ticks+1));path(d,'M'+(31+step*t)+' 31v96',t===a.ticks?2:8,6,t===a.ticks?3:1)}
 rows.forEach((s,j)=>{
 for(const e of events(s)){
 const x=31+step*(s.ticks*j+e.start),w=step*e.len,height=pairs?50:40+Math.min(38,e.len*12);
 path(d,'M'+(x+2)+' 110v-'+height+'h'+(w-4)+'v'+height+'Z',e.pitch?1+j:8,e.pitch?3+j:7);
 label(d,x+w*.5,116-height/2,e.pitch?note(e.pitch):'−');
 }
 label(d,31+step*s.ticks*(j+.5),148,pairs?(j?'ответ':'мотив'):'длительности в восьмых')
 })
 return d
 }
 const bass:Record<number,number[]>={7:[1,3,5,7],9:[1,3,4,6,7],15:[1,4,5,8],16:[1,3,5,7]};
 const under=bass[k];
 const list=(s:Score)=>events(s).filter(e=>e.pitch).map(e=>[e.start+1,e.noise?'×':'●'] as const);
 const pairs=[list(a),under?under.map(v=>[v,'●'] as const):list(b)];
 const names=under?['А','О']:['А','Б'];
 const d=draw('Показаны только начала. Круг — высота, крест — глухой удар. А — мотив. '+(under?'О — опора. ':'Б — ответ. ')+pairs.map((s,j)=>names[j]+': '+s.map(([n,t])=>String(n)+(t==='×'?' удар':'')).join(', ')).join('. '));
 const w=567/a.ticks;
 for(let i=0;i<a.ticks;i++){
 const x=60+w*(i+.5);label(d,x,21,String(i+1));
 const both=pairs.every(p=>p.some(q=>q[0]===i+1));
 if(both)path(d,'M'+(x-w*.34)+' 29h'+w*.68+'v120h-'+w*.68+'Z',8,5,1);
 for(let j=0;j<2;j++){
 const event=pairs[j].find(q=>q[0]===i+1),y=57+61*j;
 if(!i)label(d,26,y+5,names[j],j+1);
 if(!event){path(d,'M'+(x-9)+' '+y+'h18',8);continue}
 if(event[1]==='×')path(d,'M'+(x-11)+' '+(y-11)+'l22 22m0 -22l-22 22',j+1,6,4);
 else dot(d,x,y,14,j+1,j+3)
 }
 }
 return d
}
