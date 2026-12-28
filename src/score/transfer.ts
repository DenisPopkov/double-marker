import {siteUrl} from '../lib/host';
import {safeScore,type Chart} from './model';
const key='dm.score.transfer';
export function sendScore(c:Chart){
 try{
 if(!safeScore(c))return false;
 sessionStorage.setItem(key,JSON.stringify(c));location.assign(siteUrl('/school/score/?exercise=own'));return true;
 }catch{return false}
}
export function incomingScore(){
 try{
 const c=JSON.parse(sessionStorage.getItem(key)||'null');
 return safeScore(c)?c:undefined;
 }catch{return}
}
export function sendToListener(c:Chart,track:number,k:number){
 try{
 if(!safeScore(c)||!c.tracks[track].bars[k]?.length)return false;
 const data={...c,tracks:[{...c.tracks[track],bars:[c.tracks[track].bars[k]]}]};
 sessionStorage.setItem('dm.score.listen',JSON.stringify(data));
 location.assign(siteUrl('/school/listener/?exercise=mine&tempo='+Math.max(42,Math.min(c.tempo,150))));return true
 }catch{return false}
}
export function incomingBar(){
 try{
 const c=JSON.parse(sessionStorage.getItem('dm.score.listen')||'null');
 if(safeScore(c)&&c.tracks.length===1&&c.tracks[0].bars.length===1&&c.tracks[0].bars[0].length)return c
 }catch{return}
}
