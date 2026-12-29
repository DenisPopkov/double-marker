// The packet runs straight from a folder, including on browsers that restrict
// storage and fetch() on file URLs. No settings leave this document.
export function mount(activate?: (card?: HTMLElement) => void) {
  const root = document.getElementById('ear-pack')!;
  const node = <T extends HTMLElement = HTMLElement>(selector: string, parent: ParentNode = root) =>
    parent.querySelector<T>(selector)!;
  const select = (id: string) => node<HTMLSelectElement>('#' + id);
  const group = <T extends HTMLElement = HTMLElement>(sel: string, parent: ParentNode = root) =>
    Array.from(parent.querySelectorAll<T>(sel));
  const cards = group('#lessons > article');
  const topic = select('topic'),
    book = select('book'),
    mode = select('mode'),
    go = select('go');
  const search = node<HTMLInputElement>('#search');
  const address = node<HTMLInputElement>('#address');
  address.onclick = address.onfocus = () => address.select();
  const saved = new Set<HTMLElement>();
  const done = new Map<HTMLElement, boolean>();
  const normal = (text: string) => text.toLowerCase().replaceAll('ё', 'е').trim();
  const title = (card: HTMLElement) => node('h2', card).textContent!;
  const names = new Map(
    cards.map((c) => [
      c,
      normal(
        [
          c.dataset.no,
          c.dataset.topic,
          title(c),
          node('.source', c).textContent,
          node('.ask', c).textContent,
        ].join(' '),
      ),
    ]),
  );
  let current: HTMLElement | undefined;
  let visible: HTMLElement[] = [];
  let playing: HTMLAudioElement | undefined;
  const speed = select('speed'),
    loop = node<HTMLInputElement>('#loop');
  function silence() {
    if (!playing) return;
    playing.pause();
    if (playing.currentTime > 0) playing.currentTime = 0;
    playing = undefined;
  }
  function configure(el: HTMLAudioElement) {
    if (el.preload !== 'metadata') el.preload = 'metadata';
    el.defaultPlaybackRate = el.playbackRate = Number(speed.value);
    el.loop = loop.checked;
  }
  function mediaOptions() {
    if (current) group<HTMLAudioElement>('audio', current).forEach(configure);
  }
  loop.onchange = speed.onchange = mediaOptions;
  document.addEventListener(
    'play',
    (e) => {
      const el = e.target;
      if (!(el instanceof HTMLAudioElement) || !root.contains(el)) return;
      if (el.closest('article') !== current) {
        el.pause();
        return;
      }
      if (playing !== el) silence();
      if (activate) window.dispatchEvent(new Event('dm:practice-sound'));
      configure(el);
      playing = el;
    },
    true,
  );
  window.addEventListener('pagehide', silence);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) silence();
  });

  // Some WebKit builds leave a focused, overflowing SVG viewport still on arrow keys.
  for (const staff of group('.staff-scroll')) {
    staff.onkeydown = (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
      const edge = staff.scrollWidth - staff.clientWidth;
      if (edge <= 0) return;
      const step = Math.max(44, Math.round(staff.clientWidth / 4));
      switch (event.key) {
        case 'ArrowLeft':
          staff.scrollLeft -= step;
          break;
        case 'ArrowRight':
          staff.scrollLeft += step;
          break;
        case 'Home':
          staff.scrollLeft = 0;
          break;
        case 'End':
          staff.scrollLeft = edge;
          break;
        default:
          return;
      }
      event.preventDefault();
    };
  }

  function summary() {
    const right = [...done.values()].filter(Boolean).length;
    node('#score').textContent = done.size
      ? 'Сразу верно ' + right + ' из ' + done.size + ' · Повторить ' + (done.size - right)
      : 'Сначала послушайте запись без подсказки.';
    node('#size').textContent = String(saved.size);
    const numbers = cards.filter((c) => saved.has(c)).map((c) => c.dataset.no);
    const output = node('#list');
    const line = saved.size
      ? 'Выбрано ' + saved.size + ' · № ' + numbers.join(', ')
      : current
        ? 'К печати · № ' + current.dataset.no
        : 'Выберите задание для печати';
    if (output.textContent !== line) output.textContent = line;
    node('#selection').hidden = !saved.size;
    address.value = saved.size
      ? 'https://denispopkov.github.io/double-marker/school/ear/cards/?cards=' + numbers.join(',')
      : '';
    node<HTMLButtonElement>('#clear').disabled = !saved.size;
    node<HTMLButtonElement>('#saveAll').disabled = visible.every((c) => saved.has(c));
    for (const btn of group<HTMLButtonElement>('#print,#keys')) btn.disabled = !saved.size && !current;
    cards.forEach((c) => {
      const marked = saved.has(c);
      const btn = node('[data-mark]', c);
      btn.setAttribute('aria-pressed', String(marked));
      const label = marked ? '✓ В подборке' : '+ В подборку';
      if (btn.textContent !== label) btn.textContent = label;
      c.classList.toggle('picked', saved.size ? marked : current === c);
    });
  }
  function show(next?: HTMLElement, focus = false) {
    if (current !== next) silence();
    if (activate) {
      activate(next);
      if (root.classList.contains('ready')) {
        const link = new URL(location.href);
        if (mode.value === 'saved' && saved.size) {
          const numbers = cards.filter((c) => saved.has(c)).map((c) => c.dataset.no);
          link.searchParams.set('cards', numbers.join(','));
        } else link.searchParams.delete('cards');
        link.hash = next?.id || '';
        if (link.href !== location.href) history.replaceState(history.state, '', link);
      }
    }
    current = next;
    cards.forEach((c) => (c.hidden = c !== next));
    node('#empty').hidden = !!next;
    node('.sound-options').hidden = !next;
    node('.note').hidden = !next;
    go.value = next?.id || '';
    go.disabled = !next;
    const alternatives = visible.length > 1;
    for (const b of group<HTMLButtonElement>('#next,#prev,#draw,#more')) b.disabled = !alternatives;
    summary();
    if (next) {
      mediaOptions();
      if (focus) {
        node('h2', next).focus({ preventScroll: true });
        node('.browse').scrollIntoView({ block: 'start' });
      }
    }
  }
  function filter(reset = false) {
    const words = normal(search.value).split(/\s+/);
    visible = cards.filter(
      (c) =>
        (!topic.value || topic.value === c.dataset.topic) &&
        (!book.value || book.value === c.dataset.book) &&
        (mode.value !== 'unseen' || !done.has(c)) &&
        (mode.value !== 'missed' || done.get(c) === false) &&
        (mode.value !== 'saved' || saved.has(c)) &&
        words.every((w) => names.get(c)!.includes(w)),
    );
    go.replaceChildren(...visible.map((c) => new Option(c.dataset.no + ' · ' + title(c), c.id)));
    node('#count').textContent = visible.length + ' из ' + cards.length;
    show(!reset && current && visible.includes(current) ? current : visible[0]);
  }
  function clearFilters() {
    topic.value = book.value = mode.value = search.value = '';
    filter(true);
  }
  node('#reset').onclick = clearFilters;
  node('#empty button').onclick = () => {
    clearFilters();
    go.focus();
  };
  for (const field of [topic, book, mode]) field.onchange = () => filter();
  search.oninput = () => filter();
  go.onchange = () => show(visible.find((c) => c.id === go.value));
  function move(by: number) {
    if (current && visible.length > 1) {
      const next = visible[(visible.indexOf(current) + by + visible.length) % visible.length];
      if (mode.value) filter();
      show(visible.includes(next) ? next : visible[0], true);
    }
  }
  node('#next').onclick = node('#more').onclick = () => move(1);
  node('#prev').onclick = () => move(-1);
  node('#draw').onclick = () => move(1 + Math.floor(Math.random() * (visible.length - 1)));
  node('#saveAll').onclick = () => {
    visible.forEach((c) => saved.add(c));
    summary();
  };
  node('#clear').onclick = () => {
    saved.clear();
    if (mode.value === 'saved') filter();
    else summary();
  };
  for (const card of cards) {
    const buttons = group<HTMLButtonElement>('[data-option]', card);
    const message = node('.message', card);
    const solution = node<HTMLDetailsElement>('.solution', card);
    const correct = Number(card.dataset.answer);
    node('[data-mark]', card).onclick = () => {
      if (saved.has(card)) saved.delete(card);
      else saved.add(card);
      if (mode.value === 'saved') {
        filter();
        (current ? node('[data-mark]', current) : mode).focus();
      } else summary();
    };
    function reset() {
      done.delete(card);
      for (const b of buttons) {
        b.disabled = false;
        b.setAttribute('aria-pressed', 'false');
      }
      for (const d of group<HTMLDetailsElement>('details', card))
        d.open =
          d.hasAttribute('data-dm-description') && document.documentElement.dataset.dmDescribe === 'true';
      message.textContent = '';
      delete message.dataset.result;
    }
    reset();
    solution.ontoggle = () => {
      if (!solution.open && playing && solution.contains(playing)) silence();
    };
    node('.retry', card).onclick = () => {
      silence();
      reset();
      summary();
      buttons[0].focus();
    };
    for (const [i, b] of buttons.entries())
      b.onclick = () => {
        const success = i === correct;
        // Count the first attempt. The learner can retry freely after a mistake.
        if (!done.has(card)) done.set(card, success);
        for (const [j, btn] of buttons.entries()) btn.setAttribute('aria-pressed', String(i === j));
        message.dataset.result = success ? 'right' : 'retry';
        message.textContent = success
          ? done.get(card)
            ? 'Верно. Попробуйте упражнение ниже.'
            : 'Теперь верно. Задание осталось в списке для повторения.'
          : 'Пока не совпало. Послушайте ещё раз или откройте разбор.';
        if (success) solution.open = true;
        summary();
      };
  }
  function print(kind: string) {
    silence();
    root.dataset.print = kind;
    window.print();
  }
  node('#print').onclick = () => print('task');
  node('#keys').onclick = () => print('key');
  window.addEventListener('afterprint', () => {
    delete root.dataset.print;
  });
  if (matchMedia('(max-width: 780px)').matches) node<HTMLDetailsElement>('#filters').open = false;
  window.addEventListener('hashchange', () => {
    const card = cards.find((c) => '#' + c.id === location.hash);
    if (!card || current === card) return;
    if (!visible.includes(card)) {
      topic.value = book.value = mode.value = search.value = '';
      filter();
    }
    show(card, true);
  });
  const requested = cards.find((c) => '#' + c.id === location.hash);
  const incoming = new URLSearchParams(location.search).get('cards');
  if (incoming && incoming.length <= 4 * cards.length && /^\d{3}(,\d{3})*$/.test(incoming)) {
    const numbers = new Set(incoming.split(','));
    for (const card of cards) if (numbers.has(card.dataset.no!)) saved.add(card);
    if (saved.size && (!requested || saved.has(requested))) mode.value = 'saved';
  }
  current = requested;
  filter();
  root.classList.add('ready');
  if (requested) requested.scrollIntoView();
}
