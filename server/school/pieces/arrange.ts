import {songbook} from './songbook';
import {chords,beats,genres,mod,chordCode,parseBar,type Genre,type Piece} from './spec';
import {pattern} from '../../../src/school/band/model';
const alphabet='abcdefghijklmnopqrstuvw';
const sharp='C C# D D# E F F# G G# A A# B'.split(' '),flat='C Db D Eb E F Gb G Ab A Bb B'.split(' ');
const bright=[0,2,4,5,7,9,11],dark=[0,2,3,5,7,8,10];
function harmony(key:string,style:Genre,h:string){
 const {root,quality}=chordCode(key),minor=quality==='m';
 const scale=minor?dark:bright;
 const names=(key.includes('b')||(!(key.includes('#'))&&[3,5,8,10].includes(mod(root+(minor?3:0)))))?flat:sharp;
 const color=['bossa','jazz','soul','funk'].includes(style);
 const kinds=style==='blues'?(minor?['m7','','','m7','7','','']:['7','','','7','7','','']):
 style==='metal'||style==='rock'?Array<string>(7).fill('5'):
 color?(minor?['m7','m7b5','maj7','m7','7','maj7','7']:['maj7','m7','m7','maj7','7','m7','m7b5']):
 minor?['m','dim','','m','7','','']:['','m','m','','7','m','dim'];
 return {symbols:Array.from(h,d=>names[mod(root+scale[+d-1])]+kinds[+d-1]),pcs:scale.map(n=>mod(n+root)),names}
}
function signature(style:Genre,idx:number):Piece['meter']{
 if(style==='prog')return idx%2?'5/4':'7/8';
 if(style==='waltz')return '3/4';
 if(style==='folk')return idx%3===0?'4/4':'6/8';
 if(style==='neo'&&idx%4===0)return '3/4';
 if(style==='acoustic'&&idx%4===3)return '6/8';
 return '4/4'
}
const cells:Record<number,number[][]>={
 12:[[0,4,8],[0,2,6,10],[0,4,6,8,10],[2,4,6,10],[0,2,4,8],[0,6,8],[0,2,4,6,8,10],[0,2,6,8]],
 14:[[0,4,8,12],[0,2,4,8,10],[0,4,6,8,12],[2,4,6,10,12],[0,2,4,6,8,12],[0,6,8,10,12],[0,2,6,8,12],[0,4,8,10]],
 16:[[0,4,8,12],[0,2,6,8,14],[0,4,6,10,12],[2,4,8,10,14],[0,2,4,8,12,14],[0,6,8,12],[0,4,6,8,10,14],[0,2,6,12,14]],
 20:[[0,4,8,12,16],[0,2,6,8,12,18],[0,6,10,12,16],[2,4,8,12,14,18],[0,4,6,10,12,16],[0,8,12,16],[0,4,6,12,14,16,18],[0,2,6,8,14,18]]
};
const phraseShapes=[
 ['Вопрос','Встречная линия','Второе проведение','Каденция'],
 ['Вступление','Второй голос','Развитие','Реприза'],
 ['Зов','Ответ','Поворот','Финал'],
 ['Опора','Верхняя линия','Смена регистра','Возврат']
];
const unique=(xs:number[])=>[...new Set(xs)].sort((a,b)=>a-b);
function comp(style:Genre,signature:Piece['meter'],voice:number,k:number){
 const source=pattern(style,signature),units=beats[signature];
 const variation=(k%4===3?voice+3:k%4===1?voice+1:voice)%7;
 const line=source.slice();
 switch(variation){
 case 1:if(line.length>3)line.splice(1,1);break;
 case 2:line.push(units-2);break;
 case 3:if(line.length>2)line.pop();break;
 case 4:line.push(2,units-4);break;
 case 5:if(line.length>=4)line.splice(2,1);line.push(units-2);break;
 case 6:line.push(Math.floor(units/4)*2-2);break;
 }
 return unique(line)
}
const pitches=Array.from({length:25},(_,i)=>i+52);
function lineFor(symbols:string[],scale:number[],names:string[],figure:number[],meter:Piece['meter'],style:Genre,idx:number,solo:boolean){
 const size=beats[meter],swung=['jazz','blues'].includes(style);
 const off=['funk','soul','bossa','metal'].includes(style);
 const centre=solo?67:61;
 let previous=centre;
 return symbols.map((symbol,k)=>{
 const {root,quality}=chordCode(symbol),h=chords[quality].map(v=>mod(root+v));
 const group=Math.floor(k/4),phase=k%4,final=k===symbols.length-1;
 const turn=figure[(phase+group+idx)%figure.length];
 const contour=figure.map((_,n)=>figure[modIndex(n+(group%2?2:0)+phase,figure.length)]);
 const mirror=solo?!(group%2):group===2;
 const section=cells[size];
 const source=section[(turn+phase+idx+group*2+(solo?3:0))%section.length];
 let times=source.slice();
 if(off&&(solo||k%2))times=times.map((t,j)=>j%2&&t%4===0&&t>0?t-1:t);
 if(solo)times.push(2,size-2,Math.floor(size/4)*2);
 if(solo&&!swung&&k%2)times.push(size-3);
 if(!solo&&phase===3)times=times.filter(t=>t<size-2);
 if(final)times=solo?[0,2,4,size-6,size-4]:[0,4,size-4];
 times=unique(times);
 const events:string[]=[];
 if(times[0]>0)events.push('-:'+times[0]);
 times.forEach((at,j)=>{
 const n=contour[(j+(solo?1:0))%6];
 const degree=mirror?7-n:n-1;
 const aim=scale[degree%scale.length];
 const resolution=final&&j===times.length-1;
 const limit=resolution?[root]:j===0||at%4===0||j===times.length-1?h:unique([...scale,...h]);
 const seek=centre+(mirror?3.5-n:n-3.5)*1.78+(phase===1?2:phase===3?-1:0);
 const available=pitches.filter(v=>limit.includes(v%12));
 const cost=(v:number)=>Math.abs(v-seek)*.67+Math.abs(v-previous)*.35+(v===previous?2:0)-(v%12===aim?2.6:0);
 const pitch=available.sort((a,b)=>cost(a)-cost(b))[0];
 const d=(times[j+1]??size)-at;
 const rest=d>2&&(!solo&&phase===3&&j===times.length-1||off&&(j+turn)%4===1)?2:0;
 events.push(names[pitch%12]+(Math.floor(pitch/12)-1)+':'+(d-rest));
 if(rest)events.push('-:'+rest);previous=pitch;
 });
 return events.join(' ')
 })
}
function modIndex(n:number,m:number){return (n%m+m)%m}
const idea=(line:string)=>line.split(' ').filter(x=>x[0]!=='-').map(x=>x.split(':')[0]).join(' – ');
const rootName=(s:string)=>s.match(/^[A-G][#b]?/)![0];
function arrangement(style:Genre,s:string,i:number):Piece{
 const [code,plan,theme,title,leadIn]=s.split('|'),[key,speed]=code.split(' ');
 const {symbols,pcs,names}=harmony(key,style,plan);
 const meter=signature(style,i),base=genres.indexOf(style);
 const shape=[...theme].map(Number),idx=Number(theme.slice(-2))+i*3+base;
 const rhythm=symbols.map((_,k)=>comp(style,meter,idx,k));
 const form=phraseShapes[(base+i)%4].slice(0,symbols.length/4).map(n=>[n,4] as [string,number]);
 const melody=lineFor(symbols,pcs,names,shape,meter,style,idx,false);
 const solo=lineFor(symbols,pcs,names,shape,meter,style,idx,true);
 const pivot=(idx%(symbols.length-2))+1,first=symbols[pivot-1],second=symbols[pivot],finish=symbols.at(-1)!;
 const time=beats[meter],last=melody.length;
 const point=parseBar(melody[pivot],time).find(e=>e.midi!==null)!;
 const goal=idea(melody[pivot]).split(' – ')[0];
 const rhythmText=rhythm[pivot].map(x=>x+1).join(', ');
 const heading='«'+title+'». ';
 const tasks:Piece['tasks']=[
 heading+'Найдите в басу '+rootName(first)+' и '+rootName(second)+' в тактах '+pivot+' и '+(pivot+1)+'. Сыграйте на сменах только корни, затем сравните с дорожкой опор.',
 heading+'Такт '+(pivot+1)+' · '+second+'. Отметьте атаки на шагах '+rhythmText+' из '+time+' шестнадцатых. Глушите струны, затем верните аккорд.',
 heading+'Сначала спойте начало темы по звукам '+idea(melody[0])+'. В такте '+(pivot+1)+' войдите на '+goal+' с шага '+(point.step+1)+'.',
 heading+'Возьмите такт '+(pivot+1)+' соло отдельно. '+idea(solo[pivot])+'. Верните предыдущую опору '+first+' и сыграйте стык без паузы.'
 ];
 const improv='Оставьте ударные, бас и ритм. Ответьте на '+idea(melody[0])+' своими двумя нотами. Попадите в '+goal+' над '+second+' в такте '+(pivot+1)+'. В конце оставьте пространство под '+finish+'.';
 const check='Сверьте свою запись с тактом '+(pivot+1)+'. В теме прозвучат '+idea(melody[pivot])+'. В такте '+last+' проверьте бас '+rootName(finish)+' и ответ '+idea(solo[last-1])+'.';
 const grade=i<6?0:i<16?1:2;
 return {id:style+'-session-'+alphabet[i],title,style,key,meter,bpm:+speed,swing:style==='blues'||style==='jazz',chords:symbols,form,melody,solo,tasks,leadIn,improv,check,arrangement:{rhythm,groove:idx%19,grade}}
}
export const extended=genres.flatMap(style=>songbook[style].trim().split('\n').map((s,i)=>arrangement(style,s,i)));
