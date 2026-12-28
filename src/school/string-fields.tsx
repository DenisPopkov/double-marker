import { useState, useId } from 'react';
import {
  choices,
  fromDensity,
  fromGuide,
  fromMeasurement,
  gaugeText,
  inMillimetres,
  isPlain,
  materials,
  wireCode,
  type Material,
  type Wire,
} from '../music/string-catalog';
import { poundPerInch } from '../music/string-physics';

export const fmt = (n: number, places = 1) => String(+n.toFixed(places)).replace('.', ',');
export const signed = (n: number) => (n > 0.0005 ? '+' : '') + fmt(n * 100) + '%';
export const wireLabel = (w: Wire) =>
  w.origin === 'guide' ? wireCode(w) : gaugeText(w.gauge) + '″ · свои данные';

type DecimalProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  digits?: number;
  change: (n: number) => void;
};
export function Decimal({ label, value, min, max, digits = 2, change }: DecimalProps) {
  const hint = useId();
  const [draft, edit] = useState<string>();
  const [failed, warn] = useState(false);
  function commit() {
    if (draft == null) return;
    const clean = draft.trim().replace(',', '.');
    const parsed = Number(clean);
    const valid = /^(?:\d+\.?\d*|\.\d+)$/.test(clean) && parsed >= min && parsed <= max;
    warn(!valid);
    if (valid && Math.abs(value - parsed) > 0.5 * 10 ** -digits) change(+parsed.toFixed(digits));
    edit(undefined);
  }
  return (
    <div className="sl-field">
      <label>
        <span>{label}</span>
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={draft ?? fmt(value, digits)}
          aria-invalid={failed}
          aria-describedby={failed ? hint : undefined}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            edit(e.currentTarget.value);
            warn(false);
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.currentTarget.blur();
            }
            if (e.key === 'Escape') {
              e.preventDefault();
              edit(undefined);
              warn(false);
            }
          }}
        />
      </label>
      {failed && (
        <small role="alert" id={hint}>
          Допустимо от {fmt(min, digits)} до {fmt(max, digits)}. Оставили {fmt(value, digits)}.
        </small>
      )}
    </div>
  );
}

type RangeProps = DecimalProps & { step: number; suffix: string };
export function Slider({ step, suffix, ...props }: RangeProps) {
  const { value, min, max, label, change } = props;
  return (
    <div className="sl-slider">
      <Decimal {...props} />
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={'Изменить ' + label.toLowerCase()}
        aria-valuetext={fmt(value, props.digits ?? 2) + ' ' + suffix}
        onChange={(e) => change(e.currentTarget.valueAsNumber)}
      />
    </div>
  );
}

export const defaultGauge = { PL: 10, NW: 36, PB: 42, NYL: 32, NYLW: 34 };
type WireProps = { wire: Wire; change: (w: Wire) => void; number?: number };

