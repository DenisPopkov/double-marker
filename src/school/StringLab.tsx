import { stringSources } from './string-sources';
import { useEffect, useRef, useState } from 'react';
import { Calculator } from './string-calculator';
import { experiments, initial, Wave, type Pair } from './string-wave';
import './school.css';
import './string-lab.css';

const panels = {
  wave: 'Колебания',
  calculator: 'Подбор струн',
  physics: 'Короткий курс',
  quiz: 'Проверка',
};
type Panel = keyof typeof panels;

function Course({ demo, go }: { demo: (n: number) => void; go: (next: Panel) => void }) {
  return (
    <div className="sl-course">
      <div className="sl-intro">
        <h2>От щипка до звука</h2>
        <p>
          Пройдите путь одной ноты. Сначала предскажите, что изменится в каждом опыте, затем проверьте себя на
          графике и на слух.
        </p>
      </div>
      <article>
        <div>
          <span className="label">01 · Движение</span>
          <h3>Что колеблется?</h3>
        </div>
        <div>
          <p>
            Палец отводит струну в сторону и отпускает. Изгиб бежит в обе стороны, отражается от опор и
            возвращается. Сама струна остаётся между опорами. Каждая её точка движется поперёк длины.
          </p>
          <p>
            На акустике подставка передаёт движение верхней деке. Большая поверхность деки и воздух внутри
            корпуса помогают раскачать окружающий воздух. До уха доходят чередующиеся сжатия и разрежения.
          </p>
          <p>
            <b>Проверьте руками.</b> Слегка коснитесь деки вдали от подставки и тихо извлеките басовую ноту.
            Сравните ощущение во время звучания и после того, как заглушите струну.
          </p>
        </div>
      </article>
      <article>
        <div>
          <span className="label">02 · Высота</span>
          <h3>Почему ля звучит выше?</h3>
        </div>
        <div>
          <p>
            Частота показывает, сколько раз за секунду повторяется движение. У открытой пятой струны в
            стандартном строе 110 повторов в секунду, или 110 Гц. Ля на октаву выше даёт 220 Гц. Один повтор
            называют периодом.
          </p>
          <p>
            При той же массе метра и силе натяжения волна проходит короткую струну быстрее. Если уменьшить
            звучащую длину вдвое, частота удвоится. Скорость самой волны останется прежней.
          </p>
          <p>
            <b>Проверьте на графике.</b> Сравните периоды A и B в миллисекундах. Один цент на индикаторе высоты
            равен сотой доле полутона.
          </p>
          <button type="button" className="btn ink" onClick={() => demo(0)}>
            Получить октаву
          </button>
        </div>
      </article>
      <article>
        <div>
          <span className="label">03 · Тембр</span>
          <h3>Откуда обертоны?</h3>
        </div>
        <div>
          <p>
            Один щипок запускает сразу несколько простых колебаний. У основной формы между опорами одна дуга, у
            второй гармоники две, у третьей три. Неподвижные точки каждой формы называют узлами.
          </p>
          <p>
            При основном тоне 110 Гц вторая гармоника даёт 220 Гц, третья — 330 Гц. Это первый и второй
            обертоны. Их соотношение помогает услышать разный тембр на одной и той же ноте.
          </p>
          <p>
            <b>Сделайте прогноз.</b> В середине второй гармоники лежит узел. Получится ли раскачать её щипком
            точно посередине? Что произойдёт с четвёртой?
          </p>
          <div className="actions">
            <button type="button" className="btn ink" onClick={() => demo(1)}>
              Щипок в центре
            </button>
            <button type="button" className="btn line" onClick={() => demo(3)}>
              Ближе к подставке
            </button>
          </div>
        </div>
      </article>
      <article>
        <div>
          <span className="label">04 · Сигнал</span>
          <h3>Что слышит звукосниматель?</h3>
        </div>
        <div>
          <p>
            Магнит намагничивает участок стальной струны. Когда струна движется, магнитный поток через катушку
            меняется. В ней возникает переменное напряжение. Через кабель сигнал попадает в усилитель, а динамик
            заставляет колебаться воздух.
          </p>
          <p>
            В нашей модели датчик измеряет скорость в одной точке. Гармонику с узлом точно над датчиком мы
            потеряем на выходе, даже если она есть на струне. У реального датчика есть ширина, поэтому провал
            может быть неполным.
          </p>
          <p>
            <b>Попробуйте.</b> Переместите датчик и проследите за второй гармоникой. Затем смените тип на
            оптический, который здесь считывает положение. Он подходит и для нейлона.
          </p>
          <button type="button" className="btn ink" onClick={() => demo(2)}>
            Найти узел
          </button>
        </div>
      </article>
      <article>
        <div>
          <span className="label">05 · Комплект</span>
          <h3>Зачем басу обмотка?</h3>
        </div>
        <div>
          <p>
            Чем тяжелее метр струны, тем ниже нота при той же длине и натяжении. Обмотка добавляет массу вокруг
            сравнительно тонкого сердечника. Струна остаётся гибче сплошной проволоки такого же диаметра.
          </p>
          <p>
            Калибр 10 означает диаметр 0,010 дюйма, или 0,254 мм. Даже у двух струн одинаковой толщины масса
            метра может различаться из-за сердечника и обмотки.
          </p>
          <p>
            <b>Решите задачу.</b> Выберите шесть струн 10–46 и строй ми. Запомните A, переключите B на дроп ре.
            Посмотрите, как изменилась шестая струна, и подберите ей новый калибр. Останется ли разница после
            подбора?
          </p>
          <div className="actions">
            <button type="button" className="btn ink" onClick={() => go('calculator')}>
              Рассчитать комплект
            </button>
            <button type="button" className="btn" onClick={() => go('quiz')}>
              Проверить себя
            </button>
          </div>
        </div>
      </article>
    </div>
  );
}

