// On a narrow display the explanation sits above its long table. After
// choosing a row, bring the updated panel back into view and keep keyboard
// navigation inside it. No movement for side-by-side layouts.
export function revealPanel(target: HTMLElement | null, narrow = 850) {
  if (!target || !window.matchMedia('(max-width:' + narrow + 'px)').matches) return;
  requestAnimationFrame(() => {
    if (!target.isConnected) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start', behavior: 'instant' });
  });
}
