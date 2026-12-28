import {draw,label,dot,path,type PlateMaker} from './plots';
import {pitched} from './score'
import {note} from '../../../../src/academy/model'
const prompts:Record<number,string[][]>={
 6:[['А','Б','А','А'],['начало','отход','возврат','конец']],
 7:[['1','2','3','4'],['B2 → D3','E3 → G3','B3 → G3','E3 → D3']],
 10:[['C','Am'],['C3 → C4','A2 → C4']],
 11:[['конец','тембр'],['да, да, нет','нет, да, да']],
 12:[['В','О','П','Н'],['вся строка','опоры','первый звук','название']],
 14:[['А','Б','В'],['10 минут','5 минут','10 минут']],
 16:[['начало','середина','конец'],['верно','верно','рано']],
 17:[['старт','день 7','день 30'],['два','один','с помощью']],
 18:[['А','Б','Б','А'],['ля → ля','ре → ми','ре → ми','ля → ля']]
};
export function cards([top,bottom]:string[][],same=false){
 const dx=610/top.length;
 const d=draw('Карточки. '+top.map((t,i)=>t+' — '+bottom[i]).join('. '));
 top.forEach((t,i)=>{
 const x=25+i*dx,center=x+dx/2,c=same?t==='А'?1:2:i%2+1;
 path(d,'M'+(x+6)+' 15h'+(dx-12)+'v124h-'+(dx-12)+'Z',c,7);
 path(d,'M'+(x+6)+' 15h'+(dx-12)+'v57h-'+(dx-12)+'Z',c,c+2,2)
 label(d,center,51,t,c);label(d,center,111,bottom[i])
 })
 return d
}
export const memory:PlateMaker=(k,a,b)=>{
 if(prompts[k])return cards(prompts[k],k===6||k===18);
 if(k===3||k===5||k===8){
 const lines=[pitched(a),pitched(b)];
 const twins=k===8;
 const d=draw('Маршруты по щипкам. '+lines.map(l=>l.map(e=>note(e.m)).join(' → ')).join('. Второй вариант '));
 lines.forEach((l,i)=>{
 const x=(j:number)=>56+550*j/(l.length-1),root=l[0].m;
 const y=(j:number)=>twins?78-(l[j].m-root)*10:(i?111:42)-(l[j].m-root)*3;
 path(d,'M'+l.map((_,j)=>x(j)+' '+y(j)).join('L'),i+1);
 l.forEach((e,j)=>{
 if(twins&&i===1&&j!==5)return;
 const yy=y(j);
 dot(d,x(j),yy,6,i+1,i+3);
 label(d,x(j),twins&&j===5&&i?yy-13:yy+24,note(e.m))
 })
 });return d
 }
 const ticks=a.ticks;
 const d=draw(k===13?'Вторая строка отмечает перестановку третьего и четвёртого ладовых адресов.':'Верхняя полоса — опорные места, нижняя — '+(k===1?'попытка из таблицы.':k===2?'попытка с фа, занявшей паузу. Знак продолжения не означает нового щипка.':k===9?'маска на четырёх средних восьмых.':k===15?'пропуск двух атак и возврат.':'последовательность струн для руки.'));
 if(k===13){
 [[0,2,3,5,3,2],[0,2,5,3,3,2]].forEach((row,i)=>row.forEach((s,j)=>{
 const x=71+j*102,y=34+i*90;
 if(!i)path(d,'M'+x+' '+(y+18)+'L'+(x+(j===2?102:j===3?-102:0))+' '+(y+72),j===2||j===3?2:8);
 dot(d,x,y,18,j===2||j===3?2:1,j===2||j===3?4:3);label(d,x,y+6,''+s)
 }))
 return d;
 }
 const w=604/ticks;
 const play=pitched(a);
 for(let j=0;j<ticks;j++){
 const x=28+w*(j+.5);
 label(d,x,21,''+(j+1));
 for(const i of [0,1]){
 const y=33+i*63;
 const e=play.find(e=>e.tick===j);
 const down=i&&k===1?j===4?play.at(-1):j===6?undefined:e:e;
 const hide=i&&((k===9&&j>=2&&j<6)||(k===15&&[2,3].includes(j)));
 const s=hide?(k===9?'?':'—'):down?(i&&k===4?'стр. '+down.b[0]:note(down.m)):k===2?(j===4&&!i?'пауза':'тянем'):'';
 path(d,'M'+(x-w/2+1.6)+' '+y+'h'+(w-3.2)+'v47h-'+(w-3.2)+'Z',hide?0:i+1,hide?5:s?i+3:7,1.7);
 if(s)label(d,x,y+30,s);
 }
 }
 d.alt+=' Высоты мотива по началам восьмых. '+play.map(e=>String(e.tick+1)+' — '+note(e.m)).join(', ')+'.';
 return d;
}
