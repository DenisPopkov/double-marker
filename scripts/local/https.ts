/** Owner command. Makes a disposable issuer, never changes the trust store or the router. */
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync,mkdtempSync,readFileSync,rmSync,renameSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {isIPv4} from 'node:net';
import {X509Certificate} from 'node:crypto';
import {loadConfig,loopback} from '../../server/config';
const cfg=loadConfig();
if(cfg.secure||cfg.proxy||!loopback(new URL(cfg.site).hostname))throw Error('Только для локальной копии без прокси.');
const base='.local/lan-https';
if(existsSync(base)){
 const ca=new X509Certificate(readFileSync(join(base,'DoubleMarker-LAN.cer')));
 console.info('Сертификат уже выпущен. SHA-256',ca.fingerprint256);
 console.info('Для замены сначала перенесите старую папку .local/lan-https в защищённое место.');
}else{
const list=['DNS:localhost','IP:127.0.0.1',...cfg.lanHosts.map(h=>isIPv4(h)?'IP:'+h:'DNS:'+h)];
mkdirSync('.local',{recursive:true,mode:0o700});
const temp=mkdtempSync('.local/issuer-');
const run=(...args:string[])=>execFileSync('openssl',args,{cwd:temp,stdio:['ignore','pipe','pipe']});
try{
 const before=process.umask(0o077);
 try{
 for(const key of ['issuer','server'])run('genpkey','-algorithm','EC','-pkeyopt','ec_paramgen_curve:P-256','-out',key+'.key');
 run('req','-new','-x509','-key','issuer.key','-sha256','-days','390','-subj','/CN=Double Marker Local Practice Only','-addext','basicConstraints=critical,CA:TRUE,pathlen:0','-addext','keyUsage=critical,keyCertSign,cRLSign','-addext','subjectKeyIdentifier=hash','-out','ca.pem');
 run('req','-new','-key','server.key','-subj','/CN=Double Marker Local Practice','-out','server.csr');
 writeFileSync(join(temp,'extensions'),['basicConstraints=critical,CA:FALSE','keyUsage=critical,digitalSignature','extendedKeyUsage=serverAuth','subjectAltName='+list.join(','),'authorityKeyIdentifier=keyid,issuer','subjectKeyIdentifier=hash'].join('\n')+'\n');
 run('x509','-req','-in','server.csr','-CA','ca.pem','-CAkey','issuer.key','-CAcreateserial','-days','360','-sha256','-extfile','extensions','-out','server.pem');
 rmSync(join(temp,'issuer.key'));
 run('verify','-purpose','sslserver','-CAfile','ca.pem','server.pem');
 run('x509','-in','ca.pem','-outform','DER','-out','DoubleMarker-LAN.cer');
 for(const name of ['extensions','ca.srl','server.csr'])rmSync(join(temp,name),{force:true});
 const info=new X509Certificate(readFileSync(join(temp,'ca.pem')));
 renameSync(temp,base);
 console.info('Сертификат для личного устройства',join(base,'DoubleMarker-LAN.cer'));
 console.info('SHA-256',info.fingerprint256);console.info('Имена сайта',list.join(', '));
 console.info('Ключ издателя удалён. Хранилище доверенных сертификатов системы не менялось.');
 }finally{process.umask(before)}
}finally{if(existsSync(temp))rmSync(temp,{recursive:true,force:true})}
}
