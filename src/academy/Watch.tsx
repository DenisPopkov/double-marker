import type { VideoTip } from './model';
export function Watch({ video, practice }: { video?: VideoTip; practice: () => void }) {
  if (!video) return null;
  const href =
    video.platform === 'YouTube'
      ? 'https://www.youtube.com/watch?v=' + video.ref + '&t=' + video.start + 's'
      : 'https://rutube.ru/video/' + video.ref + '/' + (video.start ? '?t=' + video.start : '');
  return (
    <aside className="ac-watch">
      <p className="eyebrow">Посмотри и проверь</p>
      <h3>{video.subject}</h3>
      <p className="ac-byline">
        {video.author} · {video.duration}
        {video.time ? ' · Фрагмент ' + video.time : ''}
      </p>
      <p>
        <b>До просмотра.</b> {video.before}
      </p>
      <a href={href} target="_blank" rel="noopener noreferrer">
        Смотреть оригинал на {video.platform || 'RUTUBE'} ↗
      </a>
      <p>
        <b>После.</b> {video.after}
      </p>
      <button type="button" className="ac-text" onClick={practice}>
        К упражнению →
      </button>
      <small>Видео откроется в новой вкладке. Задание можно выполнить по примеру из книги.</small>
    </aside>
  );
}
