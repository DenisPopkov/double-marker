import { readProgress, remember, saveProgress, progressKey } from '../../lib/progress';

export function initStudy(root: HTMLElement) {
  const id = root.dataset.etude!;
  const screen = root.querySelector<HTMLElement>('.et-screen')!;
  const v = screen.querySelector('video')!;
  const speed = screen.querySelector<HTMLSelectElement>('[data-speed]')!;
  const loop = screen.querySelector<HTMLSelectElement>('[data-loop]')!;
  const warning = screen.querySelector<HTMLElement>('.et-warning')!;
  const points = screen.dataset.points!.split(' ').map(Number);
  const cue = screen.querySelector<HTMLElement>('.et-live')!;
  const notes = [...root.querySelectorAll<HTMLElement>('.et-notes li[data-at]')].map((el) => ({
    el,
    at: Number(el.dataset.at),
    bar: Number(el.dataset.row),
    label: el.querySelector('span')!.textContent!,
  }));
  for (const { el, at, bar } of notes) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.append(...el.childNodes);
    btn.addEventListener('click', () => {
      if (loop.value === 'a' || loop.value === 'b') loop.value = bar === 1 ? 'a' : 'b';
      jump(at);
    });
    el.append(btn);
  }
  const descending = [...notes].reverse();
  const buttons = [...screen.querySelectorAll<HTMLButtonElement>('[data-begin]')];
  const modes = root.querySelector<HTMLElement>('.et-modes')!;
  const change = [...modes.querySelectorAll<HTMLButtonElement>('[data-mode]')];
  const scratch = root.querySelector<HTMLElement>('.et-scratch')!;
  const draft = root.querySelector<HTMLElement>('.et-draft')!;
  const guess = scratch.querySelector('textarea')!;
  const listen = [...screen.querySelectorAll<HTMLButtonElement>('[data-ear-play]')];
  const transcript = root.querySelector<HTMLDetailsElement>('.et-notes')!;
  let mode = 'video';
  function setMode(next: string) {
    mode = next;
    const demo = next === 'video';
    root.classList.toggle('is-ear', next === 'ear');
    root.classList.toggle('is-score', next === 'score');
    for (const b of change) b.setAttribute('aria-pressed', String(next === b.dataset.mode));
    scratch.hidden = demo;
    root.querySelector<HTMLElement>('.et-blind')!.hidden = next !== 'ear';
    screen.querySelector<HTMLElement>('.et-mask')!.hidden = next !== 'ear';
    screen.querySelector<HTMLElement>('.et-sight')!.hidden = next !== 'score';
    v.controls = demo;
    v.toggleAttribute('inert', !demo);
    if (demo) v.removeAttribute('aria-hidden');
    else v.setAttribute('aria-hidden', 'true');
    const answer = guess.value.trim();
    draft.hidden = !(demo && answer);
    draft.querySelector('p')!.textContent = answer;
    update();
  }
  let animation = 0;
  function showWarning() {
    warning.textContent = 'Откройте MP4 в отдельном плеере или воспользуйтесь разбором под видео.';
  }
  function span() {
    switch (loop.value) {
      case 'a':
        return [points[1], points[2]];
      case 'b':
        return [points[2], points[3]];
      case 'ab':
        return [points[1], points[3]];
      default:
        return undefined;
    }
  }
  function jump(t: number) {
    try {
      warning.textContent = '';
      v.currentTime = t;
      v.playbackRate = Number(speed.value);
      void v.play().catch((error) => {
        if (error.name !== 'AbortError') showWarning();
      });
    } catch {
      showWarning();
    }
  }
  function update() {
    const t = v.currentTime;
    const selected = t < points[1] ? 0 : t < points[2] ? 1 : 2;
    buttons.forEach((b, i) => {
      if (i === selected && t < points[3]) {
        if (!b.hasAttribute('aria-current')) b.setAttribute('aria-current', 'true');
      } else if (b.hasAttribute('aria-current')) b.removeAttribute('aria-current');
    });
    const current = t >= points[3] ? undefined : descending.find((n) => t >= n.at - 0.0001);
    const description = current
      ? mode === 'video'
        ? current.label
        : current.bar === 1
          ? 'Такт А'
          : 'Такт Б'
      : t === 0
        ? 'Сначала прозвучит отсчёт'
        : t < points[1]
          ? 'Отсчёт'
          : 'Конец фразы';
    if (cue.textContent !== description) cue.textContent = description;
    const state = v.ended ? 'Ещё раз' : v.paused ? (t > 0 ? 'Продолжить' : 'Слушать') : 'Пауза';
    for (const b of listen) if (b.textContent !== state) b.textContent = state;
    const prev = root.querySelector('.et-notes [aria-current]');
    if (prev !== current?.el) {
      prev?.removeAttribute('aria-current');
      current?.el.setAttribute('aria-current', 'true');
    }
    const s = span();
    if (s && !v.paused && !v.seeking && t >= s[1]) v.currentTime = s[0];
  }
  function watch() {
    cancelAnimationFrame(animation);
    update();
    if (!v.paused && !v.ended) animation = requestAnimationFrame(watch);
  }
  v.addEventListener('error', showWarning);
  if (v.error) showWarning();
  v.addEventListener('timeupdate', update);
  v.addEventListener('pause', update);
  v.addEventListener('play', () => {
    if (v.currentTime === 0 && span()) v.currentTime = span()![0];
    watch();
  });
  v.addEventListener('ended', () => {
    const s = span();
    if (s) jump(s[0]);
    else update();
  });
  speed.addEventListener('change', () => {
    v.playbackRate = Number(speed.value);
  });
  loop.addEventListener('change', () => {
    const s = span();
    if (s) jump(s[0]);
  });
  buttons.forEach((b, i) =>
    b.addEventListener('click', () => {
      if (i === 0) loop.value = 'none';
      else if (loop.value !== 'none' && loop.value !== 'ab') loop.value = i === 1 ? 'a' : 'b';
      jump(points[i]);
    }),
  );
  screen.querySelector<HTMLElement>('.et-control')!.hidden = false;
  modes.hidden = false;
  for (const btn of change) btn.addEventListener('click', () => setMode(btn.dataset.mode!));
  for (const btn of listen)
    btn.addEventListener('click', () => {
      if (!v.paused) v.pause();
      else jump(v.ended || v.currentTime >= points[3] ? (span()?.[0] ?? 0) : v.currentTime);
    });
  scratch.querySelector('[data-ear-reveal]')!.addEventListener('click', () => {
    v.pause();
    setMode('video');
    transcript.open = true;
    transcript.querySelector('summary')!.focus({ preventScroll: true });
    (draft.hidden ? transcript : draft).scrollIntoView({ block: 'start' });
  });
  setMode(new URLSearchParams(location.search).get('ear') === '1' ? 'ear' : root.dataset.startMode || 'video');
  const reveal = root.querySelector<HTMLDetailsElement>('.et-answer')!;
  const answer = root.querySelector<HTMLElement>('.et-feedback')!;
  const quiz = root.querySelector<HTMLElement>('.et-choices')!;
  quiz.hidden = false;
  const choices = [...quiz.querySelectorAll<HTMLButtonElement>('button')];
  for (const b of choices)
    b.addEventListener('click', () => {
      for (const other of choices) other.setAttribute('aria-pressed', String(other === b));
      const ok = b.dataset.option === root.dataset.answer;
      quiz.classList.toggle('solved', ok);
      answer.textContent = ok ? 'Верно. Разбор ниже.' : 'Попробуйте ещё раз или откройте объяснение.';
      reveal.open = ok;
    });
  const pass = root.querySelector<HTMLElement>('.et-pass')!;
  const status = pass.querySelector<HTMLElement>('span')!;
  const mark = pass.querySelector<HTMLButtonElement>('button')!;
  function sync() {
    const done = readProgress().has(id);
    const schedule = pass.querySelector<HTMLElement>('[data-recall]');
    if (schedule) schedule.hidden = !done;
    mark.textContent = done ? '✓ Урок пройден' : 'Отметить пройденным';
    mark.setAttribute('aria-pressed', String(done));
    status.textContent = done
      ? 'Нажмите ещё раз, чтобы отменить отметку.'
      : 'Прогресс сохранится в этом браузере.';
  }
  pass.hidden = false;
  function open() {
    remember(id);
    sync();
  }
  open();
  window.addEventListener('pageshow', open);
  window.addEventListener('storage', (e) => {
    if (e.key === progressKey) sync();
  });
  mark.addEventListener('click', () => {
    const done = readProgress();
    if (done.has(id)) done.delete(id);
    else done.add(id);
    if (saveProgress(done)) {
      open();
      window.dispatchEvent(new Event('dm:learn'));
    } else status.textContent = 'Не удалось записать отметку в этом браузере.';
  });
  document.querySelector('[data-print-study]')?.addEventListener('click', () => window.print());
  let closed: HTMLDetailsElement[] = [];
  window.addEventListener('beforeprint', () => {
    closed = [...root.querySelectorAll<HTMLDetailsElement>('details:not([open])')];
    for (const d of closed) d.open = true;
  });
  window.addEventListener('afterprint', () => {
    for (const d of closed) d.open = false;
  });
}
const panel = document.querySelector<HTMLElement>('[data-etude]');
if (panel) initStudy(panel);
