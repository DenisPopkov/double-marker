import { workbookArt } from './workbook-art';
import { renderToStaticMarkup } from 'react-dom/server';
import sharp from 'sharp';
import {
  FingerDrawing,
  WindingDrawing,
  GuitarDrawing,
  PlugDrawing,
  parts,
  plugs,
} from '../../src/components/learn/Drawings';
import { photos } from '../../src/data/lesson-photos';
import { OPEN_MIDI, formatNote } from '../../src/music/guitar';

const pictures: Record<string, string> = {};
for (const key of new Set(Object.values(photos).map((p) => p[0]))) {
  const size = key === 'macro' ? 780 : key === 'acoustic' ? 640 : 720;
  const jpeg = await sharp('public/assets/' + key + '-' + size + '.avif')
    .resize({ width: 680, withoutEnlargement: true })
    .jpeg({ quality: 91, chromaSubsampling: '4:4:4' })
    .toBuffer();
  pictures[key] = 'data:image/jpeg;base64,' + jpeg.toString('base64');
}

export function drawing(id: string) {
  const aid = workbookArt(id);
  if (aid.kind === 'table') {
    const { name, cols, rows } = aid.table;
    return renderToStaticMarkup(
      <table className="aid-grid">
        <caption>{name}</caption>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([first, ...cells]) => (
            <tr key={first}>
              <th scope="row">{first}</th>
              {cells.map((s, i) => (
                <td key={i}>{s}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>,
    );
  }
  if (aid.kind === 'diagram') {
    const art = aid.diagram;
    return renderToStaticMarkup(
      <div className="drawing">
        <div
          className={id === 'sound-08' || id === 'harmony-01' ? 'dm-spatial' : undefined}
          role="img"
          aria-label={art.description}
          dangerouslySetInnerHTML={{ __html: art.svg }}
        />
        <div>
          <b>{art.title}</b>
          <p>{art.legend}</p>
        </div>
      </div>,
    );
  }
  if (aid.kind === 'parts')
    return renderToStaticMarkup(
      <div className="drawing parts">
        <GuitarDrawing />
        <div>
          {parts.map((part, n) => (
            <p key={n}>
              <strong>{n + 1}</strong> {part.label}
            </p>
          ))}
        </div>
      </div>,
    );
  if (aid.kind === 'finger')
    return renderToStaticMarkup(
      <div className="drawing">
        <FingerDrawing />
        <div>
          <b>{aid.title}</b>
          <p>{aid.legend}</p>
        </div>
      </div>,
    );
  if (aid.kind === 'winding')
    return renderToStaticMarkup(
      <div className="drawing">
        <WindingDrawing />
        <div>
          <b>{aid.title}</b>
          <p>{aid.legend}</p>
        </div>
      </div>,
    );
  if (aid.kind === 'plugs')
    return renderToStaticMarkup(
      <div className="drawing plugs">
        <div>
          {plugs.map(([key, title, detail], i) => (
            <div className="plug" key={key}>
              <strong>{key}</strong>
              <PlugDrawing plug={key + '-' + id} title={title} detail={detail} i={i} />
            </div>
          ))}
        </div>
        <div>
          <b>{aid.title}</b>
          <p>{aid.legend}</p>
        </div>
      </div>,
    );
  if (aid.kind === 'tuning')
    return renderToStaticMarkup(
      <div className="drawing tuning">
        <div>
          {[...OPEN_MIDI].reverse().map((n, i) => (
            <div key={n}>
              <span>{6 - i}</span>
              <strong>{formatNote(n)}</strong>
              <span>{formatNote(n, 'ru', 'sharp', false)}</span>
            </div>
          ))}
        </div>
        <div>
          <b>{aid.title}</b>
          <p>{aid.legend}</p>
        </div>
      </div>,
    );
  const [key, alt, caption] = aid.photo;
  return renderToStaticMarkup(
    <div className={'drawing shot shot-' + key}>
      <img data-dm-reflect={key !== 'boss' ? '' : undefined} loading="eager" alt={alt} src={pictures[key]} />
      <p>{caption}</p>
    </div>,
  );
}
