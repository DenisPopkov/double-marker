import { useEffect, useReducer, useRef, useState } from 'react';
import { reportTool } from '../tool-report';
import { reducer, startEditor } from './editor';
import { exportProgression, fileLimit, harmonyKey, keyTitle, readDraft, writeDraft } from './model';

export function useProject() {
  const [editor, dispatch] = useReducer(reducer, undefined, () => startEditor());
  const last = useRef<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [changed, conflict] = useState(false);
  const [notice, say] = useState('');
  const [issue, warn] = useState('');
  const clear = () => {
    say('');
    warn('');
  };
  const remember = (text: string | null) => {
    last.current = text;
    setSaved(text);
    conflict(false);
  };
  useEffect(() => {
    try {
      const raw = localStorage.getItem(harmonyKey);
      if (raw) {
        const loaded = readDraft(raw);
        dispatch({ type: 'open', draft: loaded });
        remember(raw);
        say('Открыта последняя работа из этого браузера.');
      }
    } catch {
      warn('Сохранённая работа недоступна. Можно импортировать и выгружать файлы JSON.');
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === harmonyKey || !event.key) {
        try {
          conflict(localStorage.getItem(harmonyKey) !== last.current);
        } catch {
          warn('Браузер не дал доступ к локальной копии.');
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  function save() {
    clear();
    const draft = editor.draft;
    let text: string;
    try {
      text = writeDraft(draft);
    } catch {
      warn('Укажите короткое название без угловых скобок и управляющих знаков.');
      return;
    }
    try {
      if (localStorage.getItem(harmonyKey) !== last.current) {
        conflict(true);
        return;
      }
      localStorage.setItem(harmonyKey, text);
      remember(text);
    } catch {
      warn('Браузер не смог сохранить проект. Скачайте JSON на устройство.');
      return;
    }
    const score = exportProgression(draft);
    const reported = reportTool({
      tool: 'harmony',
      exercise: 'Аккорды · ' + keyTitle(draft.tonic, draft.mode),
      detail: [
        draft.meter,
        'Тактов ' + draft.bars.length,
        'Каподастр ' + draft.capo,
        score.bars.map((b) => b.name).join('  '),
      ].join(' · '),
      bpm: draft.bpm,
    });
    window.dispatchEvent(new Event('dm:harmony'));
    say(
      reported
        ? 'Работа сохранена в браузере. Запись добавлена в дневник.'
        : 'Работа сохранена. Записать результат в дневник не удалось.',
    );
  }
  function openLocal() {
    clear();
    try {
      const raw = localStorage.getItem(harmonyKey);
      if (raw === null) {
        remember(null);
        say('Сохранённой работы сейчас нет. Текущий материал остался в редакторе.');
        return;
      }
      const draft = readDraft(raw);
      remember(raw);
      dispatch({ type: 'update', draft, index: 0 });
      say('Открыта сохранённая работа. Предыдущую можно вернуть отменой.');
    } catch {
      warn('Не удалось прочесть локальную копию. Текущая работа не изменилась.');
    }
  }
  function download() {
    clear();
    try {
      const text = writeDraft(editor.draft);
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'double-marker-harmony.json';
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 3000);
      say('Файл JSON содержит настройки и такты. Для продолжения откройте его в этой мастерской.');
    } catch {
      warn('Проверьте название и разрешение браузера на загрузку файлов.');
    }
  }
  const loading = useRef(0);
  async function upload(file: File, stop: () => void) {
    clear();
    const request = ++loading.current;
    try {
      if (file.size > fileLimit || !file.size) throw Error();
      const draft = readDraft(await file.text());
      if (request !== loading.current) return;
      stop();
      dispatch({ type: 'update', draft, index: 0 });
      say('Файл загружен в редактор. Локальная копия не изменилась. Для возврата нажмите «Отменить».');
    } catch {
      if (request === loading.current)
        warn(
          'Не удалось открыть файл. Нужен JSON мастерской до 16 КБ. Проверьте название, число тактов и настройки.',
        );
    }
  }
  let dirty = true;
  try {
    dirty = writeDraft(editor.draft) !== saved;
  } catch {
    /* A temporarily blank title is editable, but cannot be saved. */
  }
  return {
    editor,
    dispatch,
    save,
    openLocal,
    download,
    upload,
    notice,
    issue,
    clear,
    changed,
    dirty,
    saved: !!saved,
  };
}
