import { useEffect, useMemo, useState } from 'react';
import { reportTool } from '../tool-report';
import { evaluate, reportData, type Result } from './analysis';
import { Setup, Sources } from './Controls';
import { Monitor } from './Monitor';
import {
  chooseMode,
  decimal,
  initial,
  instruction,
  isMode,
  modes,
  target,
  type Mode,
  type Settings,
} from './settings';
import { isDemo, type Recording } from './source';
import { usePracticeAudio } from './use-practice-audio';
import '../school.css';
import './tuner.css';

function Feedback({ result, take, s }: { result: Result; take: Recording; s: Settings }) {
  const [status, setStatus] = useState<boolean>();
  useEffect(() => setStatus(undefined), [take, s]);
  const example = isDemo(take.source);
  return (
    <section className="tn-feedback" aria-label="Разбор записи" data-testid="tuner-feedback">
      <div className="tn-score">
        <div role="status">
          <span className="label">
            {example ? 'Демо' : 'Дубль'}
            {result.until > 0 ? ' · ' + decimal(result.from, 2) + '–' + decimal(result.until, 2) + ' с' : ''}
          </span>
          <h2>{result.title}</h2>
        </div>
        {result.score !== null && (
          <strong aria-label={'Оценка ' + result.score + ' из 100'}>
            {result.score}
            <small> / 100</small>
          </strong>
        )}
      </div>
      {result.metrics.length > 0 && (
        <dl>
          {result.metrics.map(([title, value]) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <p>{result.comment}</p>
      {result.warning && <p className="tn-notice">{result.warning}</p>}
      {example ? (
        <p className="dm-caption">
          Это учебный звук. Для личного результата сыграйте сами или откройте свою запись.
        </p>
      ) : (
        result.score !== null && (
          <div className="tn-store">
            <button
              type="button"
              className="btn ink"
              disabled={status === true}
              onClick={() => setStatus(reportTool(reportData(s, result)))}
            >
              {status ? 'Результат сохранён' : 'Сохранить результат'}
            </button>
            <span role="status" className="dm-caption">
              {status === true
                ? 'В журнал добавлены только оценка и параметры упражнения.'
                : status === false
                  ? 'Браузер заблокировал сохранение результата.'
                  : 'В журнал попадут оценка и параметры. Сам звук останется только на этой вкладке.'}
            </span>
          </div>
        )
      )}
    </section>
  );
}
function Help({ s }: { s: Settings }) {
  const criteria = {
    tuner:
      'После атаки берём до 0,4 с в конце последней распознанной ноты. Оценка равна проценту измерений внутри допуска.',
    accuracy:
      'После атаки сравниваем с эталоном каждый отрезок последней распознанной ноты. Оценка равна проценту попаданий в допуск.',
    bend: 'В зачёте до 25 баллов за старт, до 35 за близость вершины к цели и до 40 за непрерывное удержание вершины в допуске в течение 0,4 с. Нужен слышимый плавный подъём. Вершину измеряем по тройкам отсчётов, чтобы короткий выброс не стал результатом.',
    stability:
      'Программа берёт самое долгое непрерывное попадание в допуск на последней ноте. Если требуется 2 с, за одну секунду получится 50 из 100. Пауза или выход из допуска прерывает отсчёт.',
  };
  return (
    <section className="tn-help" aria-label="Пояснения">
      <div>
        <span className="label">Короткая памятка</span>
        <h2>Как читать шкалу</h2>
      </div>
      <div>
        <details>
          <summary>Где ноль и как двигаться к цели?</summary>
          <p>
            Ноль соответствует выбранной ноте. Минус означает звук ниже цели, плюс выше. Один полутон содержит
            100 центов. Полоса отмечает ваш допуск по обе стороны нуля.
          </p>
          <p>
            Тюнер в режиме «Авто» выбирает ближайшую открытую по высоте. Если звук далёк от строя, выберите
            струну вручную. Сначала сверьте ноту и октаву с эталоном. Не пытайтесь исправить большую разницу
            резким поворотом колка.
          </p>
          <p>
            Короткая горизонтальная шкала показывает ближайшие 50 центов в каждую сторону. У края стрелка
            останавливается, число продолжает показывать разницу. Для бенда нижняя отметка на графике
            соответствует старту, нулевая линия показывает верхнюю ноту.
          </p>
        </details>
        <details>
          <summary>За что начисляются баллы?</summary>
          <p>{criteria[s.mode]}</p>
          <p>
            Настройка A4 задаёт частоту ля первой октавы, обычно 440 Гц. Все цели рассчитаны в равномерной
            темперации. Более строгий допуск даёт меньше места для естественных колебаний звука.
          </p>
          <p>
            Звук проверяется каждые 0,04 с. Берём последний непрерывный участок от 0,32 с и пропускаем первые
            два измерения. Длинные паузы, резкие скачки или слабый сигнал могут разделить дубль на несколько
            участков. В разборе указано точное время выбранного участка.
          </p>
          <p>
            Медиана делит измерения пополам. Размах 10–90% показывает, в какой полосе лежат средние 80%
            отсчётов. Числа отражают работу с этой конкретной целью. На слух также проверьте атаку, тембр и
            снятие звука.
          </p>
        </details>
        <details>
          <summary>Как записать ноту и бенд?</summary>
          <p>
            Сыграйте без фонограммы, перегруза и эха. Все остальные струны приглушите. Дайте звуку отзвучать,
            остановите запись и послушайте снова. Ползунок под графиком позволяет проверить высоту в нужной
            точке.
          </p>
          <p>
            Перед бендом послушайте обе ноты. На выбранной струне сыграйте сначала целевую высоту обычным
            прижимом на один или два лада дальше, если они доступны. Вернитесь к исходной ноте и тяните плавно.
            Если струна сопротивляется, возьмите меньший интервал или потренируйте переход слайдом.
          </p>
          <p>
            Распознаётся одна основная частота. Из звука нельзя надёжно узнать номер струны, отличить бенд от
            слайда или выяснить причину неточного строя. Аккорды, фон, вибрато и сильные обертоны могут вызвать
            скачок на октаву или пропуск. На басу микрофон телефона иногда теряет низ.
          </p>
        </details>
        <details>
          <summary>Почему микрофон недоступен и где хранится запись?</summary>
          <p>
            Откройте сайт по HTTPS или на localhost и разрешите микрофон в браузере и системе. В локальной сети
            по HTTP можно открыть файл, например WAV, MP3 или M4A. Форматы зависят от браузера. В стерео
            анализируется более громкий канал. При смене струны во время записи тюнер продолжает слушать. Разбор
            учитывает последнюю выбранную цель.
          </p>
          <p>
            Микрофон работает только после вашего нажатия, до 30 с за один дубль. Звук обрабатывается в памяти
            вкладки. Нажмите «Удалить запись» или замените её следующим дублем. Аудио и имя файла не
            отправляются на сервер.
          </p>
        </details>
      </div>
    </section>
  );
}

export function Tuner() {
  const [s, set] = useState(initial);
  const audio = usePracticeAudio();
  function change(next: Settings) {
    if (next.mode !== s.mode || audio.activity !== 'live') audio.change(next);
    set(next);
  }
  function go(mode: Mode) {
    if (s.mode === mode) return;
    change(chooseMode(s, mode));
    const url = new URL(location.href);
    if (mode === 'tuner') url.searchParams.delete('mode');
    else url.searchParams.set('mode', mode);
    history.replaceState(history.state, '', url);
  }
  useEffect(() => {
    const m = new URL(location.href).searchParams.get('mode');
    if (isMode(m)) set(chooseMode(initial, m));
  }, []);
  const result = useMemo(() => (audio.take ? evaluate(audio.take.frames, s) : null), [audio.take, s]);
  const goal =
    result?.goal ?? target(s, audio.activity === 'live' ? audio.frames.at(-1)?.pitch?.hz : undefined);
  return (
    <div className="dm-school tn-lab">
      <header className="dm-band grain">
        <div className="wrap">
          <div className="tn-title">
            <div>
              <span className="dm-tag">Школа · Интонация</span>
              <h1>
                Гитарный <em>тюнер</em>
              </h1>
            </div>
            <p>Проверьте строй и высоту каждой ноты. Включите микрофон, откройте запись или попробуйте демо.</p>
          </div>
          <div role="group" className="tn-modes" aria-label="Режим занятия">
            {(Object.keys(modes) as Mode[]).map((m, i) => (
              <button type="button" key={m} aria-pressed={m === s.mode} onClick={() => go(m)}>
                <small aria-hidden="true">0{i + 1}</small>
                {modes[m]}
              </button>
            ))}
          </div>
        </div>
      </header>
      <div className="wrap tn-body">
        <div className="tn-lead">
          <p>{instruction(s, goal)}</p>
          <a href="#tuner-settings">К настройкам</a>
        </div>
        <div className="tn-desk">
          <div className="tn-work">
            <Sources s={s} audio={audio}>
              <Monitor s={s} audio={audio} result={result} />
            </Sources>
            {result && audio.take && !audio.busy && <Feedback s={s} take={audio.take} result={result} />}
          </div>
          <Setup s={s} audio={audio} goal={goal} update={(patch) => change({ ...s, ...patch })} />
        </div>
        <Help s={s} />
      </div>
    </div>
  );
}
