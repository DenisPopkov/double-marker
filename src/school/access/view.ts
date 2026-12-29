import { readLocal, storeLocal } from '../local';

export const viewKey = 'dm.access.v1';
export const standardView = { palette: 'default', size: 'normal', words: false, still: false } as const;
export type View = {
  palette: 'default' | 'paper' | 'night';
  size: 'normal' | 'large' | 'extra';
  words: boolean;
  still: boolean;
};

export function safeView(data: unknown): View {
  const v = (data && typeof data === 'object' ? data : {}) as Partial<View>;
  return {
    palette: v.palette === 'paper' || v.palette === 'night' ? v.palette : 'default',
    size: v.size === 'large' || v.size === 'extra' ? v.size : 'normal',
    words: v.words === true,
    still: v.still === true,
  };
}
let transient: View | undefined;
export const readView = (): View => transient ?? safeView(readLocal(viewKey, null));
function apply(v: View) {
  const root = document.documentElement;
  const previous = root.dataset.dmDescribe;
  root.dataset.dmPalette = v.palette;
  root.dataset.dmText = v.size;
  root.dataset.dmStill = String(v.still);
  root.dataset.dmDescribe = String(v.words);
  if (root.querySelector('meta[name="theme-color"]'))
    root.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content =
      v.palette === 'paper' ? '#ffffff' : v.palette === 'night' ? '#000000' : '#121212';
  if (previous !== root.dataset.dmDescribe) {
    for (const box of document.querySelectorAll<HTMLInputElement>('[data-dm-score-words]'))
      box.checked = v.words;
    for (const details of document.querySelectorAll<HTMLDetailsElement>('details[data-dm-description]'))
      details.open = v.words;
  }
  for (const node of document.querySelectorAll<HTMLButtonElement>('[data-dm-view]'))
    node.dataset.assisted = String(v.palette !== 'default' || v.size !== 'normal' || v.words || v.still);
  window.dispatchEvent(new Event('dm:view'));
}
export function setView(next: View) {
  const v = safeView(next);
  const ok = storeLocal(viewKey, v);
  transient = ok ? undefined : v;
  apply(v);
  return ok;
}
export function observeView() {
  const reload = () => {
    transient = undefined;
    apply(readView());
  };
  const restore = () => apply(readView());
  window.addEventListener('pageshow', restore);
  window.addEventListener('dm:sync', reload);
  window.addEventListener('storage', (e) => {
    if (!e.key || e.key === viewKey) reload();
  });
  restore();
}
