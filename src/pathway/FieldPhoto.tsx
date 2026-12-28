import {type Photo,photoInfo} from '../data/field';
import './field.css';
export function FieldPhoto({code,fold=false}:{code:Photo;fold?:boolean}){
 const p=photoInfo(code);
 const content=<figure className="field-photo"><img width="1280" height={p.height} src={p.src} loading="lazy" alt={p.alt}/>
 <figcaption>{p.desc}<small><a href={p.href} rel="noreferrer" target="_blank">{p.author} · Wikimedia Commons</a> · <a href={p.terms} rel="noreferrer" target="_blank">{p.license}</a></small></figcaption>
 </figure>;
 return fold?<details className="field-fold"><summary>Крупный план · фото</summary>{content}</details>:content;
}
