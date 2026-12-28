import {siteUrl} from '../lib/host';
import { readLocal, storeLocal } from '../school/local';
import { readProgress, recent, workbookPositions, workbookFor } from '../lib/progress';
import { began, bookmark } from './continuation';

export const shelfKey = 'dm.shelf.v1';
const valid =
  /^(?:p(?:0[1-9]|[1-9]\d|100)|level-[0-3]|sound|guitars|hands|rhythm|notes|harmony|cables|amps|pedals|processors)$/;
export function savedTitles(): string[] {
  const data = readLocal<unknown>(shelfKey, []);
  return [
    ...new Set(
      Array.isArray(data) ? data.filter((id): id is string => typeof id === 'string' && valid.test(id)) : [],
    ),
  ];
}

// A workbook can share lessons with a second, level-based edition. Keep the
// chosen order and never turn an unverified local value into a URL.
export function nextInWorkbook(id: string, lessons: string[], done: Set<string>, last: string | null) {
  const at = lessons.indexOf(last?.split(':')[0] || '');
  const count = lessons.filter((l) => done.has(l)).length;
  if (!lessons.length || (!count && at < 0) || !valid.test(id)) return;
  const head = Math.max(0, at);
  const target = [...lessons.slice(head), ...lessons.slice(0, head)].find((l) => !done.has(l)) || lessons[head];
  if (!/^[a-z]+-\d{2}$/.test(target)) return;
  const flow = id.startsWith('level-') ? id : 'pack-' + id;
  return { count, href: '/lessons/' + target + '/?via=' + flow, complete: count === lessons.length };
}

