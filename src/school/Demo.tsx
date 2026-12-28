import { useRef, useState } from 'react';
import type { Chapter } from '../academy/model';
import type { Player } from '../academy/usePlayer';

export function Demo({ chapter, player }: { chapter: Chapter; player: Player }) {
  const shot = chapter.unit.project?.demo;
  const video = useRef<HTMLVideoElement>(null);
  const [playing, watch] = useState(false);
  const [bad, error] = useState(false);
  if (!shot || shot.chapter !== chapter.index) return null;
  async function seek(to: number) {
    if (!video.current) return;
    try {
      player.stop();
      video.current.currentTime = to;
      await video.current.play();
    } catch {
      error(true);
    }
  }
  return (
    <details
      id="video-practice"
      className="dm-film"
      onToggle={(e) => {
        if (!e.currentTarget.open) video.current?.pause();
        else {
          watch(true);
          if (location.hash === '#video-practice')
            requestAnimationFrame(() => video.current?.closest('details')?.scrollIntoView({ block: 'start' }));
        }
      }}
      open={new URLSearchParams(location.search).get('film') === '1' || undefined}
    >
      <summary>
        <span>▶ Видеопрактика · {Math.ceil(shot.seconds)} с</span> {shot.title}
      </summary>
      <div>
        <div>
          <p>{shot.task}</p>
          <div className="dm-pace">
            <button type="button" onClick={() => seek(0)}>
              С начала · {shot.bpm} BPM
            </button>
            <button type="button" onClick={() => seek(shot.slowAt)}>
              Медленно · {shot.slowBpm} BPM
            </button>
          </div>
          <p>{shot.follow}</p>
          <small>
            Звучит пример {shot.code}. Видеосхема показывает обе ориентации гитары. Перед каждым проходом четыре
            щелчка.
          </small>
        </div>
        {playing && (
          <video
            src={'/api/editions/' + chapter.id + '/demo.mp4'}
            aria-label={shot.title}
            ref={video}
            playsInline
            controls
            preload="metadata"
            onPlay={player.stop}
            onError={() => error(true)}
          />
        )}
      </div>
      {bad && (
        <p role="alert">Не удалось открыть видео. Воспользуйтесь аудиопримером {shot.code} в оглавлении.</p>
      )}
    </details>
  );
}
