import {safeScore,type Chart} from './model';
import {midi,xml} from './interchange';
export const outputs={json:'Проект',mid:'MIDI',musicxml:'MusicXML',gp:'Guitar Pro 7'} as const;
export type Output=keyof typeof outputs;
export function saveBinary(filename:string,data:Uint8Array,mime='application/octet-stream'){
 const url=URL.createObjectURL(new Blob([new Uint8Array(data)],{type:mime}));
 const a=document.createElement('a');a.href=url;a.download=filename;a.hidden=true;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
export async function download(c:Chart,format:Output){
 const data=format==='json'?new TextEncoder().encode(JSON.stringify(c)):format==='mid'?midi(c):format==='musicxml'?xml(c):(await import('./alpha')).guitarPro(c);
 saveBinary((c.title.replace(/[^a-zа-яё0-9 _()-]/gi,'').trim()||'double-marker')+'.'+format,data,{json:'application/json',mid:'audio/midi',musicxml:'application/vnd.recordare.musicxml+xml',gp:'application/octet-stream'}[format]);
}
export async function readFile(f:File){
 if(f.size>4194304||f.size<10)throw Error('Выберите непустой файл до 4 МБ.');
 const data=new Uint8Array(await f.arrayBuffer());
 return new Promise<{score:Chart;notice:string}>((resolve,reject)=>{
 const worker=new Worker(new URL('./import.worker.ts',import.meta.url),{type:'module'});
 const id=window.setTimeout(()=>{worker.terminate();reject(Error('Импорт занял слишком много времени. Выберите более короткую партитуру.'))},12000);
 const close=()=>{clearTimeout(id);worker.terminate()};
 worker.onerror=()=>{close();reject(Error('Не удалось прочитать партитуру в браузере.'))};
 worker.onmessage=event=>{close();if(safeScore(event.data.score))resolve(event.data);else reject(Error(event.data.error||'Неподдерживаемая партитура.'))};
 worker.postMessage({data,format:f.name.toLowerCase().split('.').at(-1)},[data.buffer])
 })
}
