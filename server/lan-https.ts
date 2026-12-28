import QRCode from 'qrcode';
import {type Config,loopback} from './config';
import {createServer} from 'node:https';
import {X509Certificate} from 'node:crypto';
import {isIPv4} from 'node:net';
import {readFileSync,existsSync} from 'node:fs';
import type {App} from './app';
import {missing} from './common';
export function prepareLan(cfg:Config,enabled:boolean){
 if(!enabled||cfg.secure||cfg.proxy||!cfg.lanHttpsPort||!loopback(new URL(cfg.site).hostname))return;
 const dir='.local/lan-https/';
 if(!existsSync(dir+'server.pem'))return;
 try{
 const cert=readFileSync(dir+'server.pem');
 const authority=new X509Certificate(readFileSync(dir+'DoubleMarker-LAN.cer'));
 const leaf=new X509Certificate(cert);
 if(!leaf.verify(authority.publicKey)||Date.parse(leaf.validTo)<=Date.now()||Date.parse(leaf.validFrom)>Date.now())throw Error('Проверьте дату и издателя');
 const server=createServer({cert,key:readFileSync(dir+'server.key'),minVersion:'TLSv1.2',requestTimeout:30000,headersTimeout:15000});
 const port=cfg.lanHttpsPort;
 const hosts=()=>cfg.lanHosts.filter(h=>isIPv4(h)?!!leaf.checkIP(h):!!leaf.checkHost(h));
 return {server,port,hosts,until:new Date(leaf.validTo).toISOString(),fingerprint:authority.fingerprint256};
 }catch{
 console.warn('Сертификат для домашней сети недействителен. Сохраняю HTTP. Инструкция в docs/academy/mobile.md.');
 }
}
export type LanListener=ReturnType<typeof prepareLan>;
export function registerDevice(app:App,secure:LanListener){
 app.get('/api/lan/device',async()=>{
 if(!secure?.server.listening)throw missing();
 const urls=secure.hosts().map(h=>'https://'+h+':'+secure.port+'/');
const qr=urls[0]?await QRCode.toDataURL(urls[0]+'school/device/',{margin:3,width:280,errorCorrectionLevel:'M'}):undefined;
return {urls,qr,until:secure.until,fingerprint:secure.fingerprint};
 });
}
export async function serveLan(app:App,cfg:Config,secure:LanListener){
 if(!secure)return;
 const {server,port}=secure;
 server.on('request',(req,res)=>app.server.emit('request',req,res));
 await new Promise<void>(finish=>{
 server.on('error',()=>{console.warn('Не удалось запустить второй порт HTTPS. Сайт по HTTP доступен.');finish()});
 server.listen(port,cfg.webHost,()=>{
 for(const host of ['localhost',...secure.hosts()])console.info('HTTPS · https://'+host+':'+port+'/');
 finish();
 });
 });
}