export function initShelf() {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-save-title]'));
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[data-continue]'));
  const library = document.querySelector<HTMLElement>('[data-my-shelf]');
  if (!buttons.length && !links.length && !library) return;
  const rows = Array.from(library?.querySelectorAll<HTMLElement>('[data-local-id]') ?? []);
  const tabs = Array.from(library?.querySelectorAll<HTMLButtonElement>('[data-shelf-view]') ?? []);
  const initial = new Map(
    links.map((link) => [
      link,
      { href: link.getAttribute('href')!, label: link.querySelector('[data-action]')?.textContent },
    ]),
  );
  let view = location.hash === '#reading' ? 'reading' : location.hash === '#saved' ? 'saved' : '';
  let timer: number | undefined;
  const notify = (text: string) => {
    let node = document.getElementById('dm-shelf-note');
    if (!node) {
      node = document.createElement('div');
      node.id = 'dm-shelf-note';
      node.setAttribute('role', 'status');
      node.className = 'dm-shelf-note';
      document.body.append(node);
    }
    node.textContent = text;
    node.hidden = false;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (node) node.hidden = true;
    }, 3000);
  };
  const refresh = () => {
    const saved = savedTitles(),
      done = readProgress(),
      last = recent();
    const positions = workbookPositions();
    const oldMarks = !Object.keys(positions).length;
    const [lastLesson, flow] = (last ?? '').split(':');
    const lastWorkbook = workbookFor(lastLesson, flow);
    if (lastWorkbook && !positions[lastWorkbook]) positions[lastWorkbook] = lastLesson;
    const reading = new Set<string>();
    for (const button of buttons) {
      const id = button.dataset.saveTitle!;
      if (!valid.test(id)) continue;
      const selected = saved.includes(id);
      const label = button.querySelector<HTMLElement>('[data-save-label]');
      if (!button.dataset.originalTitle) button.dataset.originalTitle = button.title;
      button.title = button.dataset.originalTitle.replace(
        /^На полку/,
        selected ? 'Убрать с полки' : 'На полку',
      );
      button.setAttribute('aria-pressed', String(selected));
      if (label)
        label.textContent = selected
          ? button.closest('[data-local-id]')
            ? 'Убрать с полки'
            : 'На полке'
          : 'На полку';
      button.hidden = false;
    }
    for (const link of links) {
      const id = link.dataset.continue!;
      const ids = link.dataset.lessonIds?.split(',').filter(Boolean) || [];
      const row = link.closest<HTMLElement>('[data-local-id]');
      const count = Number(row?.dataset.chapters || 100);
      const position = !ids.length && began(id, count) ? bookmark(id, count) : null;
      const opened = ids.includes(positions[id]);
      const lesson = nextInWorkbook(id, ids, done, opened ? positions[id] : null);
      const started = Boolean(position || lesson);
      const finished = position?.finished || lesson?.complete;
      if (started && (position || opened || (oldMarks && !id.startsWith('level-')))) reading.add(id);
      const base = initial.get(link)!;
      const target = siteUrl(lesson?.href || base.href);
      if (link.getAttribute('href') !== target) link.setAttribute('href', target);
      const label = link.querySelector<HTMLElement>('[data-action]');
      if (label) label.textContent = finished ? 'Повторить' : started ? 'Продолжить' : base.label || 'Читать';
      const detail = row?.querySelector<HTMLElement>('[data-location]');
      if (detail) {
        detail.hidden = !started;
        detail.textContent = finished
          ? 'Пройдено'
          : lesson
            ? 'Пройдено уроков ' + lesson.count + ' из ' + ids.length
            : position
              ? 'Глава ' + position.chapter + ' из ' + count
              : '';
      }
    }
    if (!library) return;
    const present = rows.map((r) => r.dataset.localId!);
    const current = saved.filter((id) => present.includes(id));
    if (!view) view = current.length || !reading.size ? 'saved' : 'reading';
    const active = view === 'saved' ? current : [...reading];
    if (view === 'reading' && lastWorkbook && reading.has(lastWorkbook)) {
      active.splice(active.indexOf(lastWorkbook), 1);
      active.unshift(lastWorkbook);
    }
    for (const tab of tabs) {
      const on = tab.dataset.shelfView === 'saved';
      tab.setAttribute('aria-pressed', String(view === tab.dataset.shelfView));
      tab.querySelector('span')!.textContent = String(on ? current.length : reading.size);
    }
    const list = library.querySelector<HTMLElement>('[data-personal-list]')!;
    for (const row of rows) row.hidden = !active.includes(row.dataset.localId!);
    // Keep document order in sync with keyboard order.
    const ordered = active.map((id) => rows.find((r) => r.dataset.localId === id)!);
    const now = Array.from(list.children).filter((r) => !r.hasAttribute('hidden'));
    if (ordered.some((r, i) => r !== now[i])) for (const row of ordered) list.append(row);
    list.hidden = !active.length;
    library.querySelector<HTMLElement>('[data-empty-saved]')!.hidden = !!active.length || view !== 'saved';
    library.querySelector<HTMLElement>('[data-empty-reading]')!.hidden = !!active.length || view !== 'reading';
    library.querySelector<HTMLElement>('[data-local-tabs]')!.hidden = false;
    library.querySelector<HTMLElement>('[data-shelf-start]')!.hidden = !!active.length;
  };
  for (const button of buttons)
    button.addEventListener('click', () => {
      const id = button.dataset.saveTitle!;
      if (!valid.test(id)) return;
      const before = savedTitles(),
        remove = before.includes(id);
      const row = button.closest<HTMLElement>('[data-local-id]');
      const suggested = button.closest<HTMLElement>('[data-shelf-start]');
      const visible = rows
        .filter((r) => !r.hidden)
        .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      if (!storeLocal(shelfKey, remove ? before.filter((k) => k !== id) : [id, ...before])) {
        notify('Браузер не сохранил закладку. Проверьте доступ к данным сайта.');
        return;
      }
      if (suggested && !remove) {
        view = 'saved';
        history.replaceState(history.state, '', '#saved');
      }
      window.dispatchEvent(new Event('dm-shelf-change'));
      if (suggested?.hidden) {
        rows
          .find((r) => r.dataset.localId === id)
          ?.querySelector<HTMLElement>('[data-save-title]')
          ?.focus();
      }
      if (row && row.hidden) {
        const at = visible.indexOf(row);
        (
          (visible[at + 1] || visible[at - 1])?.querySelector<HTMLElement>('[data-save-title]') || tabs[0]
        )?.focus({ preventScroll: true });
      }
      notify(remove ? 'Убрано с полки. Прогресс сохранён.' : 'Добавлено в «Мою полку»');
    });
  for (const tab of tabs)
    tab.addEventListener('click', () => {
      view = tab.dataset.shelfView!;
      history.replaceState(history.state, '', '#' + view);
      refresh();
    });
  window.addEventListener('hashchange', () => {
    view = location.hash === '#reading' ? 'reading' : 'saved';
    refresh();
  });
  window.addEventListener('storage', refresh);
  window.addEventListener('dm-shelf-change', refresh);
  window.addEventListener('pageshow', refresh);
  refresh();
}
