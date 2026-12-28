import { useEffect, useRef, useState } from 'react';
import { resultPath, roundPath, topics, type RoundConfig, type Score } from '../../music/challenge';
import ShareLink from './ShareLink';
import './result-card.css';

type Props = { score: Score; site: string; config?: RoundConfig };
export default function ResultCard({ score, site, config }: Props) {
  const link = resultPath(score, config);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);
  const count = useRef(0);
  const download = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    setPreview('');
    setProblem(false);
    setBusy(false);
    return () => {
      ++count.current;
    };
  }, [link, site]);
  useEffect(() => {
    if (!preview) return;
    download.current?.focus({ preventScroll: true });
    return () => URL.revokeObjectURL(preview);
  }, [preview]);
  async function make() {
    if (busy) return;
    const current = ++count.current;
    setBusy(true);
    setProblem(false);
    try {
      const { drawResult } = await import('./card-art');
      const image = await drawResult(score, site);
      if (current === count.current) setPreview(URL.createObjectURL(image));
    } catch {
      if (current === count.current) setProblem(true);
    } finally {
      if (current === count.current) setBusy(false);
    }
  }
  return (
    <section className="dm-card-maker">
      <div>
        <p className="eyebrow">На память</p>
        <h2>Карточка результата</h2>
        <p>
          На изображении будут тема и счёт. Имена и ответы в него не попадут. Сохраните картинку на устройстве и
          сами решите, кому её показать.
        </p>
        <div className="mt-actions">
          {preview ? (
            <a
              ref={download}
              className="btn ink"
              href={preview}
              download={'dvoynaya-metka-' + score.mode + '-' + score.points + '-of-' + score.total + '.png'}
            >
              Скачать PNG ↓
            </a>
          ) : (
            <button type="button" className="btn ink" disabled={busy} onClick={make}>
              {busy ? 'Готовим…' : 'Создать карточку PNG'}
            </button>
          )}
          <span>1080 × 1350</span>
        </div>
        <p role="status">
          {problem
            ? 'Не получилось подготовить изображение. Попробуйте ещё раз или скопируйте ссылку.'
            : preview
              ? 'Карточка готова. На телефоне можно также удерживать картинку для сохранения.'
              : ''}
        </p>
        <ShareLink path={link} label="Ссылка с результатом" />
        <ShareLink path={config ? roundPath(config) : '/diagnostic/'} label="Задание без результата" />
      </div>
      {preview ? (
        <img
          className="rc-preview"
          width={1080}
          height={1350}
          src={preview}
          alt={topics[score.mode].title + '. Верно ' + score.points + ' из ' + score.total}
        />
      ) : (
        <div className="rc-paper" aria-hidden="true" style={{ backgroundColor: topics[score.mode].accent }}>
          <img src={'/assets/etch-' + topics[score.mode].art + '.webp'} alt="" width={320} height={320} />
          <span>Мой результат</span>
        </div>
      )}
    </section>
  );
}
