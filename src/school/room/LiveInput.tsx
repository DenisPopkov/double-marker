import { useEffect, useRef, useState } from 'react';
import {
  InputRack,
  type AudioRoute,
  type InputSide,
  type LiveMode,
  type SessionInfo,
} from '../../music/live-rig';
import { toDb } from '../../music/rig-signal';
import type { Rig, Side } from '../../music/rig';

function lag(ms?: number) {
  return ms == null ? 'нет данных' : ms.toLocaleString('ru-RU') + ' мс';
}
function LiveMeter({ label, peak }: { label: string; peak: number }) {
  const db = Math.max(-60, Math.min(12, toDb(peak)));
  const amount = Math.min(100, 100 + (100 * db) / 60);
  const clipped = peak >= 0.99;
  return (
    <div className="rm-meter" data-hot={clipped}>
      <span>{label}</span>
      <meter aria-label={label} min={-60} max={12} high={-3} optimum={-12} value={db} className="sr-only" />
      <span className="rm-lit">
        <i style={{ width: amount + '%' }} />
      </span>
      <span>
        {clipped ? 'Пик · ' : ''}
        {db <= -60 ? '−∞' : Math.round(db)} дБ
      </span>
    </div>
  );
}
const initial = { device: '', channel: 'mix' as InputSide, latency: 'interactive' as LiveMode };
type Props = { rig: Rig; ir?: AudioBuffer; side: Side; onUse: (enabled: boolean) => void; blocked: boolean };