const questions = [
  {
    q: 'Что на акустической гитаре передаёт колебания струны деке?',
    options: ['Колок', 'Подставка', 'Медиатор'],
    answer: 1,
    why: 'Подставка связана с декой. Колок меняет натяжение, а медиатор начинает движение струны.',
  },
  {
    q: 'Струну с частотой 110 Гц сделали вдвое короче. Массу метра и натяжение сохранили. Какова частота?',
    options: ['55 Гц', '110 Гц', '220 Гц'],
    answer: 2,
    why: 'Время пробега волны туда и обратно уменьшилось вдвое. Частота удвоилась.',
  },
  {
    q: 'У основного тона частота 110 Гц. Какой обертон идеальной струны звучит на 330 Гц?',
    options: ['Второй', 'Третий', 'Первый'],
    answer: 0,
    why: 'Это третья гармоника. Счёт обертонов начинается после основного тона, поэтому она даёт второй обертон.',
  },
  {
    q: 'Какие гармоники пропадут при щипке точно в середине идеальной струны?',
    options: ['Все нечётные', 'Все чётные', 'Только вторая'],
    answer: 1,
    why: 'В середине каждой чётной гармоники находится узел. Такой щипок не запускает эти формы.',
  },
  {
    q: 'Вторая гармоника видна на струне, но точечный датчик в середине её не ловит. Что проверить первым?',
    options: ['Калибр', 'Частоту настройки', 'Положение датчика'],
    answer: 2,
    why: 'В узле и смещение, и скорость равны нулю. Сместите датчик относительно узла и повторите опыт.',
  },
  {
    q: 'Строй понизили. Как вернуть прежнее натяжение при той же мензуре?',
    options: ['Увеличить массу метра', 'Уменьшить массу метра', 'Сместить щипок'],
    answer: 0,
    why: 'Натяжение пропорционально массе метра и квадрату частоты. Потерю от снижения частоты можно компенсировать более тяжёлой струной.',
  },
];

