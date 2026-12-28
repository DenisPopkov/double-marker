import {expect,it} from 'vitest';
import {generateStudy,techniques,modes,defaults,scaleSet,studyParams,studyLink,type Study} from '../src/score/studies';
import {safeScore} from '../src/score/model';
import {pitch} from '../src/academy/model';
it('в 8640 вариантах совпадают лад, техника, аппликатура и длина каждого такта',()=>{
 const failed:Study[]=[];
 for(const tech of Object.keys(techniques) as Study['tech'][])for(const mode of Object.keys(modes) as Study['mode'][])for(let root=0;root<12;root++)for(const level of [0,1,2] as const)for(const seed of [9,5777,13865,754822,123498]){
 const p={tech,mode,root,level,tempo:66,bars:3,seed};
 const c=generateStudy(p),scale=scaleSet(p);
 let ok=safeScore(c);
 for(const row of c.tracks[0].bars){
 const notes=row.flatMap(x=>x.fingers.map(([s,f])=>pitch(s,f)));
 if(notes.some(n=>!scale.includes(n%12)))ok=false;
 for(let j=0;j<row.length;j+=2){
 const cell=row[j],[s,f]=cell.fingers[0],[n,l]=row[j+1]?.fingers[0]??[0,0];
 if(['slide','legato','bend'].includes(tech)&&(cell.fx!==tech||s!==n||f===l||f===0||l===0))ok=false;
 if(tech==='bend'&&l-f!==2)ok=false;
 if(tech==='across'&&Math.abs(s-n)!==1)ok=false;
 if(tech==='skipping'&&Math.abs(s-n)!==2)ok=false;
 if(tech==='hybrid'&&(s<4||n>3))ok=false;
 if(tech==='pairs'&&cell.fingers.length!==2)ok=false;
 }
 if(tech==='arpeggio'&&new Set(notes.map(n=>n%12)).size!==3)ok=false;
 }
 if(!ok)failed.push(p);
 }
 expect(failed.slice(0,2)).toEqual([])
});
it('ссылка воспроизводит партию, а изменение темпа не переписывает ноты',()=>{
 const p:Study={...defaults,seed:1974321,mode:'dorian',root:7,level:2};
 const q=studyParams(new URL(studyLink(p),'https://example.test').searchParams);
 expect(generateStudy(q)).toEqual(generateStudy(p));
 expect(generateStudy({...q,tempo:100}).tracks).toEqual(generateStudy(p).tracks);
});
