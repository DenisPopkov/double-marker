import { useState, useEffect, useRef } from 'react';
import { profile, setHand } from './profile';
import type { HandPhoto } from './hand-photos';
import './hands.css';
type HandVideo = HandPhoto & { poster: string; seconds: number };
export type PictureSet = { photos: HandPhoto[]; videos?: HandVideo[] };
export function Handed() {
  const [left, set] = useState(false);
  useEffect(() => {
    const update = () => set(document.documentElement.dataset.dmHand === 'left' || profile().hand === 'left');
    update();
    const keys = ['dm:learn', 'dm:intro', 'dm:sync', 'storage', 'dm:hand'];
    keys.forEach((k) => window.addEventListener(k, update));
    return () => keys.forEach((k) => window.removeEventListener(k, update));
  }, []);
  return (
    <button
      className="dm-left"
      aria-pressed={left}
      type="button"
      onClick={() => {
        setHand(!left);
        set(!left);
      }}
    >
      {left ? '✓ ' : ''}Для левшей
    </button>
  );
}
export function HandView({ set }: { set: PictureSet }) {
  const [index, pick] = useState(0);
  const [slow, change] = useState(false);
  const vid = useRef<HTMLVideoElement>(null);
  const image = set.photos[index],
    video = set.videos?.[index - set.photos.length],
    item = image ?? video;
  if (!item) return null;
  return (
    <details
      className="dm-hands"
      onToggle={(e) => {
        if (!e.currentTarget.open) vid.current?.pause();
      }}
    >
      <summary>Руки крупным планом · {set.videos?.length ? 'фото и видео' : 'фото'}</summary>
      <div>
        <div role="group" aria-label="Выбрать ракурс">
          {[...set.photos, ...(set.videos ?? [])].map((shot, i) => (
            <button type="button" key={i} aria-pressed={i === index} onClick={() => pick(i)}>
              {i >= set.photos.length ? '▶ ' : ''}
              {shot.caption}
            </button>
          ))}
        </div>
        <figure>
          {image ? (
            <img alt={image.alt} src={image.src} loading="lazy" width={image.width} height={image.height} />
          ) : (
            video && (
              <video
                key={video.src}
                ref={vid}
                src={video.src}
                poster={video.poster}
                muted
                aria-label={video.alt}
                preload="none"
                playsInline
                controls
                loop
                onLoadedMetadata={(e) => (e.currentTarget.playbackRate = slow ? 0.5 : 1)}
              />
            )
          )}
          <figcaption>
            <h4>{item.caption}</h4>
            <p>{item.tip}</p>
            <div>
              <Handed />
              {video && (
                <button
                  type="button"
                  aria-pressed={slow}
                  onClick={() => {
                    if (vid.current) vid.current.playbackRate = slow ? 1 : 0.5;
                    change(!slow);
                  }}
                >
                  {slow ? 'Обычная скорость' : 'Замедлить вдвое'}
                </button>
              )}
            </div>
            <small>
              {video ? 'Кадры без звука. ' : ''}
              <a href={item.source} target="_blank" rel="noreferrer">
                {item.credit}
              </a>{' '}
              ·{' '}
              <a href={item.licenseUrl} target="_blank" rel="noreferrer">
                {item.license}
              </a>{' '}
              <span className="dm-mirror">· Изображение отражено по горизонтали</span>
            </small>
            <p className="dm-shot-link">
              <a href={'/school/hands/?lesson=' + lessonFor(item.src)}>Посмотреть с трёх ракурсов ↗</a>
            </p>
          </figcaption>
        </figure>
      </div>
    </details>
  );
}

function lessonFor(src: string) {
  if (/pick|electric/.test(src)) return 'pick';
  if (/finger/.test(src)) return 'fingerstyle';
  if (/barre|chord-change/.test(src)) return 'barre';
  if (/leg-rest/.test(src)) return 'posture';
  return 'shift';
}
