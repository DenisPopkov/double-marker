import {note,fingering,type Tone} from '../../../../src/academy/model';
import {page} from '../author';
import {eighths,pitched,quarterTempo,type Score,tableNote,take,duration,rounded,hz} from './score';
import {card,timeline} from './plots';

export const accompanimentPatterns=new WeakMap<ReturnType<typeof page>,string>();
export const chordVoicings: Record<string,string>={
 C:'x32010',C7:'x32310',Cmaj:'x32000',Cm:'x35543',D:'xx0232',D7:'xx0212',Dm:'xx0231',Dm7:'xx0211',Dmaj:'xx0222',
 E:'022100',E7:'020100',Em:'022000',Em7:'020000',F:'xx3211',Fmaj:'xx3210',Fm:'xx3111',F7:'131211',Fs:'244322',Fsm:'244222',
 G:'320003',G7:'320001',Gm:'355333',Gmaj:'320002',A:'x02220',Am:'x02210',A7:'x02020',Am7:'x02010',Amaj:'x02120',
 Bb:'x13331',B:'x24442',B7:'x21202',Bm:'x24432',Bm7:'x24232',Bdim:'x2323x',Bm5:'x2343x',Dm6:'xx0201',Gs:'466544',Cs:'x46664',Csm:'x46654',Eb:'xx1343',Esus:'022200',Asus:'x02230',Dsus:'xx0233'
};
function accompaniment(a:Score,s:string){
 const parts=s.trim().split(' ');
 const labels:string[]=[];
 const voices=parts.map((t):Tone=>{
 const [id,len]=t.split(':');
 const d=len?+len:a.ticks/parts.length;
 if(!(d>0)||!Number.isInteger(4*d))throw Error('Значение длительности '+s);
 if(id==='-'){labels.push('тишина'); return [[],d]}
 if(chordVoicings[id]||id.includes('x')){
 const shape=chordVoicings[id]??id;
 if(shape.length!==6)throw Error('Форма '+shape);
 labels.push(id.replace(/maj$/,'maj7').replace(/sus$/,'sus4').replace('Bm5','Bm7♭5').replace('Fs','F♯').replace('Gs','G♯').replace('Cs','C♯').replace('Bb','B♭'));
 return [fingering(shape).flatMap((f,i)=>f==='x'?[]:[a.tuning[i]+Number(f)]),d,.59]
 }
 if(!/^[1-6][0-9]{1,2}$/.test(id))throw Error('Неизвестная опора '+s);
 const string=Number(id[0]),fret=+id.slice(1);
 const n=a.tuning[6-string]+fret;
 if(n<36||n>90||fret>24)throw Error('Бас вне диапазона '+s);
 labels.push(note(n));
 return [[n],d,.68]
 });
 if(Math.abs(duration(voices)-a.ticks)>.001)throw Error('Длина опоры '+s);
 return {voices,labels}
}
const point=(s:Score,j:number)=>tableNote(pitched(s).at(j)!.b,s.tuning);
const chain=(s:Score)=>pitched(s).map(({m})=>note(m)).join(' · ');
const stretch=(a:Score)=>rounded(30*a.ticks/a.bpm,2);
const where=(t:number,bpm:number)=>rounded(t*30/bpm,2)+' с';
export function coach(a:Score,b:Score,k:number){
 const p=pitched(a),q=pitched(b),start=q[0],end=q.at(-1)!;
 const delta=start.m-p.at(-1)!.m;
 const longest=q.reduce((a,b)=>b.len>a.len?b:a);
 const high=q.reduce((a,b)=>b.m>a.m?b:a);
 const low=q.reduce((a,b)=>b.m<a.m?b:a);
 const transitions=q.slice(1).map((e,i)=>({e,before:q[i],d:Math.abs(e.b[0]-q[i].b[0])}));
 const jump=transitions.reduce((a,b)=>a.d>b.d?a:b,{e:start,before:start,d:0});
 const labels=(s:Score)=>s.voices.map(([ns,d,v])=>(ns.length?(v??1)<0?'шум':note(ns[0]):'пауза')+'×'+d).join(' / ');
 const gap=a.ticks-(p.at(-1)!.tick+p.at(-1)!.len)+start.tick;
 const stops=b.voices.filter(([p])=>!p.length).length;
 const sample=q[k%q.length];
 const prompts=[
 'Соедините конец исходного такта '+point(a,-1)+' с началом ответа '+point(b,0)+'. '+(delta===0?'Сохраните высоту и отдельно подготовьте повторное начало.':'Расстояние в полутонах равно '+Math.abs(delta)+', ход '+(delta>0?'вверх.':'вниз.'))+(gap?' Между ними выдержите паузу в '+eighths(gap)+'.':' Свободной доли на перестановку нет.'),
 'Прочитайте партию в окнах по одной восьмой. Цифра после знака умножения показывает число окон. '+labels(b)+'. Заранее покажите точку следующего звука.',
 'Дойдите до звука '+tableNote(longest.b,b.tuning)+'. Он начинается через '+where(longest.tick,b.bpm)+' от начала такта и занимает '+where(longest.len,b.bpm)+'. Держите внутренний счёт до конца этого участка.',
 jump.d?'Сначала соедините '+tableNote(jump.before.b,b.tuning)+' и '+tableNote(jump.e.b,b.tuning)+'. Расстояние в шагах между струнами равно '+jump.d+'. Подготовьте движение на подходе, затем верните окружающие ноты.':'Звучащие ноты лежат на одной струне. Проговорите номера ладов '+q.map(e=>e.b[1]).join(' · ')+'. '+(q.every(e=>!e.b[1])?'Все ноты открытые. Сосчитайте отдельные атаки, сохраняя пульс до тактовой черты.':'Наметьте положение руки для последнего звука до начала отсчёта.'),
 high.m===start.m?(low.m===high.m?'Все тоновые атаки приходятся на '+note(high.m)+'. Отделите число щипков от числа разных высот. Простучите только начала, сохранив промежутки между ними.':'Верхняя точка '+point(b,0)+' дана сразу. Найдите нижнюю — '+tableNote(low.b,b.tuning)+'. Расстояние в полутонах равно '+(high.m-low.m)+'. Напойте обе в подходящей октаве.'):'Сравните верхнюю точку ответа '+tableNote(high.b,b.tuning)+' с первой нотой '+point(b,0)+'. Разница в полутонах равна '+(high.m-start.m)+'. Спойте верх в удобной октаве и пропойте фразу целиком.',
 'Вместо гитары назовите по порядку все звучащие высоты. '+chain(b)+'. '+(stops?'Число знаков паузы — '+stops+'. В паузах держите пульс движением стопы.':'Знаков паузы в этом такте нет. Проверьте, не появилась ли случайная остановка на переходе.'),
 'На темпе '+b.bpm+' одна восьмая занимает около '+where(1,b.bpm)+'. Прослушайте три оборота без отсчёта и без промежутка. Их общая длина должна получиться около '+rounded(90*b.ticks/b.bpm,2)+' с.',
 'Найдите '+point(b,-1)+' в конце фразы. В равномерной темперации при A4 = 440 Гц это около '+rounded(hz(end.m))+' Гц. Напойте эту опору до игры. Вступите с '+point(b,0)+' и проверьте, дошла ли линия до цели.',
 'В точке '+tableNote(sample.b,b.tuning)+' замрите перед щипком. Номер тоновой атаки — '+(q.indexOf(sample)+1)+', время от начала — '+where(sample.tick,b.bpm)+'. При следующем проходе сохраните ощущение подготовки, убрав остановку.',
 ];
 return prompts[k%prompts.length]
}
export function ensemble(a:Score,b:Score,code:string,title:string,cue:string,k:number){
 const {voices,labels}=accompaniment(a,code);

 const p=pitched(a),q=pitched(b);
 const focus=q[k%q.length];
 let sum=0;
 const cell=voices.findIndex(([,d])=>{sum+=d;return sum>focus.tick});
 const response=point(b,0),last=point(b,-1),source=point(a,0),tail=point(a,-1);
 const d=rounded(30*focus.tick/b.bpm,2);
 const asks=[
 'Что слышно в сопровождении, когда в ответе звучит '+tableNote(focus.b,b.tuning)+' (тоновая атака № '+(k%q.length+1)+')? В четвёртой записи оставьте ведущую линию себе после первого такта.',
 'Сыграйте ответ на месте пропущенной партии. Сколько времени от начала всего примера до первой звучащей ноты ответа в темпе '+a.bpm+'?',
 'Во втором такте сыграйте только первую и последнюю высоты ответа, сохранив их адреса во времени. Чем замкнётся эта фраза при повторе с начала?',
 'Поменяйтесь ролями с записью. Напойте нижний звук сопровождения в удобном регистре. Назовите высоту ответа на позиции '+(k%q.length+1)+' среди тоновых атак и звук сопровождения под ней.',
 'Дважды включите только опору. В первом такте пропойте мотив про себя, во втором вступите с ответом точно по счёту. На какой струне ждёт первая высота?',
 'Дайте партнёру только рисунок сопровождения. Сколько нот играет ведущая партия за оба такта? Повторы считайте отдельно. Пропустите паузы и глухие удары.',
 'Зациклите два такта, заменяя последнюю звучащую ноту ответа беззвучным движением. На каком расстоянии от конца цикла пришлось бы её взять?',
 'Пройдите переход между фразами без паузы сверх написанной. Сравните конец первого мотива с первой высотой ответа. Укажите направление шага и его размер в полутонах.',
 ];
 const delta=q[0].m-p.at(-1)!.m;
 const backing=labels[cell]==='тишина'?'в сопровождении тишина':'звучит '+labels[cell];
 const pickup=p[0].tick?'В новом такте перед '+source+' '+a.voices.slice(0,p[0].event).map(([ns,d])=>(ns.length?'глухой удар':'пауза')+' ('+where(d,a.bpm)+')').join(', ')+'.':'';
 const checks=[
 'Точка '+note(focus.m)+' наступает через '+d+' с от начала второго такта. В этот момент '+backing+'. Сверяйте с дуэтом ответа.',
 'Около '+where(a.ticks+q[0].tick,a.bpm)+'. Начало ответа '+response+'. Первый такт длится '+stretch(a)+' с, даже если в конце есть тишина.',
 'Крайние высоты ответа — '+response+' и '+last+'. '+ (pickup || (last===source?'На новом круге повторите '+source+'.':'После '+last+' линия вновь идёт к '+source+'.'))+' Удержите только предписанные длительности.',
 'Нужна '+tableNote(focus.b,b.tuning)+', в этот момент '+backing+'. Ищите эту вертикаль через '+where(focus.tick,b.bpm)+' от начала ответа.',
 'Первая нота ответа — '+response+'. До неё от начала второго такта пройдёт '+where(q[0].tick,b.bpm)+'. Цикл замыкается через '+where(a.ticks+b.ticks,b.bpm)+'.',
 'В первой фразе '+p.length+', в ответе '+q.length+', всего '+(p.length+q.length)+'. Повторы считаются заново. Шумовые удары и паузы сюда не входят.',
 'Звук '+last+' начинается за '+where(b.ticks-q.at(-1)!.tick,b.bpm)+' до конца. Он занимает '+eighths(q.at(-1)!.len)+'. При повторе вернитесь на '+source+'.',
 tail+' → '+response+'. '+(delta===0?'Высота сохраняется, шаг равен нулю.':'Движение '+(delta>0?'вверх':'вниз')+', расстояние в полутонах равно '+Math.abs(delta)+'.')+' '+(pickup||'Начало следующего оборота — '+source+'.'),
 ];
 const muted:Tone[]=[[[],b.ticks]];
 const rows=voices.map((t,i)=>labels[i]+' × '+t[1]);
 const sourcePart=take(a,'Только опора',voices);
 const firstPart=take(a,'Дуэт с первым мотивом',a.voices,a.bpm,voices);
 const secondPart=take(b,'Дуэт с ответом',b.voices,b.bpm,voices);
 const open=take(a,'Сыграйте второй такт',[...a.voices,...muted],a.bpm,[...voices,...voices]);
 const played=labels.filter(l=>l!=='тишина');
 const f=card('Два такта · длительности в восьмых',
 'Партия|Первый звук|Последний звук;Мотив|'+source+'|'+tail+';Ответ|'+response+'|'+last+';Опора|'+(played[0]??'пауза')+'|'+(played.at(-1)??'пауза'),
 timeline(a,voices,'О','rhythm'));
 const direction=[
 'Сначала прослушайте опору, затем каждый мотив на её фоне.',
 'Отделите сопровождение от ведущей линии. Соедините две версии дуэта без дополнительной доли.',
 'Попробуйте сыграть партию со вторым музыкантом. В записях есть отдельно опора и две версии поверх неё.',
 'Напарник держит опору в удобном регистре или повторяет рисунок на второй гитаре. Допустима работа под запись.',
 ][k%4];
 const entry=page('Игра с партнёром','Дуэт · '+title,
 direction+' Мотив идёт от '+point(a,0)+' к '+tail+'. Границы ответа — '+response+' и '+last+'. Темп — '+quarterTempo(a.bpm) + '.',
 f,'На схеме А — ритм первого мотива, О — сопровождение. Высота столбика соответствует силе атаки. Опора повторяется оба такта. '+rows.join(' / ')+'.',
 cue+' '+asks[k%asks.length],checks[k%checks.length],[sourcePart,firstPart,secondPart,open]);
 accompanimentPatterns.set(entry,code);return entry
}
