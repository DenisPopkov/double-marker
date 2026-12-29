import { isVolumeKey, prefix, validTextbook, type Textbook } from './model';

export function shelf() {
  const books: Textbook[] = [];
  let lost = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !isVolumeKey(key)) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? 'null');
        if (validTextbook(value, key)) books.push(value);
        else lost++;
      } catch {
        lost++;
      }
    }
  } catch {
    return { books, lost, blocked: true };
  }
  return {
    books: books.sort((a, b) => b.updated - a.updated || a.id.localeCompare(b.id)),
    lost,
    blocked: false,
  };
}
export const keyOf = (v: Textbook) => prefix + v.id;
export const stale = 'Учебник изменился в другой вкладке. Для продолжения откройте его заново.';
export const noSpace = 'Не удалось записать учебник в браузере. Сохраните копию в JSON.';
export function persist(v: Textbook | undefined, before?: Textbook) {
  if (!before && !v) throw Error('Выберите учебник.');
  if (v && !validTextbook(v)) throw Error('Проверьте поля. Уберите длинные ссылки и данные доступа.');
  const key = keyOf(before ?? v!);
  if (before && v && before.id !== v.id) throw Error('Проверьте выбранную книгу.');
  try {
    const stored = localStorage.getItem(key);
    if (before ? !stored || JSON.stringify(JSON.parse(stored)) !== JSON.stringify(before) : stored !== null)
      throw Error(stale);
    if (!v) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(v));
    window.dispatchEvent(new CustomEvent('dm:learn', { detail: { key } }));
  } catch (e) {
    throw Error(e instanceof Error && e.message === stale ? stale : noSpace);
  }
}
