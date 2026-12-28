import type {Clip} from '../../src/academy/model';

/** Synthetic reference signals. Durations, rests and pitches stay on the same
 * clock as the guitar render. No waveform is sampled from a commercial device. */
export function referencePluck([kind,value]:NonNullable<Clip['reference']>,midi:number,size:number,rate:number){
 const wave=new Float32Array(size);
 const fundamental=440*2**((midi-69)/12), tau=Math.PI*2;
 const harmonics=kind==='partial'?[value]:kind==='pair'?[1,1+value/fundamental]:kind==='pitch'?[2**(value/1200)]:kind==='phase'?[1,1]:Array.from({length:kind==='upper'?value:12},(_,i)=>i+1);
 let weight=0;
 for(const [i,n] of harmonics.entries()){
 const frequency=n*fundamental;
 if(frequency>=rate*.47)continue;
 const phase=kind==='phase'&&i===1?value*Math.PI/180:0;
 const gain=kind==='pick'?Math.sin(Math.PI*n*value)/(n*n):kind==='sense'?Math.sin(Math.PI*n*value)/n:kind==='phase'||kind==='pair'||kind==='partial'||kind==='pitch'?1:1/n;
 const fall=kind==='decay'?value*(1+.12*(n-1)):kind==='pair'||kind==='phase'||kind==='partial'||kind==='pitch'?0.22:1+.3*n;
 weight+=Math.abs(gain);
 const amp=Math.exp(-fall/rate),omega=tau*frequency/rate;
 let x=Math.cos(phase),y=Math.sin(phase);
 const co=Math.cos(omega)*amp,si=Math.sin(omega)*amp;
 for(let j=0;j<size;j++){
 wave[j]+=gain*y;
 const next=x*co-y*si; y=y*co+x*si; x=next
 }
 }
 const g=.36/Math.max(.05,weight);
 for(let j=0;j<size;j++)wave[j]*=g*Math.min(1,j/(.003*rate));
 return wave
}
