import './lens.css';
const watched = [
  '[data-study] .reading figure',
  '.dm-day figure',
  '.ac-lesson figure',
  '.first-unpack figure',
  'figure.field-photo',
  '[data-magnify]',
  '.press-plate',
  '.dm-school figure',
  '.tool-work figure',
  '[data-score]',
].join(',');
const excluded = 'dialog,.ac-chart,.dm-hands,.hand-print,.dm-score,.stamp,.js-lens-skip';
const target = 'img,svg[viewBox],table,[role="img"],[data-score]';
export function initLens() {
  const content = document.querySelector('main');
  if (!content) return;
  let current: HTMLElement | undefined, dialog: HTMLDialogElement | undefined;
  const trigger = (source: HTMLElement) => {
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'dm-lens';
      dialog.setAttribute('aria-label', 'Просмотр крупным планом');
      dialog.innerHTML =
        '<div class="lens-tools"><button type="button" aria-label="Уменьшить">−</button><output>100%</output><button type="button" aria-label="Увеличить">+</button><button type="button">Закрыть ×</button></div><div tabindex="0" role="region" aria-label="Область просмотра" class="lens-scroll"><div class="lens-content"></div></div>';
      document.body.append(dialog);
      dialog.addEventListener('click', (e) => {
        if (e.target === dialog) dialog?.close();
      });
      dialog.addEventListener('close', () => {
        current?.focus({ preventScroll: true });
        current = undefined;
        dialog?.querySelector('.lens-content')?.replaceChildren();
      });
    }
    const wrap = dialog.querySelector<HTMLElement>('.lens-content')!;
    const copy = source.cloneNode(true) as HTMLElement;
    // A wave lives inside its playback button. Preserve the labelled graph,
    // never copy the live player or an inert replica of its controls.
    if (copy.matches('[data-listening]')) {
      copy.classList.add('lens-waves');
      copy.removeAttribute('data-listening');
      copy.querySelectorAll('button[data-tone]').forEach((button) => {
        const row = document.createElement('div');
        row.className = 'lens-wave';
        row.append(...button.querySelectorAll(':scope > span, :scope > svg'));
        button.replaceWith(row);
      });
      copy.querySelectorAll('.note,[role="status"]').forEach((el) => el.remove());
    }
    const excludedParts =
      'script,video,iframe,button,input,select,dialog,form,audio,.dm-lens-trigger,.actions,style,details';
    copy.querySelectorAll(excludedParts).forEach((el) => el.remove());
    copy.querySelectorAll('a').forEach((l) => l.replaceWith(l.textContent || ''));
    copy.querySelectorAll('img').forEach((img) => {
      img.loading = 'eager';
      img.sizes = '1600px';
    });
    copy.removeAttribute('id');
    copy.removeAttribute('tabindex');
    // SVG gradients can be referenced by id. Give the duplicate a separate namespace.
    copy.querySelectorAll('[id]').forEach((el) => {
      const id = el.id;
      el.id = 'lens-' + id;
      for (const item of copy.querySelectorAll('[fill],[stroke],[clip-path],[href]')) {
        for (const k of ['fill', 'stroke', 'clip-path', 'href']) {
          const raw = item.getAttribute(k);
          if (raw === 'url(#' + id + ')') item.setAttribute(k, 'url(#' + el.id + ')');
          else if (raw === '#' + id) item.setAttribute(k, '#' + el.id);
        }
      }
    });
    if (source.closest('.dm-hands')) copy.classList.add('lens-hands');
    wrap.replaceChildren(copy);
    let zoom = 1;
    const [minus, plus, close] = dialog.querySelectorAll('button');
    const out = dialog.querySelector('output')!;
    function scale(z: number) {
      zoom = Math.min(4, Math.max(0.75, z));
      wrap.style.width = zoom * 100 + '%';
      out.value = Math.round(zoom * 100) + '%';
      minus.disabled = zoom <= 0.75;
      plus.disabled = zoom >= 4;
    }
    minus.onclick = () => scale(zoom - 0.25);
    plus.onclick = () => scale(zoom + 0.25);
    close.onclick = () => dialog?.close();
    dialog.onkeydown = (e) => {
      if (['+', '=', '-', '0'].includes(e.key) && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        scale(e.key === '0' ? 1 : zoom + (e.key === '-' ? -0.25 : 0.25));
      }
    };
    scale(1);
    dialog.showModal();
    dialog.querySelector('.lens-scroll')?.scrollTo(0, 0);
  };
  const add = (node: HTMLElement) => {
    // Hydration must see the same children as the server rendered.
    if (node.closest('astro-island[ssr]')) return;
    if (
      node.closest(excluded) ||
      node.closest('button,a') ||
      node.querySelector('.dm-lens-trigger') ||
      (!node.matches(target) && !node.querySelector(target))
    )
      return;
    const b = document.createElement('button');
    b.className = 'dm-lens-trigger';
    b.type = 'button';
    b.textContent = node.querySelector('img') ? 'Фото крупнее ↗' : 'Увеличить ↗';
    node.append(b);
  };
  // HandView renders its own button. Do not insert or remove DOM nodes in its React subtree.
  content.addEventListener('click', (event) => {
    const button =
      event.target instanceof Element && event.target.closest<HTMLButtonElement>('button.dm-lens-trigger');
    if (!button || !button.parentElement) return;
    current = button;
    trigger(button.parentElement);
  });
  function pick(top: Element) {
    if (top instanceof HTMLElement && top.matches(watched)) add(top);
    top.querySelectorAll<HTMLElement>(watched).forEach(add);
  }
  pick(content);
  const observer = new MutationObserver((changes) => {
    for (const c of changes) {
      if (c.type === 'attributes' && c.target instanceof HTMLElement && !c.target.hasAttribute('ssr'))
        pick(c.target);
      for (const child of c.addedNodes)
        if (child instanceof Element && !child.classList.contains('dm-lens-trigger')) pick(child);
    }
  });
  observer.observe(content, { childList: true, subtree: true, attributeFilter: ['ssr'] });
}
