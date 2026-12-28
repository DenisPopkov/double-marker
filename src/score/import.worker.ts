import {importAlpha} from './alpha';
import {importMidi} from './interchange';
import {safeScore} from './model';
self.onmessage=(event:MessageEvent<{data:Uint8Array;format:string}>)=>{
 try{
 const {data,format}=event.data;
 if(format==='json'){
 const score:unknown=JSON.parse(new TextDecoder().decode(data));if(!safeScore(score))throw Error('Некорректный проект.');
 self.postMessage({score,notice:'Проект открыт целиком.'});return
 }
 if(format==='mid'||format==='midi'){self.postMessage(importMidi(data));return}
 if(!['gp','gp3','gp4','gp5','gpx','musicxml','mxl','xml'].includes(format))throw Error('Выберите файл партитуры.');
 self.postMessage(importAlpha(data));
 }catch(err){
 const message=err instanceof Error&&/^[А-ЯЁ]/.test(err.message)?err.message.slice(0,200):'Не удалось прочитать ноты. Проверьте формат и размер файла.';
 self.postMessage({error:message});
 }
}
