import { Steps } from '../../school/access/Steps';
import { spokenNote, where } from '../../school/access/notation';
import { useLeft } from '../../school/orientation/useLeft';
import { useLayoutEffect, useState } from 'react';
import type { chordResource, ChordPage } from '../../data/chord-pages';
import { analyzeShape, readShape, shapeText } from '../../music/chords';
import { formatNote } from '../../music/guitar';
import { russian, positionText } from '../../music/theory';
import { integer, practicePath } from '../../music/practice';
import { Listen, VoiceGroup, Spelling } from '../tools/Practice';
import Diagram from './Diagram';
import ShareLink from './ShareLink';
import './chords.css';

type Props = {
  sheet: ReturnType<typeof chordResource>;
  plain: string;
  focus: number;
  compare: ChordPage['compare'];
};
const fingerNames = ['', 'Указательный', 'Средний', 'Безымянный', 'Мизинец'];

export default function ChordSheet({ sheet, focus, plain, compare }: Props) {
  const left = useLeft();
  const { name, meta, forms, tones } = sheet;
  const [which, setWhich] = useState(0);
  const [string, setString] = useState(focus);
  const form = forms[which];
  const { sounds } = analyzeShape(form.shape);
  const current = sounds.find((n) => n.string === string);
  const finger = Number(form.fingers[6 - string]);
  const part = tones.find((t) => t.pc === current?.pitchClass);
  const path = practicePath(meta.href, { form: which + 1, string });
  useLayoutEffect(() => {
    const params = new URLSearchParams(location.search);
    setWhich(integer(params.get('form'), 1, forms.length, 1) - 1);
    setString(integer(params.get('string'), 1, 6, focus));
  }, [focus, forms.length]);
  function change(i: number) {
    const options = analyzeShape(forms[i].shape).sounds;
    const pc = current?.pitchClass;
    const preferred =
      options.find((n) => n.pitchClass === pc && n.string === string) ??
      options.find((n) => n.pitchClass === pc);
    setString(preferred?.string ?? options[0].string);
    setWhich(i);
  }
  return (
    <VoiceGroup>
      <div className="mt ch-sheet">
        <div className="ch-cover rf-note">
          <div className="ch-cover-name">
            <strong>{name}</strong>
            <div>
              <p className="label">
                Форма {which + 1} / {forms.length}
              </p>
              <p>{plain}</p>
            </div>
          </div>
          <div className="ch-paper">
            <Diagram shape={form.shape} selected={string} choose={setString} fingers={form.fingers} />
            <div className="ch-frets">{shapeText(form.shape)}</div>
          </div>
          <div className="ch-playing">
            <div role="status" aria-atomic="true">
              {current && part ? (
                <>
                  <div>
                    <b>{formatNote(current.midi)}</b> · {russian(part.note)} · Ступень {part.degree}
                  </div>
                  <small>
                    {positionText(current)}
                    {finger ? ' · ' + fingerNames[finger] : ''}
                  </small>
                </>
              ) : (
                <div>
                  <b>×</b> · {string}-ю струну пропустите
                </div>
              )}
            </div>
            <Listen pitches={current ? [current.midi] : []} label="Одна струна" />
          </div>
        </div>
        <div className="ch-build">
          <p className="eyebrow">Постановка пальцев</p>
          <div className="rf-choice" role="group" aria-label="Варианты аппликатуры">
            {forms.map((item, i) => (
              <button type="button" key={i} aria-pressed={which === i} onClick={() => change(i)}>
                {item.label}
              </button>
            ))}
          </div>
          <p className="rf-copy" aria-live="polite">
            {form.instruction}
          </p>
          <p className="mt-hint">
            {left ? 'Справа' : 'Слева'} шестая струна. ○ — открытая, × — пропустить. В точках указаны пальцы от
            указательного до мизинца. Нажмите на струну, чтобы проверить её отдельно.
          </p>
          <Steps
            active={6 - string}
            description={{
              title: 'Аппликатура по струнам',
              intro: name + '. От шестой струны к первой, ' + (left ? 'справа налево.' : 'слева направо.'),
              lines: form.shape.map((f, i) => {
                const s = 6 - i,
                  n = sounds.find((t) => t.string === s),
                  finger = Number(form.fingers[i]);
                return f === null || !n
                  ? 'Струну ' + s + ' пропустите.'
                  : where(s, f) +
                      '. ' +
                      (finger ? fingerNames[finger] + ' палец. ' : '') +
                      'Звучит ' +
                      spokenNote(n.midi) +
                      '.';
              }),
            }}
          />
          <h2>Состав и формула</h2>
          <div className="ch-formula">
            {tones.map((t) => {
              const mark = sounds.find((n) => n.pitchClass === t.pc)!;
              return (
                <button
                  type="button"
                  key={t.degree}
                  aria-pressed={part === t}
                  onClick={() => setString(mark.string)}
                >
                  <span>{t.note}</span>
                  <small>{russian(t.note)}</small>
                  <b>{t.degree}</b>
                </button>
              );
            })}
          </div>
          <div className="mt-actions">
            <Listen pitches={sounds.map((n) => n.midi)} label={'Слушать ' + name} />
            <a className="mt-link" href={'/tools/chord-finder/?shape=' + form.code}>
              Изменить форму →
            </a>
          </div>
          <Spelling tones={tones} />
          <ShareLink path={path} label="Ссылка на аппликатуру" />
        </div>
      </div>
      <section className="mt ch-compare rf-block">
        <div>
          <p className="eyebrow">Проверка на слух</p>
          <h2>Сравните с {name}</h2>
          <Listen pitches={sounds.map((n) => n.midi)} label={'Ещё раз ' + name} />
        </div>
        {compare.map((c) => (
          <div key={c.name}>
            <h3>{c.name}</h3>
            <p>{c.reason}</p>
            <div className="mt-actions">
              <Listen
                pitches={analyzeShape(readShape(c.code)!).sounds.map((p) => p.midi)}
                label={'Слушать ' + c.name}
              />
              <a className="mt-link" href={c.href ?? '/tools/chord-finder/?shape=' + c.code}>
                Схема {c.name} →
              </a>
            </div>
          </div>
        ))}
      </section>
    </VoiceGroup>
  );
}
