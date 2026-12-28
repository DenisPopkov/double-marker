import './player';
const field = document.querySelector<HTMLInputElement>('#term');
if (field) {
  const level = document.querySelector<HTMLSelectElement>('#level')!;
  const area = document.querySelector<HTMLSelectElement>('#area')!;
  const total = document.querySelector<HTMLOutputElement>('#matches')!;
  const chapters = [...document.querySelectorAll<HTMLElement>('[data-area]')];
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .replaceAll('ё', 'е')
      .replace(/р(?=\d{2})/g, 'p');
  const list = chapters.map((section) => ({
    section,
    rows: [...section.querySelectorAll<HTMLElement>('li')].map((el) => ({
      el,
      index: normalize(
        section.querySelector('h2')!.textContent + ' ' + el.textContent + ' ' + el.dataset.terms,
      ),
    })),
  }));
  function update() {
    const q = normalize(field!.value).trim().split(/\s+/);
    let n = 0;
    for (const { section, rows } of list) {
      const before = n;
      for (const { el, index } of rows) {
        el.hidden = !!(
          (area.value && section.dataset.area !== area.value) ||
          (level.value && level.value !== el.dataset.level) ||
          !q.every((s) => index.includes(s))
        );
        if (!el.hidden) n++;
      }
      section.hidden = n === before;
    }
    total.value = n ? 'Найдено · ' + n : 'Совпадений нет. Измените запрос или сбросьте фильтры.';
  }
  field.addEventListener('input', update);
  for (const el of [level, area]) el.addEventListener('change', update);
  document.querySelector('#reset')!.addEventListener('click', () => {
    field.value = level.value = area.value = '';
    update();
    field.focus();
  });
  update();
  window.addEventListener('pageshow', update);
}
