/** Native scrolling throughout. Never hide content until a listener runs. */
export function setupMotion() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => reduced.matches || document.documentElement.dataset.dmStill==='true';
  const hover = matchMedia('(hover:hover) and (pointer:fine)');
  const hero = document.querySelector<HTMLElement>('[data-poster]');
  const zoom = document.querySelectorAll<HTMLElement>('[data-tilt]');
  const rising = document.querySelectorAll<HTMLElement>('[data-reveal]');
  let frame = 0;
  const enterView = new IntersectionObserver(
    (changes, observer) => {
      changes.forEach(({ isIntersecting, target }) => {
        if (!isIntersecting) return;
        observer.unobserve(target);
        if (still() || !(target instanceof HTMLElement)) return;
        target.animate(
          [
            { opacity: 0.15, transform: 'translateY(24px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 610, delay: Number(target.dataset.reveal) || 0, easing: 'cubic-bezier(.19,.76,.25,1)' },
        );
      });
    },
    { rootMargin: '0px 0px -4% 0px' },
  );
  rising.forEach((node) => enterView.observe(node));
  if (hero) {
    const paint = () => {
      frame = 0;
      if (still() || innerWidth < 800 || window.scrollY > innerHeight * 1.3) return;
      hero.style.setProperty('--travel', Math.max(0, window.scrollY * 0.098) + 'px');
    };
    window.addEventListener(
      'scroll',
      () => {
        if (!frame) frame = requestAnimationFrame(paint);
      },
      { passive: true },
    );
    hero.addEventListener(
      'pointermove',
      (e) => {
        if (!hover.matches || still()) return;
        hero.style.setProperty('--mx', ((e.clientX / innerWidth - 0.5) * 18).toFixed(2) + 'px');
        hero.style.setProperty('--my', ((e.clientY / innerHeight - 0.5) * 12).toFixed(2) + 'px');
      },
      { passive: true },
    );
    hero.addEventListener('pointerleave', () => {
      hero.style.removeProperty('--mx');
      hero.style.removeProperty('--my');
    });
    paint();
  }
  zoom.forEach((node) => {
    node.addEventListener(
      'pointermove',
      (e) => {
        if (!hover.matches || still()) return;
        const box = node.getBoundingClientRect();
        node.style.setProperty('--twist', ((10 * (e.clientX - box.left)) / box.width - 5).toFixed(2) + 'deg');
        node.style.setProperty('--tip', (7 - (14 * (e.clientY - box.top)) / box.height).toFixed(2) + 'deg');
      },
      { passive: true },
    );
    node.addEventListener('pointerleave', () => {
      node.style.removeProperty('--twist');
      node.style.removeProperty('--tip');
    });
  });
}
