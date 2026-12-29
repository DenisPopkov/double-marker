import { labVisuals } from '../../src/data/lab-plates';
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
import { photos, tuningExamples, cableExamples } from '../../src/data/lesson-photos';
import { diagrams } from '../../src/data/study-diagrams';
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
  const art = diagrams[id] ?? labVisuals[id];
  const photo = photos[id];
  // Keep the book compact. Repeated photographs stay on the primary lesson.
  if (art)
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
  if (id === 'guitars-01')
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
  if (id === 'hands-07')
    return renderToStaticMarkup(
      <div className="drawing">
        <FingerDrawing />
        <div>
          <b>Прижатие струны</b>
          <p>
            Поставьте палец рядом с металлической полоской, чуть ближе к головке грифа. Струна должна коснуться
            металла.
          </p>
        </div>
      </div>,
    );
  if (id === 'sound-07')
    return renderToStaticMarkup(
      <div className="drawing">
        <WindingDrawing />
        <div>
          <b>Струна с обмоткой</b>
          <p>Слева показана готовая струна. Справа часть обмотки условно снята, чтобы показать сердечник.</p>
        </div>
      </div>,
    );
  if (cableExamples.includes(id))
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
          <b>Штекеры 6,35 мм</b>
          <p>
            На штекере TS одна изолирующая полоска, на TRS две. По форме штекера нельзя определить назначение
            кабеля.
          </p>
        </div>
      </div>,
    );
  if (tuningExamples.includes(id))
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
          <b>Стандартный строй</b>
          <p>Струны от толстой до тонкой. Число возле буквы означает октаву.</p>
        </div>
      </div>,
    );
  if (photo && !['hands-01', 'hands-04', 'pedals-03'].includes(id)) {
    const [key, alt, caption] = photo;
    return renderToStaticMarkup(
      <div className={'drawing shot shot-' + key}>
        <img data-dm-reflect={key !== 'boss' ? '' : undefined} loading="eager" alt={alt} src={pictures[key]} />
        <p>{caption}</p>
      </div>,
    );
  }
  return '';
}
