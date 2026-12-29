import { AddToBook } from './textbook/AddToBook';
import { useEffect, useState } from 'react';
import { favorites, savedKey } from './profile';
import { storeLocal } from './local';
export function SavePractice({ item }: { item: string }) {
  const [saved, set] = useState(false),
    [fail, error] = useState(false);
  useEffect(() => {
    const load = () => set(favorites().includes(item));
    load();
    window.addEventListener('dm:learn', load);
    return () => window.removeEventListener('dm:learn', load);
  }, [item]);
  return (
    <>
      <button
        style={{
          maxWidth: '100%',
          padding: '9px 10px',
          font: '550 14px/1.45 var(--body)',
          border: '1px solid currentColor',
          borderRadius: '4px',
          marginBlock: '12px',
        }}
        type="button"
        aria-pressed={saved}
        onClick={() => {
          const entries = favorites().filter((k) => k !== item);
          if (!saved) entries.push(item);
          if (entries.length > 500 || !storeLocal(savedKey, entries)) error(true);
          else error(false);
        }}
      >
        {fail ? 'Не удалось сохранить' : saved ? '★ В избранном' : '☆ На репетицию'}
      </button>
      <AddToBook item={item} />
    </>
  );
}
