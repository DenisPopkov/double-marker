import {draw,label,dot,path,linePlot,type PlateMaker} from './plots';
const layouts:Record<number,[number[],number[]]>={
 1:[[4,2,1,1],[2,2,2,2]],3:[[3,1,3,1],[2,3,1,2]],4:[[4,4,4,4],[1,1,1,1,4,2,2,4]],
 5:[[3,3],[2,2,2]],6:[[2,2,2],[3,3]],7:[[2,2,3],[3,2,2]],8:[[3,3,3,3],[4,4,4]],16:[[4,4,4],[3,3,3,3]],
 19:[[1,2,2,2,4,1],[1,6,4,1]]
};
export const maths:PlateMaker=(k)=>{
 if(layouts[k]){
 const rows=layouts[k];
 const total=rows[0].reduce((a,n)=>a+n);
 const x=(n:number)=>Math.round(28+n*604/total);
 const d=draw('Общая сетка из '+total+' клеток. Группы верхней строки '+rows[0].join(' + ')+', нижней '+rows[1].join(' + ')+'.');
 for(let n=0;n<total;n++)label(d,(x(n)+x(n+1))/2,19,''+(n+1));
 rows.forEach((row,i)=>{
 const y=31+i*61;
 let p=0;
 for(const n of row){
 path(d,'M'+(x(p)+2)+' '+y+'H'+(x(p+n)-2)+'v45H'+(x(p)+2)+'Z',i+1,3+i,2);
 label(d,(x(p)+x(p+n))/2,y+29,String(n));
 path(d,'M'+(x(p)+5)+' '+(y+3)+'v39',i+1,6,3);
 p+=n
 }
 });
 return d;
 }
 if(k===10||k===11){
 const values=k===10?[9,11,1]:[0,7,2,9,4,11,6,1,8,3,10,5,0];
 const d=draw('Остатки от деления на 12. '+values.join(' → ')+'.');
 const x=(n:number)=>55+50*n;
 for(let j=0;j<12;j++){dot(d,x(j),85,17,values.includes(j)?1:8,values.includes(j)?3:5);label(d,x(j),91,''+j)}
 values.slice(1).forEach((v,j)=>{
 const start=x(values[j]),end=x(v),sign=j%2?-1:1,base=85-sign*18;
 const angle=Math.atan2(sign*104,(end-start)/2);
 const head=(a:number)=> (end-10*Math.cos(a))+' '+(base-10*Math.sin(a));
 path(d,'M'+head(angle-.42)+'L'+end+' '+base+'L'+head(angle+.42),sign>0?1:2,6,2);
 path(d,'M'+start+' '+base+'Q'+(start+end)/2+' '+(base-sign*104)+' '+end+' '+base,sign>0?1:2,6,k===10?3:1.4)
 })
 return d
 }
 if(k===2||k===9||k===12||k===14){
 const pairs=k===2?['0','0,67','1,33','2','2,67']:k===9?['40','45','50','55','59','64']:k===12?['110','220','440','880','1760']:['−100','−50','0','+50','+100'];
 const labels=k===2?['старт','вторая','третья','четвёртая','конец']:k===9?['E2','A2','D3','G3','B3','E4']:k===12?['A2','A3','A4','A5','A6']:['415,30','427,47','440','452,89','466,16'];
 const d=draw((k===2?'Начала долей при темпе 90, секунды. ':k===9?'Номера открытых струн в MIDI. ':k===12?'Частоты звука ля в герцах. ':'Центы и герцы у ля. ')+pairs.map((t,i)=>t+' → '+labels[i]).join(', '));
 path(d,'M49 76H612',8);
 pairs.forEach((v,i)=>{
 const x=74+(k===9?(Number(v)-40)/24:i/(pairs.length-1))*510;
 dot(d,x,76,9,1);label(d,x,43,v,1);label(d,x,119,labels[i]);
 })
 return d;
 }
 if(k===13){
 const d=draw('Расстояния между ладами уменьшаются. XII делит длину пополам, XXIV оставляет четверть.');
 for(let j=0;j<6;j++)path(d,'M31 '+(40+j*11)+'H630',8,6,1+j*.32);
 for(let j=0;j<25;j++){
 const x=Math.round(31+600*(1-2**(-j/12)));
 path(d,'M'+x+' 28V108',j%12===0?2:1,6,j%12===0?5:1.5);
 if([0,1,3,5,7,9,12,17,24].includes(j))label(d,x,137,''+j)
 }
 return d;
 }
 if(k===15){
 const d=draw('При росте скорости от половинной до двойной длительность минуты меняется от 120 до 30 секунд.');
 path(d,'M64 9V125H610',0);
 linePlot(d,66,125,521,t=>-54/(.5+t*1.5),1);
 for(const [i,v] of [.5,1,1.5,2].entries()){const x=66+i*521/3;dot(d,x,125-54/v,4,2,4);label(d,x,150,v*100+' %');label(d,x+41,129-54/v,60/v+' с',1)}
 return d;
 }
 if(k===17){
 const d=draw('У каждого из трёх последовательных решений по две ветви. От одной вершины получается восемь окончаний.');
 for(let j=1;j<=3;j++)for(let i=0;i<2**j;i++){
 const x=31+j*184,y=(i+.5)*154/(2**j)+2,from=(Math.floor(i/2)+.5)*154/(2**(j-1))+2;
 path(d,'M'+(x-184)+' '+from+'L'+x+' '+y,i%2+1);dot(d,x,y,4,i%2+1,i%2+3);if(j===3)label(d,624,y+5,i.toString(2).padStart(3,'0').replaceAll('0','О').replaceAll('1','М'))
 }
 return d;
 }
 const d=draw('Первая серия — три попадания из пяти. Вторая серия — девять попаданий из десяти.');
 for(let i=0;i<2;i++){
 label(d,55,53+i*65,i?'9 / 10':'3 / 5');
 for(let j=0;j<(i?10:5);j++){const v=j<(i?9:3);dot(d,125+53*j,47+65*i,17,v?1:2,v?3:7);label(d,125+53*j,53+65*i,v?'+':'−')}
 }
 return d
}