export function Gauge({ wire, change, number }: WireProps) {
  return (
    <label className="sl-field">
      <span>
        {number ? (
          <>
            <span className="sl-sr">Струна {number}. </span>Калибр
          </>
        ) : (
          'Калибр, дюймы'
        )}
      </span>
      <select
        value={wire.origin === 'guide' ? wire.gauge : 'custom'}
        onChange={(e) => change(fromGuide(wire.kind, +e.currentTarget.value))}
      >
        {wire.origin !== 'guide' && <option value="custom">{gaugeText(wire.gauge)} · свой</option>}
        {choices(wire.kind).map((w) => (
          <option value={w.gauge} key={w.gauge}>
            {gaugeText(w.gauge)}″ · {wireCode(w)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function MaterialSelect({ wire, change, allowed }: WireProps & { allowed?: Material[] }) {
  return (
    <label className="sl-field">
      <span>Материал и обмотка</span>
      <select
        value={wire.kind}
        onChange={(e) => {
          const kind = e.currentTarget.value as Material;
          change(fromGuide(kind, defaultGauge[kind]));
        }}
      >
        {(allowed ?? (Object.keys(materials) as Material[])).map((kind) => (
          <option key={kind} value={kind}>
            {materials[kind]}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Both the individual model and the set editor accept independently measured
 * μ. A nominal diameter never substitutes for the mass of a wound string. */
export function MassEditor({ wire: w, change }: WireProps) {
  const [unit, units] = useState<'metric' | 'imperial'>('metric');
  const metric = unit === 'metric';
  const solid = w.origin === 'solid';
  const catalog = w.origin === 'guide';
  const plain = isPlain(w.kind);
  function byDensity(gauge: number, density: number) {
    change(fromDensity(w.kind, gauge, density));
  }
  return (
    <div className="sl-mass">
      <div className="dm-options" role="group" aria-label="Как определить массу">
        <button
          type="button"
          aria-pressed={catalog}
          onClick={() => {
            const closest = choices(w.kind).reduce((best, next) =>
              Math.abs(next.gauge - w.gauge) < Math.abs(best.gauge - w.gauge) ? next : best,
            );
            change(closest);
          }}
        >
          Таблица
        </button>
        <button
          type="button"
          aria-pressed={w.origin === 'manual'}
          onClick={() => change(fromMeasurement(w.kind, w.gauge, w.mass))}
        >
          Своя масса
        </button>
        {plain && (
          <button
            type="button"
            aria-pressed={solid}
            onClick={() => {
              // Start with the effective density implied by the selected wire.
              byDensity(
                w.gauge,
                w.density ??
                  Math.min(
                    20000,
                    Math.max(500, Number(((w.mass * 4000) / (Math.PI * inMillimetres(w) ** 2)).toFixed(2))),
                  ),
              );
            }}
          >
            Диаметр и плотность
          </button>
        )}
      </div>
      {!catalog && (
        <div className="sl-pair">
          <Decimal
            label="Калибр, тысячные дюйма"
            min={5}
            max={100}
            digits={1}
            value={w.gauge}
            change={(g) => (solid ? byDensity(g, w.density!) : change(fromMeasurement(w.kind, g, w.mass)))}
          />
          {solid ? (
            <Decimal
              label="Плотность, кг/м³"
              min={500}
              max={20000}
              value={w.density!}
              change={(n) => byDensity(w.gauge, n)}
            />
          ) : (
            <Decimal
              key={unit}
              label={metric ? 'Масса μ, г/м' : 'Масса UW, фунт/дюйм'}
              min={metric ? 0.01 : 0.00000056}
              max={metric ? 60 : 0.00335991}
              digits={metric ? 6 : 10}
              value={metric ? w.mass : w.mass / poundPerInch}
              change={(n) => change(fromMeasurement(w.kind, w.gauge, n * (metric ? 1 : poundPerInch)))}
            />
          )}
        </div>
      )}
      {w.origin === 'manual' && (
        <div className="dm-options" role="group" aria-label="Единица линейной массы">
          <button type="button" aria-pressed={metric} onClick={() => units('metric')}>
            г/м
          </button>
          <button type="button" aria-pressed={!metric} onClick={() => units('imperial')}>
            фунт/дюйм
          </button>
        </div>
      )}
      <p className="dm-caption">
        {fmt(inMillimetres(w), 4)} мм · {fmt(w.mass, 5)} г/м · {fmt(w.mass / poundPerInch, 10)} фунт/дюйм
      </p>
      <p className="dm-caption">
        {catalog
          ? 'Калибр указан в дюймах. Массу на единицу длины берём из архивной таблицы D’Addario.'
          : solid
            ? 'Исходная плотность рассчитана по диаметру и массе. Уточните её у производителя. Формула подходит только для однородной струны.'
            : 'Возьмите UW из паспорта или разделите массу однородного отрезка на его длину. Обмотка входит в массу. При заданной массе калибр служит подписью.'}
      </p>
      {catalog && !plain && (
        <p className="dm-caption">По наружному диаметру струны с обмоткой массу точно не определить.</p>
      )}
    </div>
  );
}