export function LiveInput({ rig, ir, side, onUse, blocked }: Props) {
  const hardware = useRef<InputRack | null>(null);
  const [route, routeTo] = useState<AudioRoute>(initial);
  const [info, setInfo] = useState<SessionInfo>(),
    [ports, setPorts] = useState<SessionInfo['sources']>([]);
  const [volume, level] = useState(-32),
    [trim, adjust] = useState(0);
  const [listening, hear] = useState(false),
    [waiting, wait] = useState(false),
    [notice, report] = useState('');
  const [meters, setMeters] = useState({ dry: 0, wet: 0 });
  const last = useRef({ onUse });
  last.current = { onUse };

  function stop(message = '') {
    hardware.current?.close();
    hardware.current = null;
    wait(false);
    hear(false);
    setInfo(undefined);
    setMeters({ dry: 0, wet: 0 });
    last.current.onUse(false);
    report(message);
  }
  useEffect(() => {
    const hide = () => {
      if (hardware.current) stop('Вход отключён. Чтобы вернуться к игре, снова подключите гитару.');
    };
    const visible = () => {
      if (document.hidden) hide();
    };
    window.addEventListener('pagehide', hide);
    document.addEventListener('visibilitychange', visible);
    return () => {
      window.removeEventListener('pagehide', hide);
      document.removeEventListener('visibilitychange', visible);
      if (hardware.current) {
        hardware.current.close();
        hardware.current = null;
        last.current.onUse(false);
      }
    };
  }, []);
  useEffect(() => {
    if (!info || !hardware.current) return;
    const rack = hardware.current;
    const tick = window.setTimeout(() => {
      try {
        rack.wire(rig, ir);
      } catch (e) {
        stop(e instanceof Error ? e.message : 'Не удалось собрать цепь.');
      }
    }, 45);
    return () => window.clearTimeout(tick);
  }, [rig, ir, info]);
  useEffect(() => {
    if (!info) return;
    const draw = window.setInterval(() => {
      const now = hardware.current?.measure();
      if (now)
        setMeters((old) => ({
          dry: Math.max(old.dry * 0.78, now.dry),
          wet: Math.max(old.wet * 0.78, now.wet),
        }));
    }, 72);
    return () => window.clearInterval(draw);
  }, [info]);
  useEffect(() => hardware.current?.volume(listening, volume, trim), [listening, volume, trim, info]);
  useEffect(() => {
    if (blocked && hardware.current) stop('Вход выключен на время переподключения кабелей.');
  }, [blocked]);

  async function start() {
    if (hardware.current || blocked) return;
    const rack = new InputRack((text) => {
      if (hardware.current === rack) stop(text);
    });
    hardware.current = rack;
    hear(false);
    level(-32);
    report('');
    wait(true);
    onUse(true);
    try {
      const session = await rack.open(route);
      if (hardware.current !== rack) return;
      wait(false);
      if (session.channels === 1) routeTo({ ...route, channel: 'mix' });
      setInfo(session);
      setPorts(session.sources);
    } catch (e) {
      if (hardware.current !== rack) return;
      const name = e instanceof Error ? e.name : '';
      const message =
        name === 'NotAllowedError'
          ? 'Браузер не разрешил вход. Проверьте доступ к микрофону для этого сайта.'
          : ['NotFoundError', 'OverconstrainedError'].includes(name)
            ? 'Выбранный аудиовход недоступен. Подключите интерфейс и попробуйте системный вход.'
            : name === 'NotReadableError'
              ? 'Не удалось открыть интерфейс. Проверьте, не занят ли он другим приложением.'
              : e instanceof Error && /[а-я]/i.test(e.message)
                ? e.message
                : 'Не удалось запустить прослушивание. Проверьте устройство.';
      stop(message);
    }
  }
  function change(next: Partial<AudioRoute>) {
    if (hardware.current) stop('Вход выключен. Подключите его с новыми настройками.');
    routeTo({ ...route, ...next });
  }
  return (
    <details
      className="rm-live"
      onToggle={(e) => {
        if (!e.currentTarget.open && hardware.current) stop();
      }}
    >
      <summary>
        <i aria-hidden="true" className={info ? 'connected' : ''} />
        Гитара вживую{' '}
        <small>
          {waiting
            ? 'Ожидание доступа'
            : info
              ? listening
                ? 'Слышно в наушниках'
                : 'Проверка уровня'
              : 'Вход выключен'}
        </small>
      </summary>
      <div className="rm-live-body">
        <div>
          <p>
            Подключите гитару к инструментальному входу интерфейса. Для пробы подойдёт и микрофон. Сигнал
            обрабатывается здесь, без сохранения и отправки на сервер.
          </p>
          <div className="rm-control-grid">
            <label>
              Устройство
              <select value={route.device} onChange={(e) => change({ device: e.currentTarget.value })}>
                <option value="">Системный вход</option>
                {ports.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Буфер
              <select
                value={route.latency}
                onChange={(e) => change({ latency: e.currentTarget.value as LiveMode })}
              >
                <option value="interactive">Малая задержка</option>
                <option value="balanced">Стабильная игра</option>
              </select>
            </label>
          </div>
          <div className="rm-actions">
            {waiting || info ? (
              <button type="button" className="rm-warn" onClick={() => stop()}>
                {waiting ? 'Отменить подключение' : 'Отключить вход'}
              </button>
            ) : (
              <button type="button" className="rm-main" onClick={start} disabled={blocked}>
                Подключить аудиовход
              </button>
            )}
            <a href="/school/device/">Проверить устройство ↗</a>
          </div>
          <p className="rm-note" role="status">
            {waiting
              ? 'Разрешите доступ к микрофону в окне браузера.'
              : info
                ? info.name + ' · ' + info.rate.toLocaleString('ru-RU') + ' Гц'
                : notice ||
                  'Имена доступных входов появятся после разрешения. При смене вкладки вход отключится.'}
          </p>
          {info?.filtered && <p>Браузер оставил автоматическую обработку. Она может изменить тембр гитары.</p>}
        </div>
        <div>
          <h4>Уровень · канал {side}</h4>
          <LiveMeter peak={meters.dry} label="Вход" />
          <LiveMeter peak={meters.wet} label="После цепи" />
          <div className="rm-control-grid">
            <label>
              Канал входа
              <select
                disabled={!info || info.channels === 1}
                value={route.channel}
                onChange={(e) => {
                  const channel = e.currentTarget.value as InputSide;
                  hear(false);
                  routeTo({ ...route, channel });
                  hardware.current?.channel(channel);
                }}
              >
                <option value="mix">Моно</option>
                <option value="left">1 · Левый</option>
                <option value="right">2 · Правый</option>
              </select>
            </label>
            <label>
              Вход · {trim} дБ
              <input
                type="range"
                min="-18"
                max="12"
                value={trim}
                onChange={(e) => adjust(+e.currentTarget.value)}
              />
            </label>
          </div>
          <p className="rm-note">
            {meters.dry >= 0.99
              ? 'Уменьшите усиление на интерфейсе. Перегруз на входе уже нельзя исправить ползунком.'
              : meters.wet >= 0.99
                ? 'Цепь перегружена. Убавьте Master или уровень последней педали.'
                : 'Перед прослушиванием наденьте проводные наушники, убавьте громкость и отключите прямой мониторинг интерфейса. С колонками возможен свист.'}
          </p>
          <div className="rm-control-grid">
            <button
              type="button"
              disabled={!info}
              className="rm-monitor"
              aria-pressed={listening}
              onClick={() => hear((v) => !v)}
            >
              {listening ? 'Заглушить выход' : 'Слушать в наушниках'}
            </button>
            <label>
              Выход · {volume} дБ
              <input
                type="range"
                min="-48"
                max="-9"
                value={volume}
                disabled={!info}
                onChange={(e) => level(+e.currentTarget.value)}
              />
            </label>
          </div>
        </div>
      </div>
      <div className="rm-timing">
        <h4>Оценка задержки</h4>
        <div>
          <span>
            Вход <b>{lag(info?.capture)}</b>
          </span>
          <span>
            Обработка браузера <b>{lag(info?.base)}</b>
          </span>
          <span>
            Выход <b>{lag(info?.output)}</b>
          </span>
        </div>
        <p className="rm-note">
          Значения сообщает браузер для отдельных участков. Общее время от щипка до наушников может быть больше.
          Для быстрой игры выбирайте малую задержку. Если слышны щелчки, проверьте второй режим буфера.
          Bluetooth добавляет задержку.
        </p>
      </div>
    </details>
  );
}
