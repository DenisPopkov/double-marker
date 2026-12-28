import { useEffect, useMemo, useRef, useState } from 'react';
import type { Player } from '../../academy/usePlayer';
import { audioBuffer, download, pcmWav } from '../practice/recording';
import { preset, groups, demoPhrase, colouredDemo, reading, graph, levelText, labRate, exportIR } from './bank';
import './impulses.css';
const tips = [
  'Смените верхнюю настройку с 700 на 4300 Гц. Следите за первым щелчком. Нижняя настройка остаётся на 82 Гц.',
  'Сколько копий осталось? В окне 2 мс есть только прямой звук, в 12 мс к нему добавляются две, в 48 мс — четыре.',
  'У копии задержка 0,5 мс. Выберите 100 % и сравните уровни на 1 и 2 кГц. Глубокий провал слышнее на богатой обертонами атаке.',
];
export function ImpulseLab({ player, chapter }: { player?: Player; chapter: number }) {
  const [group, setGroup] = useState(
    [5, 6, 8, 15, 19].includes(chapter) ? 1 : [10, 11, 12, 20].includes(chapter) ? 2 : 0,
  );
  const [option, choose] = useState(1);
  const [ms, size] = useState(200);
  const [playing, start] = useState('');
  const [failure, error] = useState('');
  const here = useRef<HTMLElement>(null);
  const ctx = useRef<AudioContext | null>(null);
  const current = useRef<AudioBufferSourceNode | null>(null),
    token = useRef(0);
  const phrase = useRef<Float32Array | null>(null);
  const bank = useMemo(() => [0, 1, 2].map((i) => preset(group, i)), [group]);
  const ir = bank[option];
  const curve = useMemo(() => graph(ir.h), [ir]);
  const words = [125, 1000, 2000, 4000].map((f) => [f + ' Гц', levelText(reading(ir.h, f))]);
  function cancel() {
    token.current++;
    const p = current.current;
    if (!p) return;
    p.onended = null;
    p.stop();
    p.disconnect();
    current.current = null;
  }
  function stop() {
    cancel();
    start('');
  }
  function switchBank(a: number, b: number) {
    stop();
    error('');
    setGroup(a);
    choose(b);
  }
  useEffect(() => {
    if (location.hash === '#impulse') here.current?.scrollIntoView({ block: 'start' });
    const pause = (event: Event) => {
      if (event.target instanceof HTMLMediaElement || document.hidden) stop();
    };
    document.addEventListener('play', pause, true);
    document.addEventListener('visibilitychange', pause);
    return () => {
      cancel();
      void ctx.current?.close();
      ctx.current = null;
      document.removeEventListener('play', pause, true);
      document.removeEventListener('visibilitychange', pause);
    };
  }, []);
  useEffect(() => {
    if (player?.cursor.key) stop();
  }, [player?.cursor.key]);
  async function listen(kind: 'dry' | 'fx' | 'pair') {
    stop();
    player?.stop();
    error('');
    if (kind === playing) return;
    const version = token.current;
    start(kind);
    try {
      const clock = (ctx.current ??= new AudioContext());
      await clock.resume();
      if (version !== token.current) return;
      const data = (phrase.current ??= demoPhrase());
      const rate = labRate,
        offset = kind === 'pair' ? Math.round(rate * 2.8) : 0;
      const samples = new Float32Array(data.length + offset);
      if (kind !== 'fx') samples.set(data);
      if (kind !== 'dry') samples.set(colouredDemo(data, group, option), offset);
      const raw = clock.createBufferSource();
      raw.buffer = audioBuffer(clock, { rate, samples });
      raw.connect(clock.destination);
      raw.onended = () => {
        if (version === token.current) stop();
      };
      raw.start();
      current.current = raw;
    } catch {
      if (version === token.current) {
        stop();
        error('Браузер не запустил звук. Повторите в активной вкладке.');
      }
    }
  }
  return (
    <section className="dm-impulse" id="impulse" ref={here} aria-label="Лаборатория импульсов">
      <div className="ir-head">
        <div>
          <span>Звуковая лаборатория · 86</span>
          <h3>Как меняется одна фраза</h3>
        </div>
        <strong>IR / 0{3 * group + option + 1}</strong>
      </div>
      <div className="ir-bank" role="group" aria-label="Тип опыта">
        {groups.map((name, i) => (
          <button key={i} type="button" aria-pressed={group === i} onClick={() => switchBank(i, 1)}>
            {name}
          </button>
        ))}
      </div>
      <div className="ir-view">
        <div className="ir-plot">
          <svg
            viewBox="-44 -12 558 211"
            role="img"
            aria-label={'Уровень по частоте. ' + words.map((w) => w.join(' · ')).join('. ')}
          >
            {[0, 1, 2, 3, 4].map((j) => (
              <g key={j}>
                <path d={'M0 ' + 42 * j + 'h480'} stroke="#445069" />
                <text x="-6" textAnchor="end" y={42 * j + 5}>
                  {-12 * j}
                </text>
              </g>
            ))}
            {['32', '128', '512', '2048', '8192'].map((t, i) => (
              <g key={i}>
                <path stroke="#445069" d={'M' + 120 * i + ' 0v168'} />
                <text x={120 * i} y={190} textAnchor="middle">
                  {t}
                </text>
              </g>
            ))}
            <polyline points={curve} fill="none" stroke="#ffce20" strokeLinejoin="round" strokeWidth="3.5" />
          </svg>
          <div className="ir-units">Уровень в дБ · частота в Гц</div>
        </div>
        <div className="ir-readings" aria-live="polite">
          {words.map(([k, n]) => (
            <div key={k}>
              <span>{k}</span>
              <b>{n}</b>
            </div>
          ))}
        </div>
      </div>
      <div className="ir-bank ir-values" role="group" aria-label="Вариант отклика">
        {bank.map(({ id, label }, i) => (
          <button key={id} type="button" aria-pressed={option === i} onClick={() => switchBank(group, i)}>
            {label}
          </button>
        ))}
      </div>
      <p>{tips[group]}</p>
      <div className="ir-transport">
        {(['dry', 'fx', 'pair'] as const).map((key, i) => (
          <button type="button" key={key} aria-pressed={playing === key} onClick={() => listen(key)}>
            {playing === key ? '■ Стоп' : '▶ ' + ['Струна', 'С фильтром', 'Сравнить оба'][i]}
          </button>
        ))}
      </div>
      {failure && <p role="alert">{failure}</p>}
      <p className="ir-help">
        Этюд 18А · 96 ударов в минуту. В сравнении сначала звучит струна, затем тот же такт с фильтром.
        Громкость не выравнивается.
      </p>
      <div className="ir-save">
        <label>
          Длина WAV{' '}
          <select value={ms} onChange={(e) => size(Number(e.target.value))}>
            <option value="200">200 мс</option>
            <option value="500">500 мс</option>
          </select>
        </label>
        <button
          type="button"
          onClick={() => download(pcmWav(exportIR(ir.h, ms)), 'DM-IR-' + ir.id + '-' + ms + 'ms.wav')}
        >
          Скачать импульс ↓
        </button>
      </div>
      <p className="ir-help">
        Моно · 48 кГц · 16 бит. В файл записан сам учебный фильтр, рассчитанный по формуле. В конце добавлены
        нули. Для прослушивания используйте кнопки выше. Не воспроизводите импульс как музыку.
      </p>
    </section>
  );
}
