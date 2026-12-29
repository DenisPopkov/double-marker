import { stageCounts } from '../stages';
import { useState, useEffect, useRef } from 'react';
import { branches, skills, levels } from '../../pathway/course';
import { toMap } from '../../pathway/state';
import { download } from '../practice/recording';
import { today } from '../local';
import { programStatus, type Results } from './model';
import {
  type Art,
  colors,
  emblems,
  ink,
  yellow,
  red,
  blue,
  rosette,
  pick,
  spark,
  ribbon,
  serial,
  typeReady,
  formatDay,
  drawBadge,
  drawDiploma,
  humanName,
  png,
  pdf,
} from './art';

export function Medal() {
  return (
    <svg aria-hidden="true" className="aw-medal" viewBox="-365 -240 730 520">
      <g fill="none" stroke="#817c70" strokeWidth="1.25" transform="rotate(-14)">
        {Array.from({ length: 6 }, (_, i) => (
          <path key={i} d={'M-350 ' + (-70 + i * 30) + ' Q-200 ' + (85 + i * 50) + ' 356 ' + (-145 + i * 24)} />
        ))}
      </g>
      <g transform="translate(10,-38) rotate(13)">
        <path fill={blue} d={ribbon} />
        <path fill={red} d={ribbon} transform="scale(-1 1)" />
        <path
          fill="none"
          stroke="#fef7dc"
          strokeWidth="1.2"
          d="M-104 133 L-150 283 M-74 127 L-117 267 M-46 133 L-93 288 M104 133 L150 283 M74 127 L117 267 M46 133 L93 288"
        />
        <path d={rosette} fill="#bf6f0b" transform="translate(0,8)" />
        <path d={rosette} fill={yellow} />
        <circle r="151" fill={ink} />
        {Array.from({ length: 11 }, (_, i) => (
          <circle key={i} r={104 + i * 4.15} fill="none" stroke="#625d50" strokeWidth="1.2" />
        ))}
        <circle r="96" fill={yellow} />
        <circle r="90" fill="none" stroke={ink} strokeWidth="2" />
        <path d={pick} fill={ink} transform="rotate(-28)" />
        <g fill={yellow} transform="rotate(-28)">
          <circle cx="-17" cy="-5" r="11" />
          <circle cx="17" cy="-5" r="11" />
        </g>
      </g>
      <path d={spark} fill="#fffaf0" transform="translate(-219,-100)" />
      <path d={spark} fill={red} transform="translate(-267,-155) scale(.55)" />
      <path d={spark} fill={yellow} transform="translate(227,88) scale(.8)" />
    </svg>
  );
}
export function SymbolArt({ id, earned = true }: { id: number; earned?: boolean }) {
  return (
    <svg aria-hidden="true" className="aw-stamp" viewBox="-50 -50 100 100">
      <path
        d={rosette}
        fill={earned ? colors[id] : '#e4dece'}
        transform="scale(.277)"
        stroke={earned ? ink : '#817c70'}
        strokeWidth="4"
      />
      <circle r="39" fill={earned ? ink : 'none'} stroke={ink} strokeWidth="1.3" />
      <g
        transform="translate(-28,-28) scale(.875)"
        stroke={earned ? colors[id] : ink}
        strokeWidth="4.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        <path d={emblems[id]} />
      </g>
    </svg>
  );
}
export function BadgeFile({ data, id }: { data: Art; id: string }) {
  const [busy, wait] = useState(false);
  const [error, fail] = useState(false);
  async function save() {
    wait(true);
    fail(false);
    try {
      const image = document.createElement('canvas');
      await typeReady();
      drawBadge(image, data);
      download(await png(image), 'double-marker-' + id + '.png');
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <button
        className="dm-under"
        disabled={busy}
        onClick={save}
        aria-label={'Скачать значок «' + data.title + '» в PNG'}
      >
        Скачать значок ↓
      </button>
      {error && <p role="alert">Не удалось сохранить PNG. Попробуйте ещё раз.</p>}
    </>
  );
}
export function Badges({ progress, highlight }: { progress: Results; highlight?: number }) {
  const [filter, choose] = useState(highlight !== undefined ? skills[highlight].branch : -1);
  const [earned, only] = useState(false);
  const results = skills.filter(
    (s) => (filter === -1 || s.branch === filter) && (!earned || progress.skills.done[s.id]),
  );
  if (highlight !== undefined) results.sort((a, b) => Number(b.id === highlight) - Number(a.id === highlight));
  return (
    <section className="aw-list">
      <div className="aw-title">
        <div>
          <h2>Значки навыков</h2>
          <p>
            Сыграйте задание и проверьте себя по критерию на карте. Нажмите «У меня получилось», чтобы добавить
            значок. Отметку можно снять.
          </p>
        </div>
        <a className="dm-under" href="/academy/">
          Карта навыков ↗
        </a>
      </div>
      <div className="aw-controls">
        <label>
          Направление
          <select value={filter} onChange={(e) => choose(+e.target.value)}>
            <option value={-1}>Все направления</option>
            {branches.map((name, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <input type="checkbox" checked={earned} onChange={(e) => only(e.target.checked)} /> Только полученные
        </label>
        <span role="status">
          Показано · {results.length} из {skills.length}
        </span>
      </div>
      {!results.length && (
        <p className="aw-empty">
          Пока нет значков в этой подборке.{' '}
          <button className="dm-under" onClick={() => only(false)}>
            Показать задания
          </button>
        </p>
      )}
      <div className="aw-grid aw-skills">
        {results.map((s) => {
          const day = progress.skills.done[s.id];
          return (
            <article key={s.id} className="aw-card" data-done={!!day} data-skill={s.id}>
              <div className="aw-top">
                <SymbolArt id={s.branch} earned={!!day} />
                <div>
                  <p className="dm-tag">
                    {branches[s.branch]} · {s.level}
                  </p>
                  <h3>{s.name}</h3>
                </div>
              </div>
              <p>{s.check}</p>
              <p className="aw-state">
                {day ? '✓ Освоено · ' + formatDay(day) : 'Уровень ' + s.level + ' · ' + levels[s.level]}
              </p>
              <div className="aw-actions">
                <a href={toMap(s.id)} className="dm-under">
                  {day ? 'Повторить' : 'К заданию'} ↗
                </a>
                {day && (
                  <BadgeFile
                    data={{
                      title: s.name,
                      index: s.id,
                      label: 'НАВЫК',
                      sub: branches[s.branch].toUpperCase() + '    ·    УРОВЕНЬ ' + s.level,
                      branch: s.branch,
                      date: day,
                      footer: 'ОТМЕТКА НА КАРТЕ',
                    }}
                    id={'skill-' + serial(s.id)}
                  />
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
type Status = ReturnType<typeof programStatus>;
function Certificate({ plan, number }: { plan: Status; number: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [busy, wait] = useState(false),
    [ready, loaded] = useState(false),
    [error, tell] = useState(''),
    [raw, set] = useState('');
  const name = humanName(raw);
  const day = today();
  useEffect(() => {
    let current = true;
    loaded(false);
    const paint = () => {
      if (!current || !ref.current) return;
      try {
        drawDiploma(ref.current, { program: plan.title, number, count: plan.n, day, name, level: plan.level });
        loaded(true);
        tell('');
      } catch {
        tell('Не удалось подготовить изображение. Обновите страницу или проверьте доступ к холсту в браузере.');
      }
    };
    typeReady().then(paint, paint);
    return () => {
      current = false;
    };
  }, [name, number, plan.title, plan.n, day, plan.level]);
  async function issue(kind: 'png' | 'pdf') {
    if (!ref.current || busy || !ready) return;
    wait(true);
    tell('');
    try {
      const blob = await (kind === 'png' ? png(ref.current) : pdf(ref.current, plan.title));
      download(blob, 'double-marker-' + plan.id + '.' + kind);
    } catch {
      tell('Не удалось создать файл. Повторите попытку или воспользуйтесь печатью.');
    } finally {
      wait(false);
    }
  }
  const alt =
    'Сертификат о самостоятельном прохождении программы «' +
    plan.title +
    '». ' +
    (name ? name + '. ' : '') +
    'Выполнены все этапы, ' +
    plan.n +
    ' из ' +
    plan.n +
    '. Дата выдачи ' +
    formatDay(day) +
    '. Для личного портфолио. Не присваивает квалификацию.';
  return (
    <div className="aw-diploma">
      <div className="aw-form">
        <p className="dm-tag">✓ Программа пройдена</p>
        <h3>{plan.title}</h3>
        <p>
          Выполнено {plan.n} из {plan.n}. Дата выдачи · {formatDay(day)}
        </p>
        <label>
          Имя или псевдоним
          <input
            value={raw}
            autoComplete="off"
            autoCorrect="off"
            spellCheck="false"
            maxLength={64}
            placeholder="Можно оставить пустым"
            onChange={(e) => set(e.target.value)}
            disabled={busy}
          />
        </label>
        <p className="dm-caption">Имя попадёт только в ваш экземпляр. Сайт его не сохраняет и не отправляет.</p>
        <div className="aw-actions">
          <button className="btn" type="button" disabled={!ready || busy} onClick={() => issue('pdf')}>
            Скачать PDF ↓
          </button>
          <button className="dm-under" type="button" disabled={!ready || busy} onClick={() => issue('png')}>
            Скачать PNG ↓
          </button>
          <button className="dm-under" type="button" disabled={!ready || busy} onClick={() => window.print()}>
            Печать
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {busy && <span role="status">Собираем файл…</span>}
        <a className="dm-under" href={plan.href}>
          Повторить программу ↗
        </a>
      </div>
      <canvas width="2970" height="2100" ref={ref} className="aw-sheet" role="img" aria-label={alt}>
        {alt}
      </canvas>
    </div>
  );
}
export function Programs({
  programs,
  chosen,
  change,
}: {
  programs: Status[];
  chosen?: string;
  change: (id: string) => void;
}) {
  const ordered = programs.slice().sort((a, b) => b.done / b.n - a.done / a.n);
  const plan = programs.find((p) => p.id === chosen) ?? ordered[0];
  const count = ordered.filter((p) => p.complete).length;
  return (
    <section className="aw-list aw-programs">
      <div className="aw-title">
        <div>
          <h2>Сертификаты</h2>
          <p>
            Выполните задания и отметьте все этапы программы. Сертификат для портфолио подтверждает
            самостоятельное прохождение по вашим отметкам. Он не присваивает квалификацию.
          </p>
        </div>
        <a className="dm-under" href="/programs/">
          Каталог программ ↗
        </a>
      </div>
      <div className="aw-controls">
        <label>
          Учебная программа
          <select value={plan.id} onChange={(e) => change(e.currentTarget.value)}>
            {ordered.map((p) => (
              <option key={p.id} value={p.id}>
                {p.complete ? '✓ ' : ''}
                {p.title} · {p.done} из {p.n}
              </option>
            ))}
          </select>
        </label>
        <span>
          Доступно сертификатов · {count} из {programs.length}
        </span>
      </div>
      {plan.complete ? (
        <Certificate key={plan.id} number={Object.keys(stageCounts).indexOf(plan.id)} plan={plan} />
      ) : (
        <div className="aw-wait">
          <SymbolArt id={5} earned={false} />
          <div>
            <p className="dm-tag">{plan.level}</p>
            <h3>{plan.title}</h3>
            <div className="aw-track" aria-hidden="true">
              {Array.from({ length: plan.n }, (_, i) => (
                <i key={i} data-done={i < plan.done} />
              ))}
            </div>
            <p>
              Пройдено {plan.done} из {plan.n}. После каждого этапа нажмите «Этап пройден». Здесь появится
              сертификат, который можно скачать в PDF или PNG.
            </p>
          </div>
          <a href={plan.href} className="btn">
            К этапу {plan.next + 1} ↗
          </a>
        </div>
      )}
    </section>
  );
}
