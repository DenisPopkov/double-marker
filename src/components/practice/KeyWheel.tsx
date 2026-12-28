import { useLayoutEffect, useState } from 'react';
import { circle, circleKeys, keyDetails } from '../../music/keys';
import { integer, oneOf, practicePath } from '../../music/practice';
import { russian } from '../../music/theory';
import { Listen, VoiceGroup } from '../tools/Practice';
import ShareLink from './ShareLink';
import DiatonicTriads from './DiatonicTriads';
import './wheel.css';

function polar(step: number, r: number) {
  const angle = (Math.PI * step) / 6;
  return [(50 + r * Math.sin(angle)).toFixed(5), (50 - r * Math.cos(angle)).toFixed(5)];
}
function slice(index: number, r: number, inner: number) {
  const a = index - 0.5,
    b = index + 0.5;
  return (
    'M' +
    polar(a, r).join(' ') +
    ' A' +
    r +
    ' ' +
    r +
    ' 0 0 1 ' +
    polar(b, r).join(' ') +
    ' L' +
    polar(b, inner).join(' ') +
    ' A' +
    inner +
    ' ' +
    inner +
    ' 0 0 0 ' +
    polar(a, inner).join(' ') +
    ' Z'
  );
}
function spot(index: number, r: number) {
  const [x, y] = polar(index, r);
  return { left: x + '%', top: y + '%' };
}
const pairOptions = circle(true).flatMap(({ major, relative, index }) =>
  index === 6
    ? [
        { major: 'F♯', relative: 'D♯' },
        { major, relative },
      ]
    : [{ major, relative }],
);
export default function KeyWheel() {
  const [major, setMajor] = useState('C');
  const [minor, setMinor] = useState(false);
  const [flat, setFlat] = useState(false);
  const [chord, setChord] = useState(0);
  useLayoutEffect(() => {
    const params = new URLSearchParams(location.search);
    const base = oneOf(params.get('major')?.replace('#', '♯').replace('b', '♭') ?? null, circleKeys, 'C');
    setMajor(base);
    setMinor(params.get('mode') === 'minor');
    setFlat(
      base === 'G♭' ||
        (base !== 'F♯' && (params.has('flat') ? params.get('flat') === '1' : base.includes('♭'))),
    );
    setChord(integer(params.get('chord'), 1, 7, 1) - 1);
  }, []);
  const data = keyDetails(major, minor);
  const wheel = circle(flat);
  const keyName = minor ? data.relative + 'm' : major;
  const path = practicePath('/tools/circle-of-fifths/', {
    major,
    mode: minor ? 'minor' : 'major',
    flat,
    chord: chord + 1,
  });
  function choose(key: string, m: boolean) {
    setMajor(key);
    setMinor(m);
    setChord(0);
    if (key === 'F♯' || key === 'B') setFlat(false);
    if (key === 'G♭' || key === 'D♭') setFlat(true);
  }
  function switchAlias() {
    if (data.index === 6) choose(flat ? 'F♯' : 'G♭', minor);
    setFlat(!flat);
  }
  function step(n: number) {
    const next = wheel[(data.index + n + 12) % 12];
    choose(next.major, minor);
  }
  return (
    <VoiceGroup>
      <div className="mt">
        <div className="dm-keys">
          <div>
            <div
              className="dm-wheel"
              role="group"
              aria-label="Внешний круг мажорных и внутренний круг минорных тональностей"
            >
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="49.3" fill="var(--paper)" stroke="var(--ink)" strokeWidth=".46" />
                {wheel.map(({ index }) => (
                  <g key={index} stroke="var(--ink)" strokeWidth=".27">
                    <path
                      d={slice(index, 47, 33.4)}
                      fill={data.index === index ? (minor ? '#ffdaa8' : 'var(--orange)') : 'var(--paper)'}
                    />
                    <path
                      d={slice(index, 33.4, 19)}
                      fill={data.index === index ? (minor ? 'var(--orange)' : '#ffdaa8') : '#e7e0cb'}
                    />
                  </g>
                ))}
                {Array.from({ length: 60 }, (_, i) => (
                  <path
                    key={i}
                    d={
                      'M' +
                      polar(i / 5, i % 5 === 0 ? 47.05 : 48).join(' ') +
                      'L' +
                      polar(i / 5, 49.1).join(' ')
                    }
                    stroke="var(--ink)"
                    strokeWidth={i % 5 === 0 ? 0.5 : 0.18}
                  />
                ))}
                <circle cx="50" cy="50" r="18.8" fill="var(--ink)" />
              </svg>
              {wheel.map(({ major: label, relative, index }) => (
                <div key={index}>
                  <button
                    type="button"
                    style={spot(index, 40)}
                    aria-pressed={label === major && !minor}
                    onClick={() => choose(label, false)}
                    aria-label={label + ' · ' + russian(label) + ' мажор'}
                  >
                    {label}
                  </button>
                  <button
                    type="button"
                    className="kw-minor"
                    style={spot(index, 26.1)}
                    aria-pressed={label === major && minor}
                    onClick={() => choose(label, true)}
                    aria-label={relative + 'm · ' + russian(relative) + ' минор'}
                  >
                    {relative}
                    <span>m</span>
                  </button>
                </div>
              ))}
              <div className="kw-center" aria-hidden="true">
                <small>ТОНИКА</small>
                <strong>{keyName}</strong>
                <span>{data.signed ? Math.abs(data.signed) + (data.signed > 0 ? ' ♯' : ' ♭') : '0'}</span>
              </div>
            </div>
            <div className="kw-switch">
              <span>Внизу круга</span>
              <button type="button" className="mt-link" onClick={switchAlias}>
                {flat ? 'Заменить G♭ на F♯' : 'Заменить F♯ на G♭'}
              </button>
            </div>
          </div>
          <div>
            <div className="kw-config">
              <label className="mt-field">
                Пара тональностей
                <select value={major} onChange={(e) => choose(e.target.value, minor)}>
                  {pairOptions.map(({ major, relative }) => (
                    <option key={major} value={major}>
                      {major} / {relative}m
                    </option>
                  ))}
                </select>
              </label>
              <div className="rf-choice" role="group" aria-label="Лад">
                <button type="button" aria-pressed={!minor} onClick={() => choose(major, false)}>
                  Мажор
                </button>
                <button type="button" aria-pressed={minor} onClick={() => choose(major, true)}>
                  Минор
                </button>
              </div>
            </div>
            <div className="mt-result kw-info">
              <div role="status" aria-atomic="true">
                <p className="label">
                  {minor ? 'Натуральный минор' : 'Мажор'} · {keyName}
                </p>
                <h2 className="mt-big">{data.title}</h2>
                <p className="mt-type">
                  {data.signs.length ? 'Знаков при ключе · ' + data.signs.length : 'Без знаков при ключе'}
                </p>
                {data.signs.length > 0 && <p className="kw-signs">{data.signs.join(' ')}</p>}
                <div className="kw-tones">
                  {data.tones.map((t) => (
                    <b key={t.degree}>{t.note}</b>
                  ))}
                </div>
              </div>
              <p>
                Параллельная тональность —{' '}
                <button type="button" className="mt-link" onClick={() => choose(major, !minor)}>
                  {minor ? major : data.relative + 'm'} · {russian(minor ? major : data.relative)}{' '}
                  {minor ? 'мажор' : 'минор'} →
                </button>
              </p>
              <div className="mt-actions">
                <Listen label={'Слушать ' + keyName} pitches={data.chords[0].pitches} />
                <a className="mt-link" href={data.scale}>
                  Гамма на грифе →
                </a>
              </div>
              <ShareLink path={path} label="Ссылка на тональность" />
            </div>
            <div className="kw-neighbours" role="group" aria-label="Соседние тональности">
              {[-1, 1].map((n) => {
                const next = wheel[(data.index + n + 12) % 12];
                const label = minor ? next.relative + 'm' : next.major;
                return (
                  <button type="button" key={n} onClick={() => step(n)}>
                    {n < 0 ? '← ' + label : label + ' →'}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <DiatonicTriads tones={data.tones} index={chord} choose={setChord} />
      </div>
    </VoiceGroup>
  );
}
