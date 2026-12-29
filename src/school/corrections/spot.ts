import { useEffect, type RefObject } from 'react';
import { readSpot } from './location';
import { written } from '../orientation/text';

// Use the original's offsets even with the mirrored wording or the reader's own
// highlights. Nothing from this link is written to the annotation store.
export function useExcerpt(
  box: RefObject<HTMLElement | null>,
  section: string,
  text: string,
  left: boolean,
  chapter: number,
  redraw: string,
) {
  useEffect(() => {
    const target = box.current;
    if (!target) return;
    let first = 0,
      second = 0,
      range: Highlight | undefined;
    function clear() {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
      if (range && CSS.highlights?.get('dm-excerpt') === range) CSS.highlights.delete('dm-excerpt');
      target!.classList.remove('er-target');
      target!.removeAttribute('tabindex');
    }
    function focus() {
      clear();
      const spot = readSpot(location.hash, section);
      if (!target || !spot || spot.end > text.length) return;
      const passage = written(text, left);
      const container = target;
      const offset = (at: number) => {
        let n = passage.display(at);
        const nodes = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
        for (let t = nodes.nextNode(); t; t = nodes.nextNode()) {
          const size = t.textContent?.length || 0;
          if (n <= size) return { t, n };
          n -= size;
        }
      };
      const start = offset(spot.from),
        end = offset(spot.end);
      if (!start || !end) return;
      if (typeof Highlight !== 'undefined' && CSS.highlights) {
        const chunk = new Range();
        chunk.setStart(start.t, start.n);
        chunk.setEnd(end.t, end.n);
        range = new Highlight(chunk);
        CSS.highlights.set('dm-excerpt', range);
      }
      target.classList.add('er-target');
      target.tabIndex = -1;
      first = requestAnimationFrame(() => {
        second = requestAnimationFrame(() => {
          container.focus({ preventScroll: true });
          container.scrollIntoView({ block: 'center', behavior: 'instant' });
        });
      });
    }
    focus();
    window.addEventListener('hashchange', focus);
    return () => {
      clear();
      window.removeEventListener('hashchange', focus);
    };
  }, [section, chapter, text, left, redraw, box]);
}
