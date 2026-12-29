import {profile,setHand} from './profile';
import { useEffect, useId, useRef, useState } from 'react';
import { createPluck, type SoundOption } from '../music/strings';
import { IntroArt, IntroMark } from './intro-art';
import {
  finishIntro,
  instruments,
  openStrings,
  readIntro,
  saveIntro,
  stages,
  twoNotes,
  type Instrument,
  type IntroState,
} from './intro-state';
import './intro-style.css';

type Props = {
  stopChapter: () => void;
  chapterPlaying: boolean;
};

function Calendar() {
  return (
    <div className="i15-calendar">
      <a href="/school/month/">Первые 30 дней с гитарой →</a>
      <span>Начните сегодня и отмечайте пройденные дни. Перейти к любому занятию можно сразу.</span>
    </div>
  );
}

function advanceTo(element: HTMLElement | null | undefined) {
  if (!element) return;
  element.focus({ preventScroll: true });
  element.scrollIntoView({ behavior: 'instant', block: 'start' });
}

export function Intro({ stopChapter, chapterPlaying }: Props) {
  const body = useId();
  const title = useId();
  const intro = useRef<HTMLElement>(null);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const [state, display] = useState(readIntro);
  const latest = useRef(state);
  const { step, left, instrument, done } = state;
  const [expanded, expand] = useState(
    () => typeof location !== 'undefined' && new URLSearchParams(location.search).get('intro') === '1',
  );
  const [result, showResult] = useState(false);
  const [saved, remember] = useState(true);
  const [selected, select] = useState(6);
  const [playing, setPlaying] = useState('');
  const [audioError, error] = useState(false);
  const [sound] = useState(createPluck);
  const epoch = useRef(0);
  const electric = instrument === 'electric';
  const listen = instrument === 'none';
  const side = left ? 'левое' : 'правое';
  const neck = left ? 'правую' : 'левую';
  const completed = state.completedWith === 'none' ? 'Пройдено на слух' : 'Пройдено с гитарой';

  useEffect(()=>{
    const sync=()=>{
      const left=profile().hand==='left';
      if(left!==latest.current.left) {
        latest.current={...latest.current,left}; display(latest.current)
      }
    };
    sync();window.addEventListener('dm:hand',sync);
    return ()=>window.removeEventListener('dm:hand',sync)
  },[]);
  function change(patch: Partial<IntroState>) {
    const updated = { ...latest.current, ...patch };
    latest.current = updated;
    display(updated);
    if(patch.left!==undefined) setHand(patch.left);
    remember(saveIntro(updated));
  }
  function silence() {
    epoch.current++;
    sound.silence();
    setPlaying('');
  }
  async function hear(id: string, tone: SoundOption, string?: number) {
    if (chapterPlaying) stopChapter();
    silence();
    if (playing === id) return;
    window.dispatchEvent(new Event('dm:practice-sound'));
    const ticket = epoch.current;
    if (string) select(string);
    setPlaying(id);
    error(false);
    try {
      await sound.play(tone, () => setPlaying(''));
      if (epoch.current === ticket && string && !latest.current.heard.includes(string))
        change({ heard: [...latest.current.heard, string] });
    } catch {
      if (epoch.current === ticket) {
        silence();
        error(true);
      }
    }
  }
  useEffect(() => {
    if (chapterPlaying) silence();
  }, [chapterPlaying]);
  useEffect(() => {
    const frame = expanded ? requestAnimationFrame(() => advanceTo(intro.current)) : undefined;
    function hidden() {
      if (document.hidden) silence();
    }
    window.addEventListener('dm:narration', silence);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      window.removeEventListener('dm:narration', silence);
      document.removeEventListener('visibilitychange', hidden);
      epoch.current++;
      sound.release();
    };
  }, []);

  function toggle() {
    if (chapterPlaying) stopChapter();
    silence();
    showResult(false);
    expand(!expanded);
    const url = new URL(location.href);
    if (expanded) url.searchParams.delete('intro');
    else {
      url.searchParams.set('chapter', '1');
      url.searchParams.set('intro', '1');
    }
    history.replaceState(history.state, '', url);
    requestAnimationFrame(() => {
      if (expanded) {
        const chapter = intro.current?.closest('.ac-main')?.querySelector<HTMLElement>('.ac-heading h2');
        if (chapter) chapter.tabIndex = -1;
        advanceTo(chapter);
      } else advanceTo(intro.current);
    });
  }
  function go(n: number) {
    silence();
    error(false);
    if (n === stages.length) {
      change(finishIntro(latest.current));
      showResult(true);
    } else {
      change({ step: n });
      showResult(false);
    }
    requestAnimationFrame(() => advanceTo(stepHeading.current));
  }

  function toneButton(id: string, tone: SoundOption, label = tone.label) {
    return (
      <button type="button" key={id} aria-pressed={playing === id} onClick={() => hear(id, tone)}>
        <span aria-hidden="true">{playing === id ? '■' : '▶'}</span>
        {label}
      </button>
    );
  }
  const heading = [
    'С чем вы сегодня?',
    listen ? 'Примерьте посадку' : 'Как сесть с гитарой',
    'Один короткий штрих',
    listen ? 'Послушайте шесть струн' : 'Настройте шесть струн',
    'Две ля одной высоты',
    'Четыре ровных счёта',
  ][step];
  const caption = [
    left ? 'Вид спереди. У вас гриф смотрит вправо.' : 'Вид спереди. У вас гриф смотрит влево.',
    'Две опоры — бедро и предплечье.',
    'В сторону струн выступает только кончик медиатора.',
    'Шестая струна самая толстая. Первая звучит выше всех.',
    'Палец чуть ближе к пятому порожку, со стороны колков.',
    'Первая цифра указывает струну, вторая — лад. Ноль означает открытую струну.',
  ][step];

  return (
    <section
      ref={intro}
      tabIndex={-1}
      className="i15"
      data-intro={result ? 'result' : expanded ? step : 'closed'}
      aria-labelledby={title}
    >
      <div className="i15-top">
        <IntroMark />
        <div>
          <p className="label">{done ? completed : 'До первой главы · P01'}</p>
          <h2 id={title}>Первые 15 минут с гитарой</h2>
        </div>
        <button
          type="button"
          className="i15-toggle"
          onClick={toggle}
          aria-expanded={expanded}
          aria-controls={body}
        >
          {expanded
            ? 'К книге ↓'
            : step
              ? 'Продолжить · ' + (step + 1) + '/6'
              : done
                ? 'Повторить'
                : 'Начать с нуля →'}
        </button>
      </div>
      <div id={body} hidden={!expanded}>
        {expanded && result && (
          <div className="i15-result">
            <div>
              <h3 tabIndex={-1} ref={stepHeading}>
                {listen ? 'Услышали две ля' : 'Получилось сыграть две ля'}
              </h3>
              <p>
                {listen
                  ? 'С гитарой повторите опыт на пятой и шестой струнах. В первом разделе можно пока идти на слух.'
                  : 'Теперь попробуйте найти эти звуки без рисунка. В первом разделе книги разберёмся с номерами струн.'}
              </p>
              <div className="i15-actions">
                <button type="button" className="btn ink" onClick={toggle}>
                  К первому разделу ↓
                </button>
                <button type="button" className="i15-back" onClick={() => go(0)}>
                  Пройти ещё раз
                </button>
              </div>
            </div>
            <Calendar />
          </div>
        )}
        {expanded && !result && (
          <>
            <div className="i15-progress" aria-hidden="true">
              {stages.map(({ name }, i) => (
                <span key={name} data-on={i <= step} />
              ))}
            </div>
            <div className="i15-content">
              <div className="i15-head">
                <p className="label">
                  Шаг {step + 1} из 6 · {stages[step].minutes} мин
                </p>
                <h3 ref={stepHeading} tabIndex={-1}>
                  {heading}
                </h3>
              </div>
              <figure>
                <IntroArt step={step} left={left} electric={electric} selected={selected} playing={playing} />
                <figcaption>{caption}</figcaption>
                {step < 5 && (
                  <label className="i15-mirror">
                    <input
                      type="checkbox"
                      checked={left}
                      onChange={(e) => change({ left: e.target.checked })}
                    />
                    Схема для левши
                  </label>
                )}
              </figure>
              <div className="i15-copy" key={step}>
                {step === 0 && (
                  <>
                    <p>Сравним две ноты ля. Сыграйте их сами или послушайте примеры.</p>
                    <fieldset className="i15-choices">
                      <legend className="sr-only">Выберите инструмент</legend>
                      {Object.entries(instruments).map(([id, name]) => (
                        <label key={id}>
                          <input
                            className="sr-only"
                            name={body + '-kind'}
                            type="radio"
                            checked={instrument === id}
                            onChange={() => change({ instrument: id as Instrument, heard: [] })}
                          />
                          <span>{name}</span>
                        </label>
                      ))}
                    </fieldset>
                    <p className="i15-hint">
                      {listen
                        ? 'Подготовьте стул и включите звук. Когда появится гитара, повторите урок с ней.'
                        : electric
                          ? 'Нужны тюнер и медиатор. Можно без усилителя или на тихом чистом звуке.'
                          : 'Классическая гитара тоже подойдёт. Нужен тюнер. Можно играть большим пальцем.'}
                    </p>
                  </>
                )}
                {step === 1 && (
                  <>
                    <p>
                      Сядьте, поставьте стопы на пол.{' '}
                      {listen
                        ? 'Представьте гитару на коленях.'
                        : 'Положите гитару выемкой на ' + side + ' бедро.'}
                    </p>
                    <p>
                      Положите {side} предплечье на корпус. Слегка поднимите гриф и на секунду уберите с него{' '}
                      {neck} руку.
                    </p>
                    <p className="i15-hint">
                      {listen
                        ? 'Проверьте в зеркале, не поднялось ли одно плечо. Расслабьте кисти.'
                        : electric
                          ? 'Гриф перевешивает? Подтяните ремень, чтобы рука могла свободно двигаться.'
                          : 'Гитара съезжает? Придвиньте её к себе и расслабьте плечо.'}
                    </p>
                  </>
                )}
                {step === 2 && (
                  <>
                    <p>
                      Слегка согните указательный палец руки над струнами. Положите медиатор на бок пальца,
                      накройте большим. Оставьте снаружи пару миллиметров кончика.
                    </p>
                    <p>
                      {listen
                        ? 'Сведите пальцы так, будто держите медиатор. Поверните кисть вниз на ширину одной струны. Сравните долгий звук и короткий.'
                        : 'Коснитесь второй по толщине струны. Легко пройдите к следующей и остановитесь до неё. Можно сделать то же большим пальцем.'}
                    </p>
                    <div className="i15-audio">
                      {toneButton('open', openStrings[1].tone, 'Открытая ля')}
                      {toneButton('short', { ...openStrings[1].tone, colour: 'muted' }, 'Приглушённая ля')}
                    </div>
                    <p className="i15-hint">
                      {listen
                        ? 'Во втором примере вообразите, что после удара вы коснулись струны ребром ладони.'
                        : 'Дайте ноте прозвучать. Затем остановите её лёгким касанием ладони. Если медиатор цепляется, оставьте снаружи чуть меньше кончика.'}
                    </p>
                  </>
                )}
                {step === 3 && (
                  <>
                    <p>
                      {listen
                        ? 'Включите струны по очереди от 6 до 1. Найдите два ми. У них одно имя, а между ними две октавы.'
                        : 'Выберите на тюнере стандартный строй (A4 = 440 Гц). Сыграйте шестую струну без прижатия. Сравните с образцом.'}
                    </p>
                    <div className="i15-strings" role="group" aria-label="Открытые струны от толстой к тонкой">
                      {openStrings.map(({ string, pitch, name, tone }) => (
                        <button
                          type="button"
                          key={string}
                          aria-pressed={playing === 's' + string}
                          onClick={() => hear('s' + string, tone, string)}
                        >
                          <span className="sr-only">Струна </span>
                          <strong>{string}</strong>
                          <span>
                            {pitch}
                            {state.heard.includes(string) && <i aria-hidden="true" />}
                          </span>
                          <span className="sr-only">
                            , {name}
                            {state.heard.includes(string) ? ', уже слушали' : ''}
                          </span>
                        </button>
                      ))}
                    </div>
                    <p className="i15-caption">
                      Прослушано {state.heard.length} из 6. Образцы синтезированы. Микрофон здесь не
                      используется.
                    </p>
                    {listen ? (
                      <p className="i15-hint">
                        Снова включите струны 6 и 5. Вторая из них звучит выше. Запомните её ля.
                      </p>
                    ) : (
                      <>
                        <p>
                          Если тюнер показывает нужную ноту чуть ниже центра, слегка подтяните струну. Выше —
                          ослабьте. Сыграйте ещё раз и добейтесь центра. Повторите на остальных.
                        </p>
                        <details>
                          <summary>Как найти нужный колок</summary>
                          <p>
                            Проследите струну до её колка. Проверяйте высоту после каждого малого поворота. Если
                            струна уже тугая, тюнер показывает другую октаву или высота не меняется,
                            остановитесь и попросите помочь с настройкой.
                          </p>
                        </details>
                      </>
                    )}
                  </>
                )}
                {step === 4 && (
                  <>
                    <p>
                      {listen
                        ? 'Сначала послушайте пятую струну без прижатия. Затем шестую, прижатую на пятом ладу. Вторая нота ярче. Попробуйте напеть один ровный звук поверх обеих.'
                        : 'Сыграйте пятую струну без прижатия, дайте ей затихнуть. От начала грифа у колков отсчитайте пять металлических порожков. Прижмите шестую струну подушечкой у кончика пальца между четвёртым и пятым, ближе к пятому. Сыграйте.'}
                    </p>
                    <div className="i15-audio">{twoNotes.map((tone, i) => toneButton('a' + i, tone))}</div>
                    <p>
                      В стандартном строе оба звука одной высоты, ля (A2). Окраска звука у разных струн может
                      отличаться.
                    </p>
                    <details>
                      <summary>Струна дребезжит или глохнет</summary>
                      <p>
                        Проверьте открытую струну тихим штрихом. Если она звучит чисто, верните палец на пятый
                        лад. Подвиньте его к металлической полоске, оставив её свободной. Уберите касание
                        соседних пальцев.
                      </p>
                      <p>
                        Ослабьте нажим и прибавляйте его понемногу до чистого звука. Если открытая струна тоже
                        дребезжит, проверьте строй и покажите инструмент мастеру. При дискомфорте сделайте
                        перерыв.
                      </p>
                    </details>
                  </>
                )}
                {step === 5 && (
                  <>
                    <p>
                      {listen
                        ? 'Нажмите первую кнопку на «раз», остановите звук повторным нажатием на «два». На «три» включите вторую, на «четыре» остановите. Повторите без спешки.'
                        : 'На «раз» сыграйте пятую открытую, на «два» коснитесь её ладонью. На «три» сыграйте шестую на пятом ладу, на «четыре» снова остановите звук.'}
                    </p>
                    <div className="i15-audio">
                      {twoNotes.map((tone, i) => toneButton('a' + i, tone, i ? 'Три · 6 / 5' : 'Раз · 5 / 0'))}
                    </div>
                    <p className="i15-hint">
                      {listen
                        ? 'Слышите две ля и две паузы? Если нота тянется поверх паузы, произносите счёт медленнее.'
                        : 'Попробуйте три раза подряд. В каждом повторе проверьте одинаковую высоту двух ля, чистый звук и тишину на «два» и «четыре».'}
                    </p>
                    <p className="i15-caption">
                      Оцените результат сами. Урок не записывает и не проверяет вашу игру.
                    </p>
                  </>
                )}
                {audioError && (
                  <p role="alert">
                    Не удалось включить звук. Проверьте настройки браузера. Урок можно продолжить по схеме.
                  </p>
                )}
                <div className="i15-actions">
                  {step > 0 && (
                    <button type="button" className="i15-back" onClick={() => go(step - 1)}>
                      ← Назад
                    </button>
                  )}
                  <button type="button" className="btn ink" onClick={() => go(step + 1)}>
                    {step === stages.length - 1
                      ? listen
                        ? 'Слышу обе ля и паузы ✓'
                        : 'Три чистых повтора ✓'
                      : stages[step + 1].name + ' →'}
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
      {done && !expanded && <Calendar />}
      {!saved && (
        <p role="status" className="i15-storage">
          Сохранить результат не удалось. Шаги доступны до ухода со страницы.
        </p>
      )}
    </section>
  );
}
