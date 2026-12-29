import { completedStages, programKey, stageRef } from '../program-model';
import { recordChanges } from '../recall/clock';
import { storeLocal } from '../local';
import { setupPlayer } from './player';

export function setupProgram() {
  const root = document.querySelector<HTMLElement>('[data-plan]')!;
  const plan = root.dataset.plan!;
  const stages = Array.from(root.querySelectorAll<HTMLDetailsElement>('.ep-step'));
  const meter = root.querySelector('progress')!;
  const tally = root.querySelector<HTMLElement>('[data-tally]')!;
  const status = root.querySelector<HTMLElement>('[data-update]')!;
  const nextLink = root.querySelector<HTMLAnchorElement>('[data-start]')!;
  const expand = root.querySelector<HTMLButtonElement>('[data-open]')!;
  const ref = (index: number) => stageRef(plan, index);
  const button = (s: HTMLElement) => s.querySelector<HTMLButtonElement>('[data-done]')!;
  const fromHash = () => stages.find((s) => '#' + s.id === location.hash);
  function setOpen() {
    const all = stages.every((s) => s.open);
    expand.textContent = all ? 'Collapse all ↑' : 'Expand all ↓';
    expand.setAttribute('aria-expanded', String(all));
  }
  function show(s: HTMLDetailsElement, move = true) {
    s.open = true;
    if (!move) return;
    s.querySelector('summary')!.focus({ preventScroll: true });
    s.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  function draw() {
    const done = completedStages();
    let count = 0;
    for (const [i, s] of stages.entries()) {
      const ok = done.has(ref(i));
      if (ok) count++;
      s.classList.toggle('ep-complete', ok);
      s.querySelector<HTMLElement>('[data-badge]')!.hidden = !ok;
      const b = button(s);
      b.textContent = ok ? 'Undo completion' : 'Mark complete';
      b.setAttribute('aria-pressed', String(ok));
    }
    const next = stages.find((_, i) => !done.has(ref(i)));
    meter.value = count;
    tally.textContent = count + ' of ' + stages.length + ' steps complete';
    nextLink.href = '#' + (next || stages[0]).id;
    nextLink.querySelector('span')!.textContent = !next
      ? 'Review program'
      : count
        ? 'Continue practising'
        : 'Start practising';
    status.textContent = !next ? 'Program complete. Listen back to your first take.' : '';
    return next;
  }
  const close = setupPlayer(root);
  for (const el of root.querySelectorAll<HTMLElement>('[data-live]')) el.hidden = false;
  for (const [i, s] of stages.entries()) {
    s.addEventListener('toggle', setOpen);
    button(s).addEventListener('click', () => {
      const done = completedStages();
      const key = ref(i),
        removing = done.has(key);
      if (removing) done.delete(key);
      else done.add(key);
      if (!storeLocal(programKey, Array.from(done))) {
        status.textContent = 'This browser could not save your progress. Allow site storage and try again.';
        status.tabIndex = -1;
        status.focus();
        return;
      }
      recordChanges([[key, !removing]]);
      const next = draw();
      if (!removing) {
        close();
        if (next) {
          s.open = false;
          history.replaceState(history.state, '', '#' + next.id);
          show(next);
        } else {
          status.tabIndex = -1;
          status.focus();
        }
      }
    });
  }
  const jump = () => {
    const stage = fromHash();
    if (stage) show(stage);
  };
  expand.addEventListener('click', () => {
    const unfold = !stages.every((s) => s.open);
    for (const s of stages) s.open = unfold;
    setOpen();
  });
  nextLink.addEventListener('click', (e) => {
    e.preventDefault();
    if (location.hash !== nextLink.hash) history.pushState(history.state, '', nextLink.hash);
    jump();
  });
  const next = draw();
  const first = fromHash() || next || stages[0];
  for (const s of stages) s.open = first === s;
  setOpen();
  if (fromHash()) void document.fonts.ready.then(jump);
  window.addEventListener('hashchange', jump);
  window.addEventListener('storage', (e) => {
    if (!e.key || e.key === programKey) draw();
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) draw();
  });
  let opened: HTMLDetailsElement[] | undefined;
  window.addEventListener('beforeprint', () => {
    if (opened) return;
    opened = [...root.querySelectorAll<HTMLDetailsElement>('details')].filter((d) => !d.open);
    for (const d of opened) d.open = true;
  });
  window.addEventListener('afterprint', () => {
    for (const d of opened ?? []) d.open = false;
    opened = undefined;
  });
  root.querySelector('[data-print]')!.addEventListener('click', () => window.print());
  const save = root.querySelector<HTMLButtonElement>('[data-save]')!;
  const msg = root.querySelector<HTMLElement>('[data-message]')!;
  let task: AbortController | undefined;
  save.addEventListener('click', async () => {
    if (task) {
      task.abort();
      return;
    }
    task = new AbortController();
    const { signal } = task;
    const text = save.querySelector('span')!;
    close();
    text.textContent = 'Cancel download';
    msg.textContent = 'Preparing your folder…';
    try {
      const { savePlan } = await import('./save');
      await savePlan(root, signal, (n, m, wait) => {
        msg.textContent = wait
          ? 'Server busy. Resuming in ' + wait + ' s · ' + n + ' of ' + m
          : 'Saving files · ' + n + ' of ' + m;
      });
      msg.textContent = 'ZIP ready. Unzip the folder and open index.html.';
    } catch {
      msg.textContent = signal.aborted
        ? 'Download cancelled.'
        : 'Could not finish the ZIP. Check your connection and try again.';
    } finally {
      task = undefined;
      text.textContent = 'Download ZIP';
    }
  });
  window.addEventListener('pagehide', () => task?.abort());
}
