import {useLeft} from '../../school/orientation/useLeft';
import { useLayoutEffect, useState, useRef } from 'react';
import { capoSettings, capoResult, type CapoSettings } from '../../music/keys';
import { chordTypes, shapeText } from '../../music/chords';
import { formatNote } from '../../music/guitar';
import { practicePath } from '../../music/practice';
import { Listen, VoiceGroup, KeySelect } from '../tools/Practice';
import Diagram from './Diagram';
import { revealPanel } from './reveal';
import ShareLink from './ShareLink';
import './capo.css';

const queries = [
  ['sound', 'Что прозвучит?'],
  ['shape', 'Какую форму взять?'],
  ['fret', 'На какой лад поставить?'],
] as const;
export default function CapoCalculator() {
  const left=useLeft();
  const panel = useRef<HTMLDivElement>(null);
  const [settings, set] = useState(() => capoSettings(new URLSearchParams()));
  useLayoutEffect(() => set(capoSettings(new URLSearchParams(location.search))), []);
  const { mode, type, spelling } = settings;
  const { shape, sound, place, suffix, first, positions, raised, table } = capoResult(settings);
  const formName = shape + suffix,
    soundName = sound + suffix;
  function update(next: Partial<CapoSettings>) {
    set({ ...settings, root: shape, target: sound, fret: place, ...next });
  }
  function select(fret: number) {
    update({ mode: mode === 'shape' ? 'shape' : 'sound', fret });
    revealPanel(panel.current, 880);
  }
  const link = practicePath('/tools/capo-calculator/', {
    mode,
    root: shape,
    target: sound,
    type,
    fret: place,
    sign: spelling,
  });
  return (
    <VoiceGroup>
      <div className="mt dm-capo">
        <div className="rf-choice" role="group" aria-label="Что рассчитать">
          {queries.map(([key, label]) => (
            <button type="button" key={key} aria-pressed={key === mode} onClick={() => update({ mode: key })}>
              {label}
            </button>
          ))}
        </div>
        <div className="mt-config">
          {mode !== 'shape' && (
            <KeySelect title="Форма от ноты" value={shape} set={(root) => update({ root })} />
          )}
          {mode !== 'sound' && (
            <KeySelect title="Нужный звук от" value={sound} set={(target) => update({ target })} />
          )}
          <label className="mt-field mt-grow">
            Тип аккорда
            <select value={type} onChange={(e) => update({ type: e.target.value })}>
              {chordTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {(mode === 'shape' ? sound : shape) + t.suffix} · {t.title}
                </option>
              ))}
            </select>
          </label>
          {mode !== 'fret' && (
            <label className="mt-field">
              Лад зажима
              <select value={place} onChange={(e) => update({ fret: +e.target.value })}>
                {table.map((t) => (
                  <option key={t.fret} value={t.fret}>
                    {t.fret || 'Без зажима'}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="mt-field">
            Знаки в расчёте
            <select
              value={spelling}
              onChange={(e) => update({ spelling: e.target.value === 'flat' ? 'flat' : 'sharp' })}
            >
              <option value="sharp">Диезы ♯</option>
              <option value="flat">Бемоли ♭</option>
            </select>
          </label>
        </div>
        <div className="cp-work">
          <div className="mt-result" ref={panel} tabIndex={-1}>
            <div className="cp-answer" role="status" aria-atomic="true">
              <div data-solved={mode === 'shape' || undefined}>
                <span className="label">Форма</span>
                <strong>{formName}</strong>
              </div>
              <div data-solved={mode === 'fret' || undefined}>
                <span className="label">Лад</span>
                <strong>{place}</strong>
              </div>
              <div data-solved={mode === 'sound' || undefined}>
                <span className="label">Звучит</span>
                <strong>{soundName}</strong>
              </div>
            </div>
            <p>
              {place === 0
                ? 'Форма и звучание совпадают. Зажим можно снять. На двенадцатом ладу та же форма прозвучит октавой выше.'
                : 'Поставьте каподастр на ' +
                  place +
                  '-м ладу и возьмите форму ' +
                  formName +
                  ' от зажима. Получится ' +
                  soundName +
                  '.'}
            </p>
            {first ? (
              <div className="cp-example">
                <div className="cp-diagram">
                  <Diagram shape={first.shape} tiny />
                  <p>{shapeText(first.shape)}</p>
                </div>
                <div>
                  <div className="cp-row">
                    <p className="label">Без зажима</p>
                    <p>{positions.map((p) => formatNote(p.midi, 'latin', spelling)).join(' · ')}</p>
                    <Listen label={'Форма ' + formName} pitches={positions.map((p) => p.midi)} />
                  </div>
                  <div className="cp-row">
                    <p className="label">{place ? 'С зажимом · ' + place + ' лад' : 'На открытом грифе'}</p>
                    <p>{raised.map((p) => formatNote(p.midi, 'latin', spelling)).join(' · ')}</p>
                    <Listen label={'Звучит ' + soundName} pitches={raised.map((p) => p.midi)} />
                  </div>
                </div>
              </div>
            ) : (
              <p>
                Для этого аккорда и лада в пределах 22 ладов не нашлось полной формы с основным тоном в басу.
                Попробуйте другой лад или обращение в конструкторе.
              </p>
            )}
            {first && (
              <p className="mt-hint">
                {left?'Справа':'Слева'} шестая струна. Лады считаем от зажима. Крестик — струну пропустить, ноль — не прижимать
                пальцем. Например, лад 2 на схеме соответствует {place + 2}-му ладу гитары.
              </p>
            )}
            <a className="mt-link" href={practicePath('/tools/chord-builder/', { root: shape, type })}>
              Другие формы {formName} →
            </a>
            <ShareLink path={link} label="Ссылка на расчёт" />
          </div>
          <div>
            <h2>Таблица по ладам</h2>
            <p className="mt-hint">
              {mode === 'shape'
                ? 'Сохраняем звучание ' + soundName + '. Меняется форма.'
                : 'Сохраняем форму ' + formName + '. Меняется звучание.'}{' '}
              Нажмите на лад для сравнения.{mode === 'fret' && ' Вы перейдёте в режим «Что прозвучит?».'}
            </p>
            <table className="rf-table">
              <thead>
                <tr>
                  <th scope="col">Лад</th>
                  <th scope="col">Форма</th>
                  <th scope="col">Звучит</th>
                </tr>
              </thead>
              <tbody>
                {table.map((t) => (
                  <tr key={t.fret} data-active={place === t.fret || undefined}>
                    <td>
                      <button
                        type="button"
                        onClick={() => select(t.fret)}
                        aria-pressed={place === t.fret}
                        aria-label={
                          'Лад ' + t.fret + ', форма ' + t.form + suffix + ', звучит ' + t.sound + suffix
                        }
                      >
                        {t.fret || '0'}
                      </button>
                    </td>
                    <td>{t.form + suffix}</td>
                    <td>{t.sound + suffix}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-hint">
              Знаки в таблице зависят от выбранного написания. A♯ и B♭ — одна высота на гитаре. При поиске лада
              выбирается первый подходящий от 0 до 11.
            </p>
          </div>
        </div>
      </div>
    </VoiceGroup>
  );
}
