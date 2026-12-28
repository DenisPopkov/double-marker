import { useEffect, useState } from 'react';
import {
  bankKey,
  bankSize,
  presetName,
  readBank,
  writePreset,
  readPreset,
  jsonLimit,
} from '../music/rig-presets';
import type { Preset, Rig } from '../music/rig';

export function useBank() {
  const [items, set] = useState<Preset[]>([]);
  const [issue, warn] = useState(''),
    [notice, say] = useState('');
  function load() {
    try {
      const bank = readBank(localStorage.getItem(bankKey));
      if (!bank) throw Error();
      set(bank);
    } catch {
      warn('Личные пресеты недоступны в браузере. Можно сохранять настройки в JSON.');
    }
  }
  useEffect(() => {
    load();
    const read = (event: StorageEvent) => {
      if (event.key === bankKey || !event.key) load();
    };
    window.addEventListener('storage', read);
    return () => window.removeEventListener('storage', read);
  }, []);
  function write(next: Preset[]) {
    try {
      const saved = readBank(localStorage.getItem(bankKey));
      if (!saved) throw Error();
      if (JSON.stringify(saved) !== JSON.stringify(items)) {
        set(saved);
        warn('Банк менялся в другой вкладке. Сверьте названия и повторите.');
        return false;
      }
      localStorage.setItem(bankKey, JSON.stringify(next));
      set(next);
      return true;
    } catch {
      warn('Браузер не сохранил изменения. Используйте экспорт JSON.');
      return false;
    }
  }
  function clear() {
    warn('');
    say('');
  }
  function save(name: string, rig: Rig) {
    clear();
    name = name.trim();
    if (!presetName(name)) {
      warn('Введите имя до 48 знаков. Используйте буквы, цифры, пробелы и знаки «+», «-», «№».');
      return false;
    }
    if (items.some((v) => v.name === name)) {
      warn('Это имя уже есть. Выберите другое, чтобы сохранить обе версии.');
      return false;
    }
    if (items.length >= bankSize) {
      warn('В банке уже 32 пресета. Сохраните новую настройку в файл.');
      return false;
    }
    const saved = write([...items, { name, rig }]);
    if (saved) say('В этом браузере сохранён пресет «' + name + '».');
    return saved;
  }
  function remove(item: Preset) {
    clear();
    if (write(items.filter((p) => p !== item))) say('Из банка удалён пресет «' + item.name + '».');
  }
  function download(name: string, rig: Rig) {
    clear();
    try {
      const body = writePreset({ name: name.trim() || 'Мой звук', rig });
      const a = document.createElement('a');
      const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
      a.href = url;
      a.download = 'double-marker-rig.json';
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 3000);
      say('Сохранены только настройки. Аудиофайлы в JSON не входят.');
    } catch {
      warn('Проверьте имя пресета. Используйте короткое название из букв и цифр.');
    }
  }
  async function importFrom(file: File) {
    clear();
    try {
      if (!file.size || file.size > jsonLimit) throw Error();
      const preset = readPreset(await file.text());
      if (!preset) throw Error();
      say('Файл «' + preset.name + '» загружен в канал. Чтобы оставить его в банке, нажмите «Сохранить».');
      return preset;
    } catch {
      warn('Файл не подходит. Выберите отдельный JSON лаборатории до 12 КБ. Настройки не изменились.');
    }
  }
  return { items, issue, notice, save, remove, download, importFrom, clear };
}
