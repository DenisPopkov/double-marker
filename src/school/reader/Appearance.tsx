import { createContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { readLocal, storeLocal } from '../local';
import { initial, preferences, preferencesKey, themes, colors, inks, type Ink, type Preferences } from './ink';
import './appearance.css';

export const Pen = createContext<{ ink: Ink; setInk: (color: Ink) => void }>({
  ink: initial.ink,
  setInk: () => {},
});
export function Appearance({ children, book }: { children: ReactNode; book: string }) {
  const [options, set] = useState(initial),
    [fault, warn] = useState(false);
  const [full, show] = useState(false),
    [expanded, expand] = useState(false);
  const [focusOnly, explain] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const { theme, size, leading, ink } = options;
  function patch(next: Partial<Preferences>) {
    const result = preferences({ ...options, ...next });
    set(result);
    warn(!storeLocal(preferencesKey, result));
  }
  useEffect(() => {
    const read = () => set(preferences(readLocal(preferencesKey, initial)));
    const sync = (e: StorageEvent) => {
      if (!e.key || e.key === preferencesKey) read();
    };
    read();
    const root = document.documentElement;
    const screen = () => {
      const on = root.classList.contains('dm-focus');
      show(on);
      explain(on && !document.fullscreenElement);
    };
    screen();
    const observer = new MutationObserver(screen);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    const keys = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('dialog[open]') || document.fullscreenElement) return;
      if (root.classList.contains('dm-focus')) document.getElementById('stand-fs')?.click();
    };
    document.addEventListener('fullscreenchange', screen);
    document.addEventListener('keydown', keys);
    window.addEventListener('storage', sync);
    window.addEventListener('dm:sync', read);
    return () => {
      observer.disconnect();
      document.removeEventListener('keydown', keys);
      document.removeEventListener('fullscreenchange', screen);
      window.removeEventListener('storage', sync);
      window.removeEventListener('dm:sync', read);
    };
  }, []);
  useEffect(() => {
    const page = wrapper.current?.closest<HTMLElement>('article.reading');
    if (!page) return;
    page.dataset.pageTheme = theme;
    page.style.setProperty('--rd-size', String(size / 100));
    page.style.setProperty('--rd-leading', String(leading / 100));
    return () => {
      delete page.dataset.pageTheme;
      page.style.removeProperty('--rd-size');
      page.style.removeProperty('--rd-leading');
    };
  }, [theme, size, leading]);
  function toggle() {
    const fs = document.getElementById('stand-fs');
    if (fs?.onclick) fs.click();
    else {
      const root = document.documentElement;
      if (!root.classList.toggle('dm-focus')) {
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      } else void root.requestFullscreen?.().catch(() => {});
    }
    if (!full) requestAnimationFrame(() => wrapper.current?.scrollIntoView({ block: 'start' }));
  }
  return (
    <Pen.Provider value={{ ink, setInk: (ink) => patch({ ink }) }}>
      <div className="rd-controls" ref={wrapper}>
        <nav className="rd-bar" aria-label="Оформление и заметки">
          <button
            ref={trigger}
            type="button"
            aria-expanded={expanded}
            aria-controls="rd-options"
            onClick={() => expand(!expanded)}
          >
            <strong aria-hidden="true">Аа</strong> Вид текста
          </button>
          <button type="button" aria-pressed={full} onClick={toggle}>
            <svg
              width="18"
              height="18"
              aria-hidden="true"
              viewBox="0 0 20 20"
              stroke="currentColor"
              strokeWidth="2"
              fill="none"
            >
              <path
                d={
                  full ? 'M2 7H7V2M13 2V7H18M2 13H7V18M13 18V13H18' : 'M2 7V2H7M13 2H18V7M2 13V18H7M13 18H18V13'
                }
              />
            </svg>
            {full ? 'Выйти из режима чтения' : 'На весь экран'}
          </button>
          <a href="/school/notes/">Все заметки ↗</a>
          <a href={'/school/notes/?book=' + book}>В этой книге ↗</a>
        </nav>
        {full && focusOnly && (
          <p className="rd-small">Панели сайта скрыты. Браузер управляет своим полным экраном.</p>
        )}
        <div hidden={!expanded} id="rd-options">
          <div className="rd-grid">
            <div>
              <span className="rd-name">Тема</span>
              <div role="group" aria-label="Тема страницы" className="rd-pills">
                {(Object.keys(themes) as (keyof typeof themes)[]).map((t) => (
                  <button
                    type="button"
                    key={t}
                    aria-pressed={theme === t}
                    data-theme-choice={t}
                    onClick={() => patch({ theme: t })}
                  >
                    {themes[t]}
                  </button>
                ))}
              </div>
            </div>
            <label>
              Размер шрифта · {size} %
              <input
                type="range"
                min={85}
                max={170}
                step={5}
                aria-label="Размер шрифта"
                aria-valuetext={size + ' %'}
                value={size}
                onChange={(e) => patch({ size: +e.target.value })}
              />
            </label>
            <label>
              Интервал строк · {(leading / 100).toLocaleString('ru-RU')}
              <input
                type="range"
                min={125}
                max={225}
                step={1}
                aria-label="Интервал строк"
                aria-valuetext={(leading / 100).toLocaleString('ru-RU')}
                value={leading}
                onChange={(e) => patch({ leading: +e.target.value })}
              />
            </label>
          </div>
          <div className="rd-foot">
            <div role="group" aria-label="Цвет маркера" className="rd-pills">
              {colors.map((k) => (
                <button
                  key={k}
                  type="button"
                  data-ink={k}
                  aria-pressed={k === ink}
                  onClick={() => patch({ ink: k })}
                >
                  {inks[k]}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => patch(initial)}>
              По умолчанию
            </button>
            <button
              type="button"
              onClick={() => {
                expand(false);
                trigger.current?.focus();
              }}
            >
              Готово
            </button>
          </div>
          <p className="rd-preview">
            Выделите фразу в главе или на практическом листе. <mark data-ink={ink}>Цвет можно изменить</mark>{' '}
            прямо у выделения.
          </p>
        </div>
        {fault && <p role="alert">Браузер не сохранил настройки. Они действуют до закрытия страницы.</p>}
      </div>
      {children}
    </Pen.Provider>
  );
}
