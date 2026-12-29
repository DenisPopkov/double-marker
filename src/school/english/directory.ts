import { completedStages, programKey, stageRef } from '../program-model';

export function planFilter() {
  const root = document.querySelector<HTMLElement>('[data-plans]')!;
  const form = root.querySelector<HTMLFormElement>('.ep-filter')!;
  const q = form.elements.namedItem('q') as HTMLInputElement;
  const level = form.elements.namedItem('level') as HTMLSelectElement;
  const topic = form.elements.namedItem('topic') as HTMLSelectElement;
  const count = root.querySelector<HTMLElement>('.ep-count [role=status]')!;
  const empty = root.querySelector<HTMLElement>('.ep-none')!;
  const clean = (s: string) =>
    s
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[-–\s]/g, ' ')
      .replace(/[^\p{L}\d ]/gu, '')
      .trim();
  const cards = [...root.querySelectorAll<HTMLElement>('[data-entry]')].map((el) => ({
    el,
    words: clean(el.textContent + ' ' + el.dataset.units + ' ' + el.dataset.topic),
    label: el.querySelector<HTMLElement>('[data-count]')!,
  }));
  function progress() {
    const done = completedStages();
    for (const { el, label } of cards) {
      const total = Number(label.dataset.count);
      let n = 0;
      for (let j = 0; j < total; j++) if (done.has(stageRef(el.dataset.entry!, j))) n++;
      label.textContent = n === total ? 'Complete ✓' : n ? n + ' of ' + total + ' complete' : total + ' steps';
      el.classList.toggle('ep-started', n > 0);
    }
  }
  function apply(save = true) {
    const terms = clean(q.value).split(' ').filter(Boolean);
    let n = 0;
    for (const { el, words } of cards) {
      el.hidden =
        !terms.every((word) => words.includes(word)) ||
        !!(level.value && level.value !== el.dataset.level && el.dataset.level !== 'All levels') ||
        !!(topic.value && topic.value !== el.dataset.topic);
      if (!el.hidden) n++;
    }
    count.textContent = n === 1 ? '1 program' : n + ' programs';
    empty.hidden = !!n;
    if (save) {
      const url = new URL(location.href);
      for (const input of [q, level, topic]) {
        if (input.value.trim()) url.searchParams.set(input.name, input.value.trim());
        else url.searchParams.delete(input.name);
      }
      history.replaceState(history.state, '', url);
    }
  }
  function restore() {
    const search = new URLSearchParams(location.search);
    for (const input of [q, level, topic]) {
      input.value = (search.get(input.name) || '').slice(0, 96);
      if (input instanceof HTMLSelectElement && input.selectedIndex < 0) input.selectedIndex = 0;
    }
    apply(false);
    progress();
  }
  form.addEventListener('input', () => apply());
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    apply();
  });
  form.addEventListener('reset', (e) => {
    e.preventDefault();
    q.value = level.value = topic.value = '';
    apply();
    q.focus();
  });
  window.addEventListener('pageshow', restore);
  window.addEventListener('popstate', restore);
  window.addEventListener('storage', (e) => {
    if (e.key === programKey || !e.key) progress();
  });
  restore();
  form.hidden = false;
}
