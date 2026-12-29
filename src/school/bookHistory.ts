export const simplify = (v: string) =>
  v
    .toLocaleLowerCase('ru')
    .replaceAll('ё', 'е')
    .replaceAll('♭', 'b')
    .replaceAll('♯', '#')
    .replace(/(^|\s)р(?=\d)/g, '$1p')
    .replace(/\s+/g, ' ')
    .trim();

export function setupHistory() {
  const root = document.querySelector<HTMLElement>('[data-journal]');
  if (!root) return;
  const form = root.querySelector<HTMLFormElement>('[data-find]')!;
  const q = form.elements.namedItem('q') as HTMLInputElement,
    date = form.elements.namedItem('date') as HTMLSelectElement,
    type = form.elements.namedItem('type') as HTMLSelectElement;
  const counter = root.querySelector<HTMLElement>('[data-counter]')!;
  const empty = root.querySelector<HTMLElement>('.hj-empty')!,
    all = root.querySelector<HTMLButtonElement>('[data-unfold]')!;
  const list = Array.from(root.querySelectorAll<HTMLDetailsElement>('.hj-entry')).map((el) => ({
    el,
    name: simplify(el.querySelector('summary')!.textContent! + ' ' + el.id),
    choices: el.dataset.options!.split(' '),
    detail: simplify(el.querySelector('.hj-body')!.textContent!),
    notes: [...el.querySelectorAll<HTMLElement>('[data-first]')],
    context: el.querySelector<HTMLElement>('[data-context]')!,
  }));
  form.hidden = false;
  all.hidden = false;
  function update() {
    const shown = list.filter((r) => !r.el.hidden);
    const open = shown.length > 0 && shown.every((r) => r.el.open);
    all.textContent = open ? 'Свернуть все ↑' : 'Раскрыть все ↓';
    all.setAttribute('aria-expanded', String(open));
    all.disabled = !shown.length;
  }
  function apply(filtering = true) {
    const terms = simplify(q.value).split(' ').filter(Boolean);
    let found = 0;
    for (const r of list) {
      const visible =
        (!date.value || r.el.dataset.date === date.value) &&
        (!type.value || r.choices.includes(type.value)) &&
        terms.every((t) => r.name.includes(t) || r.detail.includes(t));
      r.el.hidden = !visible;
      r.context.hidden = true;
      if (visible) found++;
      for (const li of r.notes) {
        const line = simplify(li.textContent ?? '');
        li.classList.toggle('hj-match', visible && terms.some((t) => !r.name.includes(t) && line.includes(t)));
      }
    }
    counter.textContent = 'Найдено книг · ' + found + ' из ' + list.length;
    empty.hidden = found !== 0;
    if (filtering) {
      const few = found === 1 || (terms.length > 0 && found <= 5);
      for (const r of list) r.el.open = !r.el.hidden && (few || (r === list[0] && found === list.length));
      const url = new URL(location.href);
      url.search = '';
      url.hash = '';
      if (q.value.trim()) url.searchParams.set('q', q.value.trim().slice(0, 90));
      if (type.value) url.searchParams.set('type', type.value);
      if (date.value) url.searchParams.set('date', date.value);
      window.history.replaceState(window.history.state, '', url);
    }
    update();
  }
  function fromLink() {
    const params = new URLSearchParams(location.search);
    const chosen = list.find((r) => '#' + r.el.id === location.hash);
    q.value = chosen ? '' : (params.get('q') || '').slice(0, 90);
    date.value = chosen ? '' : params.get('date') || '';
    type.value = chosen ? '' : params.get('type') || '';
    if (date.selectedIndex < 0) date.selectedIndex = 0;
    if (type.selectedIndex < 0) type.selectedIndex = 0;
    apply(false);
    const shown = list.filter((r) => !r.el.hidden);
    for (const r of list) r.el.open = chosen ? r === chosen : shown.length <= 5 ? !r.el.hidden : shown[0] === r;
    if (chosen) {
      const n = Number(params.get('chapter'));
      if (Number.isInteger(n) && n >= 1 && n <= Number(chosen.el.dataset.limit)) {
        const areas = chosen.notes.filter(
          (el) => Number(el.dataset.first) <= n && n <= Number(el.dataset.last),
        );
        for (const li of areas) li.classList.add('hj-match');
        chosen.context.hidden = false;
        chosen.context.textContent =
          'Глава ' +
          n +
          (areas.length
            ? ' · Выделены заметки о её разделе.'
            : ' · Отдельной заметки о главе нет. Весь список правок есть в отчёте.');
      }
      const scroll = () => {
        if (location.hash === '#' + chosen.el.id)
          chosen.el.scrollIntoView({ block: 'start', behavior: 'instant' });
      };
      requestAnimationFrame(scroll);
      if (document.fonts.status === 'loading') void document.fonts.ready.then(scroll);
    }
    update();
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    apply();
  });
  form.addEventListener('input', () => apply());
  form.addEventListener('reset', (e) => {
    e.preventDefault();
    q.value = '';
    date.value = '';
    type.value = '';
    apply();
    q.focus();
  });
  all.addEventListener('click', () => {
    const open = all.getAttribute('aria-expanded') !== 'true';
    for (const r of list) if (!r.el.hidden) r.el.open = open;
    update();
  });
  for (const { el } of list) el.addEventListener('toggle', update);
  window.addEventListener('hashchange', fromLink);
  fromLink();
}