function Quiz({ go }: { go: (next: Panel) => void }) {
  const [answers, choose] = useState<Record<number, number>>({});
  const count = Object.keys(answers).length;
  const score = questions.filter((q, i) => answers[i] === q.answer).length;
  return (
    <div className="sl-quiz">
      <div className="sl-intro">
        <h2>Проверка</h2>
        <p>
          Меняйте ответ после разбора или возвращайтесь к опыту. Пока страница открыта, выбор сохранится при
          переходе между разделами.
        </p>
      </div>
      <div className="sl-progress">
        <b aria-live="polite">
          Верно {score} из {questions.length} · Ответов {count}
        </b>
        <progress value={score} max={questions.length} aria-label="Верных ответов" />
      </div>
      {questions.map(({ q, options, answer, why }, i) => {
        const given = answers[i];
        return (
          <fieldset key={q}>
            <legend>
              {i + 1}. {q}
            </legend>
            <div className="sl-choices">
              {options.map((v, j) => (
                <label key={v}>
                  <input
                    type="radio"
                    name={'sl-q-' + i}
                    checked={given === j}
                    onChange={() => choose({ ...answers, [i]: j })}
                  />
                  {v}
                </label>
              ))}
            </div>
            <div aria-live="polite">
              {given !== undefined && (
                <p className={given === answer ? 'sl-right' : 'sl-retry'}>
                  <b>{given === answer ? 'Верно.' : 'Попробуйте ещё раз.'}</b> {why}
                </p>
              )}
            </div>
          </fieldset>
        );
      })}
      <div className="actions">
        <button
          type="button"
          className="btn ink"
          onClick={() => go(score === questions.length ? 'calculator' : 'physics')}
        >
          {score === questions.length ? 'Подобрать комплект' : 'Вернуться к курсу'}
        </button>
        <button
          type="button"
          className="btn line"
          onClick={() => {
            choose({});
            go('quiz');
          }}
        >
          Пройти заново
        </button>
      </div>
    </div>
  );
}

function Notes() {
  return (
    <div className="sl-notes">
      <details>
        <summary>Формулы и границы модели</summary>
        <p>
          Звучащая длина L дана в метрах, масса единицы длины μ в кг/м, натяжение T в ньютонах, частота f в
          герцах. Строй равномерно темперированный, A4 = 440 Гц. Указана фактическая высота звука.
        </p>
        <ul>
          <li>
            <b>Скорость волны</b> v = √(T / μ). За период основного тона волна проходит 2L, поэтому f = v /
            (2L).
          </li>
          <li>
            <b>Натяжение</b> T = μ(2Lf)². Чтобы сохранить T при другой мензуре и частоте, ищем μ = T / (2Lf)².
          </li>
          <li>
            <b>Сплошная струна</b> μ = ρπd² / 4, где ρ — плотность в кг/м³, d — диаметр в метрах. Для обмотки
            используем полную линейную массу.
          </li>
          <li>
            <b>Единицы</b> 1 дюйм = 25,4 мм. Чтобы получить г/м из UW в фунтах на дюйм, умножаем на 453,59237 и
            делим на 0,0254. В одном кгс 9,80665 Н.
          </li>
        </ul>
        <p>
          Оба конца закреплены. Высоту начального треугольного отклонения принимаем за единицу. p — точка щипка,
          q — датчика, x — произвольная точка. Все три координаты выражены в долях длины от подставки.
        </p>
        <p>
          Амплитуда n-й формы Aₙ = 2 sin(nπp) / [π²n²p(1 − p)]. На графике складываем Aₙ sin(nπx) cos(2πnft) для
          первых 48 гармоник. В режиме одной гармоники увеличиваем её до высоты шкалы. Узлы отмечаем там, где x
          = k / n.
        </p>
        <p>
          Оптический сигнал берём при x = q. Магнитный моделируем производной по времени. Относительные
          амплитуды умножаются на n. Знак и сдвиг фазы сохранены в звуке. Спектр показывает расчётные значения
          до ограничения полосы.
        </p>
        <p>
          При синтезе отсекаем частоты выше 45% частоты дискретизации. Для A и B используем одинаковую огибающую
          длиной 1,8 с, выравниваем среднеквадратичные уровни и ограничиваем пик общим коэффициентом. Громкость
          на слух может различаться.
        </p>
        <p>
          У модели нет жёсткости струны, частотно-зависимых потерь, резонансов корпуса, ширины датчика, влияния
          кабеля, усилителя и динамика. Она помогает сравнивать параметры и не воспроизводит тембр конкретного
          инструмента.
        </p>
      </details>
      <details>
        <summary>Источники и справочник массы струн</summary>
        <p>
          Масса взята из столбца Unit Weight архивного{' '}
          <a href={stringSources.tensions}>справочника D’Addario (PDF, копия WPI)</a>. Обозначения PL, NW, PB,
          NYL и NYL…W соответствуют строкам этого издания. Текущие спецификации могут отличаться. Сверьте их в{' '}
          <a href={stringSources.calculator}>String Tension Pro</a>.
        </p>
        <ul>
          <li>
            <a href={stringSources.strings}>Принстонский университет, лекция 21 (PDF)</a> о нормальных
            колебаниях и разложении щипка.
          </li>
          <li>
            <a href={stringSources.pickups}>Университет штата Пенсильвания, Дэниел Рассел</a> о физике датчиков.
          </li>
          <li>
            <a href={stringSources.sound}>Университет Нового Южного Уэльса</a> о струнах, деке и звуке
            акустической гитары.
          </li>
          <li>
            <a href={stringSources.scale}>StewMac</a> об измерении мензуры.{' '}
            <a href={stringSources.nylon}>Yamaha</a> о несовместимости стальных струн и классической гитары.
          </li>
          <li>
            <a href={stringSources.units}>Таблицы единиц NIST (PDF)</a> для пересчёта массы и длины.
          </li>
        </ul>
      </details>
    </div>
  );
}

