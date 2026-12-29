import { studyFetch } from '../lib/host';

// Pages supplies the same WAV through the teaching worker as the local reader.
// Keep a single exercise in memory, including all three takes in a comparison.
let active: HTMLElement | undefined;
let request: AbortController | undefined;
const urls: string[] = [];
export function prepareRecordings(card?: HTMLElement) {
  if (active === card) return;
  request?.abort();
  active?.querySelectorAll<HTMLAudioElement>('audio[data-track]').forEach((el) => {
    el.pause();
    el.removeAttribute('src');
    el.load();
    const link = el.parentElement!.querySelector<HTMLAnchorElement>('a[download]')!;
    link.hidden = true;
    link.removeAttribute('href');
  });
  for (const url of urls.splice(0)) URL.revokeObjectURL(url);
  active = card;
  if (!card) return;
  request = new AbortController();
  const signal = request.signal;
  for (const audio of card.querySelectorAll<HTMLAudioElement>('audio[data-track]')) {
    const row = audio.parentElement!;
    const save = row.querySelector<HTMLAnchorElement>('a[download]')!;
    const again = row.querySelector<HTMLButtonElement>('[data-retry]')!;
    async function get() {
      if (signal.aborted) return;
      again.hidden = true;
      row.setAttribute('aria-busy', 'true');
      audio.hidden = true;
      try {
        const response = await studyFetch(audio.dataset.track!, { signal });
        if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/wav')) throw Error('WAV');
        const blob = await response.blob();
        if (signal.aborted) return;
        if (blob.size < 44) throw Error('WAV');
        const url = URL.createObjectURL(blob);
        urls.push(url);
        audio.src = save.href = url;
        audio.hidden = save.hidden = false;
      } catch {
        if (!signal.aborted) again.hidden = false;
      } finally {
        if (!signal.aborted) row.removeAttribute('aria-busy');
      }
    }
    again.onclick = get;
    void get();
  }
}
