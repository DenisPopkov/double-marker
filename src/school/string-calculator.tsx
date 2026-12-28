import { stringSources } from './string-sources';
import { Fragment, useId, useState } from 'react';
import { formatNote } from '../music/guitar';
import {
  bundles,
  compare,
  isNylon,
  matchRig,
  materials,
  newRig,
  tunings,
  wireCode,
  type Count,
  type Rig,
  type Wire,
} from '../music/string-catalog';
import { forceUnits } from '../music/string-physics';
import { Decimal, fmt, Gauge, MassEditor, MaterialSelect, signed, wireLabel } from './string-fields';
import { trial, type Pair } from './string-wave';

const labels = { N: 'Н', kgf: 'кгс', lbf: 'фунт-сила' };
type Unit = keyof typeof labels;
const counts: Count[] = [6, 7, 8];
const scales = [24.75, 25.5, 26.5, 27, 28];
const tuningText = (pitches: number[]) =>
  pitches
    .slice()
    .reverse()
    .map((n) => formatNote(n))
    .join(' · ');
const scaleText = (r: Rig) => fmt(r.treble, 2) + (r.treble !== r.bass ? '–' + fmt(r.bass, 2) : '') + ' мм';
const replace = <T,>(arr: T[], index: number, next: T) => arr.map((old, i) => (i === index ? next : old));
function save(text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'sravnenie-strun.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function Calculator({ inspect }: { inspect: (pair: Pair) => void }) {
  const uid = useId();
  const [a, reference] = useState(() => newRig(6));
  const [b, choose] = useState(a);
  const [multi, multiscale] = useState(false);
  const [inches, imperial] = useState(false);
  const [unit, units] = useState<Unit>('kgf');
  const [row, expand] = useState<number>();
  const [note, announce] = useState('');
  const count = b.count;
  const sets = bundles(count);
  const names = tunings(count);
  const nylon = isNylon(b.wires[0]!.kind);
  const preset = sets.findIndex((s) =>
    s.wires.every(
      (w, i) => b.wires[i]!.origin === 'guide' && w.kind === b.wires[i]!.kind && w.gauge === b.wires[i]!.gauge,
    ),
  );
  const tuning = names.findIndex((t) => t.pitches.every((v, i) => v === b.pitches[i]));
  const selected = compare(a, b);
  const manual = selected.rows.filter((r) => r.wire.origin !== 'guide').length;
  const changes = selected.rows.some((r) => r.wire.origin === 'guide' && r.wire.gauge !== r.closest.gauge);
  const outside = selected.rows.flatMap((r, i) => (r.outside ? [i + 1] : []));
  const far = selected.rows.flatMap((r, i) => (Math.abs(r.change) > 0.2 ? [i + 1] : []));
  const force = (newtons: number) => fmt(newtons / forceUnits[unit], 2) + ' ' + labels[unit];
  function update(patch: Partial<Rig>) {
    choose({ ...b, ...patch });
    announce('');
  }
  function restart(rig: Rig = newRig(count)) {
    reference(rig);
    choose(rig);
    multiscale(false);
    expand(undefined);
    announce('Для этой гитары заново заданы обе версии, A и B.');
  }
  function apply() {
    choose(matchRig(a, b));
    announce(
      'Подобраны ближайшие табличные калибры для версии B.' +
        (manual ? ' Струны со своими данными оставили без изменений.' : ''),
    );
  }
  function exportSheet() {
    const lines = [
      'Двойная метка · Сравнение натяжения струн',
      'A · ' + scaleText(a) + ' · ' + tuningText(a.pitches) + ' · ' + force(selected.left),
      'B · ' +
        scaleText(b) +
        ' · ' +
        tuningText(b.pitches) +
        ' · ' +
        force(selected.right) +
        ' · ' +
        signed(selected.change),
      'Нумерация от первой струны к басу. Указана звучащая высота.',
    ];
    selected.rows.forEach((r, i) => {
      lines.push('', String(i + 1) + ' · ' + signed(r.change));
      [r.ref, r].forEach((v, k) =>
        lines.push(
          [
            k ? 'B' : 'A',
            formatNote(v.midi),
            fmt(v.hz, 2) + ' Гц',
            fmt(v.mm, 2) + ' мм',
            materials[v.wire.kind],
            wireLabel(v.wire),
            fmt(v.wire.mass, 5) + ' г/м',
            force(v.force),
          ].join(' · '),
        ),
      );
      lines.push(
        'Для равного натяжения ' +
          fmt(r.target, 5) +
          ' г/м. Ближе всего ' +
          wireCode(r.closest) +
          ' (' +
          signed(r.residual) +
          ')' +
          (r.outside ? ' · цель за пределами таблицы' : ''),
      );
    });
    lines.push(
      '',
      'Оценка по идеальной струне. Проверьте совместимость у производителя.',
      'Масса стандартных струн по архивному справочнику D’Addario String Tension Guide.',
      stringSources.tensions,
    );
    save(lines.join('\n'));
  }
  const field = (name: string, mm: number, change: (mm: number) => void) => (
    <Decimal
      label={name + (inches ? ', дюймы' : ', мм')}
      value={inches ? mm / 25.4 : mm}
      digits={inches ? 4 : 2}
      min={inches ? 15.7481 : 400}
      max={inches ? 35.433 : 900}
      change={(v) => change(inches ? v * 25.4 : v)}
    />
  );
  return (
    <div className="sl-calc">
      <div className="sl-intro">
        <h2>Подбор струн</h2>
        <p>
          Соберите привычный комплект B и запомните его как A. Измените строй или мензуру B. Калькулятор найдёт
          калибры с близким натяжением для каждой струны.
        </p>
      </div>
      <div className="sl-config">
        <section>
          <h3>Гитара и строй</h3>
          <div className="dm-options" role="group" aria-label="Число струн">
            {counts.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={count === n}
                onClick={() => {
                  if (n !== count) restart(newRig(n));
                }}
              >
                {n} струн
              </button>
            ))}
          </div>
          <label className="sl-field">
            <span>Комплект B</span>
            <select
              value={preset}
              onChange={(e) => {
                const set = sets[+e.currentTarget.value]!;
                if (nylon !== isNylon(set.wires[0]!.kind)) restart(newRig(count, set));
                else {
                  update({ wires: set.wires });
                  expand(undefined);
                }
              }}
            >
              {preset === -1 && <option value={-1}>Свой комплект</option>}
              {sets.map((set, i) => (
                <option value={i} key={i}>
                  {set.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sl-field">
            <span>Строй B</span>
            <select
              value={tuning}
              onChange={(e) => update({ pitches: names[+e.currentTarget.value]!.pitches })}
            >
              {tuning === -1 && <option value={-1}>Свой строй</option>}
              {names.map((t, i) => (
                <option key={i} value={i}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <p className="sl-mono">{tuningText(b.pitches)}</p>
          <p className="dm-caption">
            Строй показан от баса к первой струне. Смена числа струн или переход между сталью и нейлоном
            сбрасывает оба варианта.
          </p>
        </section>
        <section>
          <h3>Мензура B</h3>
          <div className="dm-options" role="group" aria-label="Единицы мензуры">
            <button type="button" aria-pressed={!inches} onClick={() => imperial(false)}>
              Миллиметры
            </button>
            <button type="button" aria-pressed={inches} onClick={() => imperial(true)}>
              Дюймы
            </button>
          </div>
          <div className="sl-pair" key={String(inches)}>
            {field(multi ? 'Первая струна' : 'Длина', b.treble, (n) =>
              update({ treble: n, bass: multi ? b.bass : n }),
            )}
            {multi && field('Последняя струна', b.bass, (n) => update({ bass: n }))}
          </div>
          <label className="sl-check">
            <input
              type="checkbox"
              checked={multi}
              onChange={(e) => {
                multiscale(e.currentTarget.checked);
                if (!e.currentTarget.checked) update({ bass: b.treble });
              }}
            />{' '}
            Мультимензура
          </label>
          <div className="dm-options" role="group" aria-label="Стандартная мензура">
            {scales.map((s) => (
              <button
                type="button"
                key={s}
                aria-pressed={Math.abs(s * 25.4 - b.treble) < 0.001}
                onClick={() => update({ treble: s * 25.4, bass: multi ? b.bass : s * 25.4 })}
              >
                {fmt(s, 2)}″
              </button>
            ))}
          </div>
          <p className="dm-caption">
            {multi
              ? 'Кнопки меняют длину первой струны. Промежуточные длины получаем линейной интерполяцией.'
              : 'Измерьте расстояние от верхнего порожка до середины 12-го лада и удвойте его. Компенсацию на подставке не учитываем.'}
          </p>
        </section>
        <section className="sl-total dark">
          <h3>Общее натяжение</h3>
          <div className="dm-options" role="group" aria-label="Единицы силы">
            {(Object.keys(labels) as Unit[]).map((u) => (
              <button key={u} type="button" aria-pressed={u === unit} onClick={() => units(u)}>
                {labels[u]}
              </button>
            ))}
          </div>
          <div className="sl-total-readout" aria-live="polite" aria-atomic="true">
            <span>A · {force(selected.left)}</span>
            <b>B · {force(selected.right)}</b>
            <span>{signed(selected.change)} к A</span>
          </div>
          <p>
            A · {scaleText(a)}
            <br />
            {tuningText(a.pitches)}
          </p>
          <div className="dm-options">
            <button
              type="button"
              onClick={() => {
                reference(b);
                announce('Теперь A совпадает с текущим комплектом B.');
              }}
            >
              Запомнить B как A
            </button>
            <button
              type="button"
              onClick={() => {
                choose(a);
                multiscale(a.bass !== a.treble);
                expand(undefined);
                announce('Вернули параметры A.');
              }}
            >
              Вернуть A
            </button>
          </div>
        </section>
      </div>
      <div className="sl-caution">
        <b>Стальные струны нельзя ставить на гитару, рассчитанную на нейлон.</b> Формула оценивает силу, но не
        предел прочности. Перед сменой типа струн или существенным изменением нагрузки сверьтесь с изготовителем
        или мастером.
        {!!far.length && (
          <p>
            Больше чем на 20% от A отличаются струны № {far.join(', ')}. Проверьте октавы, массу и мензуру. 20%
            — порог подсветки в таблице.
          </p>
        )}
      </div>
      <div className="dm-row sl-sheet-top">
        <h3>По каждой струне</h3>
        <div className="dm-options">
          <button type="button" className="sl-play" disabled={!changes} onClick={apply}>
            Подобрать калибры для B
          </button>
          <button type="button" onClick={exportSheet}>
            Скачать расчёт
          </button>
          <button type="button" onClick={() => restart()}>
            Сбросить
          </button>
        </div>
      </div>
      <p className="dm-caption">
        Цель — масса метра, которая сохранит натяжение A при новом строе и длине. Ищем ближайший вариант той же
        конструкции в архивной таблице. Свои измерения сохраняем.
      </p>
      <p role="status" className="sl-note">
        {note ||
          (!changes
            ? manual === count
              ? 'У всех струн свои данные. Для сравнения смотрите ближайшие калибры в таблице.'
              : 'Среди доступных калибров для табличных струн уже выбраны ближайшие.'
            : '')}
      </p>
      {!!outside.length && (
        <p className="sl-caution">
          Цель вне диапазона таблицы для струн № {outside.join(', ')}. Показан ближайший крайний калибр, разница
          может быть большой.
        </p>
      )}
      <table className="sl-table">
        <caption className="sl-sr">Сравнение комплектов A и B от первой струны к басу</caption>
        <thead>
          <tr>
            <th scope="col">№</th>
            <th scope="col">Высота B</th>
            <th scope="col">Струна B</th>
            <th scope="col">Масса B</th>
            <th scope="col">Сила A → B</th>
            <th scope="col">Цель и калибр</th>
          </tr>
        </thead>
        <tbody>
          {selected.rows.map((r, i) => {
            const number = i + 1;
            const open = row === i;
            const change = (wire: Wire) => update({ wires: replace(b.wires, i, wire) });
            const eligible = [r.force, r.ref.force].every((f) => f >= 5 && f <= 200);
            return (
              <Fragment key={number}>
                <tr className="sl-tr">
                  <th scope="row">
                    <span className="sl-mobile">Струна </span>
                    {number}
                  </th>
                  <td>
                    <label className="sl-field">
                      <span>
                        <span className="sl-sr">Струна {number}. </span>Нота
                      </span>
                      <select
                        value={r.midi}
                        onChange={(e) => update({ pitches: replace(b.pitches, i, +e.currentTarget.value) })}
                      >
                        {Array.from({ length: 17 }, (_, k) => names[0]!.pitches[i]! + 6 - k).map((v) => (
                          <option key={v} value={v}>
                            {formatNote(v)} · {formatNote(v, 'ru')}
                          </option>
                        ))}
                      </select>
                    </label>
                    <small>{fmt(r.hz, 2)} Гц</small>
                  </td>
                  <td>
                    <Gauge wire={r.wire} number={number} change={change} />
                    <small>{fmt(r.mm, 2)} мм</small>
                  </td>
                  <td>
                    <b>{fmt(r.wire.mass, 4)} г/м</b>
                    <button
                      type="button"
                      className="dm-under"
                      aria-expanded={open}
                      aria-controls={open ? uid + '-string-' + i : undefined}
                      onClick={() => expand(open ? undefined : i)}
                    >
                      {open ? 'Скрыть' : 'Свои данные'}
                      <span className="sl-sr"> для струны {number}</span>
                    </button>
                  </td>
                  <td>
                    <small>
                      A · {formatNote(r.ref.midi)} · {wireLabel(r.ref.wire)}
                    </small>
                    <span>{force(r.ref.force)} →</span>
                    <b>B · {force(r.force)}</b>
                    <span className={Math.abs(r.change) > 0.2 ? 'sl-flag' : ''}>{signed(r.change)}</span>
                  </td>
                  <td>
                    <small>Цель {fmt(r.target, 4)} г/м</small>
                    <b>
                      {wireCode(r.closest)} · {signed(r.residual)}
                    </b>
                    <button
                      type="button"
                      className="dm-under"
                      disabled={!eligible}
                      onClick={() =>
                        inspect({
                          a: trial(r.ref.wire, r.ref.mm, r.ref.force),
                          b: trial(r.wire, r.mm, r.force),
                          solo: 0,
                        })
                      }
                    >
                      В опыт A/B<span className="sl-sr"> со струной {number}</span>
                    </button>
                    {!eligible && <small>Опыт доступен при силе от 5 до 200 Н.</small>}
                  </td>
                </tr>
                {open && (
                  <tr className="sl-editor" id={uid + '-string-' + i}>
                    <td colSpan={6}>
                      <div>
                        <div>
                          <h3>Струна {number}</h3>
                          <MaterialSelect
                            wire={r.wire}
                            change={change}
                            allowed={nylon ? ['NYL', 'NYLW'] : ['PL', 'NW', 'PB']}
                          />
                          <p className="dm-caption">
                            Выбор материала подставит начальный калибр. Уточните его в строке таблицы.
                          </p>
                        </div>
                        <MassEditor wire={r.wire} change={change} />
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      <p className="dm-caption">
        Учебные комплекты составлены из отдельных струн. Готовый набор той же толщины у другого производителя
        может иметь другую массу. Одинаковое статическое натяжение не гарантирует одинакового ощущения под
        пальцами.
      </p>
    </div>
  );
}
