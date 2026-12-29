import {useLeft} from '../../school/orientation/useLeft';
import { useLayoutEffect, useMemo, useState } from 'react';
import { integer, practicePath } from '../../music/practice';
import ShareLink from '../practice/ShareLink';
import { formatNote } from '../../music/guitar';
import {
  analyzeShape,
  chordType,
  chordTypes,
  examples,
  identify,
  inversion,
  readShape,
  selectVoicings,
  shapeKey,
  shapeText,
  voicings,
  type Shape,
  type Voicing,
} from '../../music/chords';
import { formula, readRoot, writtenPitch, type Tone, firstFret, windowAt } from '../../music/theory';
import { Neck } from './Neck';
import { Practice, KeySelect, Listen, Spelling, Tones } from './Practice';

function ExampleTones({
  shape,
  setFirst,
  tones,
}: {
  shape: Shape;
  setFirst: (n: number) => void;
  tones?: Tone[];
}) {
  const { sounds } = analyzeShape(shape);
  return (
    <div className="mt-stringlist">
      <div className="label">Струны 6 → 1</div>
      {shape.map((f, i) => {
        const p = sounds.find((n) => n.string === 6 - i);
        const tone = tones?.find((n) => n.pc === p?.pitchClass);
        const label = p ? (tone ? writtenPitch(p, tone.note) : formatNote(p.midi)) : '—';
        return (
          <button
            type="button"
            key={i}
            onClick={() => setFirst(windowAt(Math.max(1, (f ?? 0) - 2)))}
            disabled={f === null}
            aria-description={p ? 'Показать ' + (6 - i) + '-ю струну, лад ' + f : 6 - i + '-я струна пропущена'}
          >
            <b>{f ?? '×'}</b>
            <small>{label}</small>
          </button>
        );
      })}
    </div>
  );
}

