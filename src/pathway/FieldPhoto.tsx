import {type Photo,photoInfo} from '../data/field';
import './field.css';
export function FieldPhoto({code,fold=false}:{code:Photo;fold?:boolean}){
 const p=photoInfo(code);
 const reflect=['pickup','tie','bass','peg','twelve','coil','guitar'].includes(code);
 const content=<figure className="field-photo"><img data-dm-reflect={reflect?"":undefined} width="1280" height={p.height} src={p.src} loading="lazy" alt={p.alt}/>
 <figcaption>{p.desc}<small><a href={p.href} rel="noreferrer" target="_blank">{p.author} · Wikimedia Commons</a> · <a href={p.terms} rel="noreferrer" target="_blank">{p.license}</a>{reflect&&<span data-dm-only="left"> · фото отражено по горизонтали</span>}</small></figcaption>
 </figure>;
 return fold?<details className="field-fold"><summary>Крупный план · фото</summary>{content}</details>:content;
}