export function StringLab() {
  const [active, show] = useState<Panel>('wave');
  const [pair, update] = useState<Pair>({ a: initial, b: initial, solo: 0 });
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function read() {
      const hash = location.hash.slice(1);
      show(Object.hasOwn(panels, hash) ? (hash as Panel) : 'wave');
    }
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  function go(target: Panel, focus = true) {
    if (location.hash !== '#' + target) history.pushState(history.state, '', '#' + target);
    show(target);
    if (focus)
      requestAnimationFrame(() => {
        top.current?.scrollIntoView({ block: 'start' });
        top.current?.focus({ preventScroll: true });
      });
  }
  function demo(i: number) {
    const { a, b, solo } = experiments[i]!;
    update({ a, b, solo, exercise: i });
    if (active !== 'wave') go('wave');
  }
  return (
    <div className="dm-school sl-lab">
      <header className="dm-band grain">
        <div className="wrap">
          <div>
            <span className="dm-tag">Школа · Физика звука</span>
            <h1>
              Лаборатория <em>струны</em>
            </h1>
            <p>Меняйте длину и натяжение, слушайте обертоны и подбирайте струны под свой строй.</p>
            <a className="btn fill" href="/school/parts/">
              Устройство гитары в 3D ↗
            </a>{' '}
            <a className="btn fill" href="/school/setup/">
              Настройка инструмента ↗
            </a>
          </div>
          <svg aria-hidden="true" className="sl-mark" viewBox="0 0 320 170">
            <path stroke="#77766d" strokeDasharray="3 6" d="M12 85H308" />
            {Array.from({ length: 13 }, (_, i) => (
              <path
                key={i}
                d={`M12 85 C65 ${85 - 94 * (1 - i / 6)} 111 ${85 - 94 * (1 - i / 6)} 160 85 S257 ${85 + 94 * (1 - i / 6)} 308 85`}
                fill="none"
                stroke={i < 6 ? 'var(--orange)' : 'var(--yellow)'}
                strokeWidth={i % 12 === 0 ? 4 : 1.4}
              />
            ))}
            {[12, 160, 308].map((x) => (
              <circle key={x} cx={x} cy="85" r="7" fill="var(--black)" stroke="var(--paper)" strokeWidth="3" />
            ))}
          </svg>
        </div>
      </header>
      <div className="wrap sl-body">
        <div className="sl-tabs dm-options" role="group" aria-label="Разделы лаборатории">
          {(Object.keys(panels) as Panel[]).map((k) => (
            <button key={k} type="button" aria-pressed={active === k} onClick={() => go(k, false)}>
              {panels[k]}
            </button>
          ))}
        </div>
        <div ref={top} tabIndex={-1} className="sl-panel" role="region" aria-label={panels[active]}>
          {active === 'wave' && <Wave pair={pair} update={update} example={demo} />}
          <div hidden={active !== 'calculator'}>
            <Calculator
              inspect={(v) => {
                update(v);
                go('wave');
              }}
            />
          </div>
          {active === 'physics' && <Course demo={demo} go={go} />}
          <div hidden={active !== 'quiz'}>
            <Quiz go={go} />
          </div>
        </div>
        <Notes />
      </div>
    </div>
  );
}