export function ChordFinder() {
  const [shape, setShape] = useState<Shape>(() => readShape(examples.Fmaj7)!);
  const [first, setFirst] = useState(1);
  const [selected, setSelected] = useState(0);
  const { sounds, bass, classes } = analyzeShape(shape);
  const candidates = identify(shape);
  const match = candidates[selected] ?? candidates[0];
  function load(value: Shape) {
    setShape(value);
    setSelected(0);
    setFirst(firstFret(value));
  }
  useLayoutEffect(() => {
    const params = new URLSearchParams(location.search);
    const given = readShape(params.get('shape'));
    if (given) {
      setShape(given);
      setSelected(integer(params.get('choice'), 0, identify(given).length - 1, 0));
      setFirst(windowAt(integer(params.get('position'), 1, 22, firstFret(given))));
    }
  }, []);
  function update(string: number, fret: number | null) {
    const next = shape.slice();
    next[6 - string] = fret;
    setShape(next);
    setSelected(0);
  }
  return (
    <Practice id="chord-finder">
      <div className="mt-examples">
        <span className="label">Примеры</span>
        {Object.entries(examples).map(([name, code]) => (
          <button
            type="button"
            key={name}
            aria-pressed={shapeText(shape) === shapeText(readShape(code)!)}
            onClick={() => load(readShape(code)!)}
          >
            {name}
          </button>
        ))}
        <button type="button" className="mt-reset" onClick={() => load([null, null, null, null, null, null])}>
          Очистить
        </button>
      </div>
      <div className="mt-split">
        <div>
          <Neck
            readout={
              match
                ? match.name + ' · ' + match.tones.map((t) => t.note).join(' ')
                : !sounds.length
                  ? 'Все струны заглушены'
                  : classes.size < 2
                    ? 'Пока одна нота'
                    : 'Нет точного совпадения'
            }
            shape={shape}
            first={first}
            setFirst={setFirst}
            mute={(s) => update(s, null)}
            pick={(p) => update(p.string, p.fret)}
            mark={(p) => {
              const tone = match?.tones.find((t) => t.pc === p.pitchClass);
              const active = p.fret === shape[6 - p.string];
              return active || p.fret === 0
                ? {
                    text: tone?.note ?? formatNote(p.midi, 'latin', 'sharp', false),
                    label: tone ? writtenPitch(p, tone.note) : undefined,
                    kind: active ? (tone?.number === 1 ? 'root' : 'note') : 'plain',
                    active,
                  }
                : undefined;
            }}
          />
          <ExampleTones shape={shape} setFirst={setFirst} tones={match?.tones} />
          <p className="mt-hint">
            Внизу показаны лады и звуки от толстой струны к тонкой. Нажмите на номер, чтобы найти его на схеме.
          </p>
        </div>
        <div className="mt-result" id="mt-result">
          <div role="status" aria-atomic="true">
            <p className="label">{match ? 'Аккорд и интервальная формула' : 'Результат'}</p>
            <h2 className={match ? 'mt-big' : 'mt-empty'}>
              {match?.name ??
                (!sounds.length
                  ? 'Все струны заглушены'
                  : classes.size < 2
                    ? 'Пока одна нота'
                    : 'Нет точного совпадения')}
            </h2>
            {match && (
              <p className="mt-type">
                {match.type.title} · {inversion(match.bass)}
              </p>
            )}
            {!match && (
              <p>
                {!sounds.length
                  ? 'Выберите открытые струны или нажмите на лады.'
                  : classes.size < 2
                    ? 'Добавьте ещё один звук другой высоты, например квинту.'
                    : 'В словаре нет аккорда точно с таким набором звуков. Проверьте лишние открытые струны или выберите пример.'}
              </p>
            )}
          </div>
          {match && (
            <>
              <p>
                Основной тон <b>{match.root}</b> · Бас <b>{match.bass.note}</b>
              </p>
              <Tones tones={match.tones} />
              <p>
                {match.type.explanation}{' '}
                {match.bass.number !== 1 && 'Буква справа от черты показывает нижнюю ноту.'}
              </p>
              {candidates.length > 1 && (
                <div className="mt-other">
                  <h3>Варианты названия</h3>
                  <div className="mt-radio">
                    {candidates.map((c, i) => (
                      <button
                        key={c.name}
                        type="button"
                        aria-pressed={i === selected}
                        onClick={() => setSelected(i)}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                  <p className="mt-hint">
                    Высоты совпадают. Выберите название по роли аккорда в вашей тональности.
                  </p>
                </div>
              )}
            </>
          )}
          {!match && bass && (
            <p>
              В басу {formatNote(bass.midi)}. На струнах звучат{' '}
              {sounds.map((p) => formatNote(p.midi)).join(', ')}.
            </p>
          )}
          <div className="mt-actions">
            <Listen pitches={sounds.map((p) => p.midi)} />
            {match && (
              <a
                className="mt-link"
                href={'/tools/chord-builder/?root=' + encodeURIComponent(match.root) + '&type=' + match.type.id}
              >
                Другие аппликатуры →
              </a>
            )}
          </div>
          {match && <Spelling tones={match.tones} />}
          <ShareLink
            label="Ссылка на аппликатуру"
            path={practicePath('/tools/chord-finder/', {
              shape: shapeKey(shape),
              position: first,
              choice: selected,
            })}
          />
          {match && ['Am', 'Am7', 'Cadd9', 'Fmaj7'].includes(match.name) && (
            <a className="mt-link" href={'/chords/' + match.name.toLowerCase() + '/'}>
              Как поставить {match.name} →
            </a>
          )}
        </div>
      </div>
    </Practice>
  );
}

function Diagram({ item }: { item: Voicing }) {
  const offset = item.first;
  return (
    <svg className="mt-box" viewBox="0 0 128 109" aria-hidden="true">
      <g stroke="currentColor">
        {[0, 1, 2, 3, 4].map((n) => (
          <path key={n} strokeWidth={n === 0 && offset === 1 ? 4 : 1} d={'M23 ' + (22 + 19 * n) + 'h90'} />
        ))}
        {item.shape.map((_, i) => (
          <path key={i} d={'M' + (23 + 18 * i) + ' 22v76'} strokeWidth={2 - i * 0.18} />
        ))}
      </g>
      <g textAnchor="middle" fill="currentColor" fontSize={12} fontWeight={650}>
        <text x="9" y="36">
          {offset}
        </text>
        {item.shape.map((f, i) =>
          !f ? (
            <text x={23 + 18 * i} y={14} key={i}>
              {f === null ? '×' : '○'}
            </text>
          ) : (
            <circle cx={23 + 18 * i} cy={22 + (f - offset + 0.5) * 19} r={6} key={i} />
          ),
        )}
      </g>
    </svg>
  );
}

export function ChordBuilder() {
  const left=useLeft();
  const [root, setRoot] = useState('C');
  const [id, setId] = useState('major');
  const [filter, setFilter] = useState('all');
  const [low, setLow] = useState('all');
  const [selected, setSelected] = useState('');
  const [position, setPosition] = useState<number>();
  const [showAll, setShowAll] = useState(false);
  const [limit, setLimit] = useState(6);
  useLayoutEffect(() => {
    const params = new URLSearchParams(location.search);
    setRoot(readRoot(params.get('root'), 'C'));
    const t = params.get('type');
    setId(chordTypes.find((item) => item.id === t || item.suffix === t)?.id ?? 'major');
  }, []);
  const type = chordType(id);
  const tones = formula(root, type.degrees);
  const all = useMemo(() => voicings(root, id), [root, id]);
  const filtered = all.filter(
    (v) => (low === 'all' || v.bass.degree === low) && (filter === 'all' || v.open === (filter === 'open')),
  );
  const visible = selectVoicings(filtered, limit);
  const current = visible.find((v) => shapeKey(v.shape) === selected) ?? visible[0];
  const first = position ?? (current ? firstFret(current.shape) : 1);
  function reset(resetFilters = false) {
    setSelected('');
    setPosition(undefined);
    setLimit(6);
    if (resetFilters) {
      setFilter('all');
      setLow('all');
    }
  }
  function choose(v: Voicing) {
    setSelected(shapeKey(v.shape));
    setPosition(undefined);
  }
  return (
    <Practice id="chord-builder">
      <div className="mt-config">
        <KeySelect
          value={root}
          set={(v) => {
            setRoot(v);
            reset(true);
          }}
        />
        <label className="mt-field mt-grow">
          Тип аккорда
          <select
            value={id}
            onChange={(e) => {
              setId(e.target.value);
              reset(true);
            }}
          >
            {chordTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {root + t.suffix} · {t.title}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-field">
          Позиция
          <select
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              reset();
            }}
          >
            <option value="all">Любая</option>
            <option value="open">Открытая</option>
            <option value="closed">Закрытая</option>
          </select>
        </label>
        <label className="mt-field">
          Нота в басу
          <select
            value={low}
            onChange={(e) => {
              setLow(e.target.value);
              reset();
            }}
          >
            <option value="all">Любая</option>
            {tones.map((t) => (
              <option key={t.degree} value={t.degree}>
                {t.note} · {inversion(t)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="mt-split">
        <div>
          <Neck
            readout={
              current ? current.name + ' · ' + tones.map((t) => t.note).join(' ') : 'Нет подходящих аппликатур'
            }
            first={first}
            setFirst={setPosition}
            shape={current?.shape}
            mark={(p) => {
              const t = tones.find((t) => t.pc === p.pitchClass);
              const active = current?.shape[6 - p.string] === p.fret;
              if (!t) return;
              if (active)
                return {
                  text: t.note,
                  label: writtenPitch(p, t.note),
                  kind: t.number === 1 ? 'root' : 'note',
                  active,
                };
              if (showAll || !current) return { text: t.note, label: writtenPitch(p, t.note), kind: 'ghost' };
            }}
          />
          <label className="mt-toggle">
            <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} /> Все
            позиции этих нот
          </label>
          {current && <ExampleTones shape={current.shape} setFirst={setPosition} tones={tones} />}
        </div>
        <div className="mt-result" id="mt-result">
          <div role="status">
            <p className="label">Аккорд и интервальная формула</p>
            <h2 className="mt-big">{current?.name ?? root + type.suffix}</h2>
            <p className="mt-type">{current ? inversion(current.bass) : 'Нет аппликатур с такими условиями'}</p>
          </div>
          <Tones tones={tones} />
          <p>{type.explanation}</p>
          {current ? (
            <div className="mt-actions">
              <Listen pitches={analyzeShape(current.shape).sounds.map((p) => p.midi)} />
              <a className="mt-link" href={'/tools/chord-finder/?shape=' + shapeKey(current.shape)}>
                Изменить на грифе →
              </a>
            </div>
          ) : (
            <button type="button" className="mt-link" onClick={() => reset(true)}>
              Сбросить фильтры
            </button>
          )}
          <Spelling tones={tones} />
          {current && (
            <ShareLink
              label="Ссылка на аппликатуру"
              path={practicePath('/tools/chord-finder/', {
                shape: shapeKey(current.shape),
                position: first,
                choice: Math.max(
                  0,
                  identify(current.shape).findIndex(
                    (candidate) => candidate.type.id === id && candidate.tones[0].pc === tones[0].pc,
                  ),
                ),
              })}
            />
          )}
        </div>
      </div>
      <div className="mt-shapes">
        <h2>Аппликатуры</h2>
<a className="mt-link" href={practicePath('/school/chords/',{root,type:id})}>Подробнее о пальцах, сложности и переходах ↗</a>
        <p className="mt-hint">
          {left?'Справа':'Слева'} шестая струна. Кружок — открытая, крестик — пропуск. Число сбоку указывает первый лад схемы.
        </p>
        {!current && (
          <p>В пределах четырёх ладов не нашлось полного состава. Попробуйте другую позицию или ноту в басу.</p>
        )}
        <div className="mt-slips">
          {visible.map((v) => (
            <button
              type="button"
              key={shapeKey(v.shape)}
              aria-pressed={v === current}
              aria-description="Лады от шестой к первой струне"
              onClick={() => choose(v)}
            >
              <strong>{v.name}</strong>
              <Diagram item={v} />
              <span>{v.open ? 'Открытая' : 'Закрытая'}</span>
              <small>{shapeText(v.shape)}</small>
            </button>
          ))}
        </div>
        {filtered.length > visible.length && (
          <button type="button" className="mt-link" onClick={() => setLimit((n) => n + 6)}>
            Ещё аппликатуры ↓
          </button>
        )}
        <p className="mt-hint">
          Схемы содержат все звуки формулы. В закрытой позиции нет открытых струн. Иногда понадобится баррэ,
          когда один палец прижимает несколько струн.
        </p>
      </div>
    </Practice>
  );
}
