import { studyFetch, siteUrl } from '../../lib/host';

function pause(ms: number, signal: AbortSignal) {
  signal.throwIfAborted();
  return new Promise<void>((resolve, reject) => {
    function stop() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop);
      resolve();
    }, ms);
    signal.addEventListener('abort', stop, { once: true });
  });
}
export async function soundFile(
  path: string,
  signal: AbortSignal,
  delay?: (seconds: number) => void,
): Promise<Blob> {
  const reply = path.startsWith('/api/')
    ? await studyFetch(path, { signal })
    : await fetch(siteUrl(path), { signal });
  // A reader can save several courses in succession on the same local connection.
  if (reply.status === 429 && delay) {
    const seconds = Number(reply.headers.get('retry-after') ?? reply.headers.get('x-ratelimit-reset'));
    if (Number.isFinite(seconds) && seconds > 0 && seconds <= 60) {
      delay(seconds);
      await pause(seconds * 1000 + 250, signal);
      return soundFile(path, signal);
    }
  }
  if (!reply.ok) throw Error('Missing practice file');
  const data = await reply.blob();
  if (data.size <= 44 || (await data.slice(0, 4).text()) !== 'RIFF') throw Error('Incomplete WAV');
  return data.type.startsWith('audio/') ? data : data.slice(0, data.size, 'audio/wav');
}

export function setupPlayer(root: HTMLElement) {
  const panel = root.querySelector<HTMLElement>('.ep-player')!;
  const name = panel.querySelector<HTMLElement>('[data-playing]')!;
  const status = panel.querySelector<HTMLElement>('[data-audio-status]')!;
  const audio = panel.querySelector('audio')!;
  const rate = panel.querySelector('select')!;
  const repeat = panel.querySelector<HTMLButtonElement>('.ep-loop')!;
  const video = root.querySelector('video');
  let controller: AbortController | undefined, current: HTMLButtonElement | undefined;
  let path = '';
  const mark = (active: boolean) => current?.setAttribute('aria-pressed', String(active));
  const stop = () => {
    controller?.abort();
    controller = undefined;
    mark(false);
    current = undefined;
    audio.pause();
    if (path) {
      audio.removeAttribute('src');
      audio.load();
      URL.revokeObjectURL(path);
      path = '';
    }
  };
  function close(redirect = false) {
    const last = current;
    stop();
    panel.hidden = true;
    if (panel.parentElement !== root) root.append(panel);
    if (redirect) last?.focus({ preventScroll: true });
  }
  function speed() {
    audio.playbackRate = Number(rate.value);
  }
  const message = () => {
    if (path && audio.error) status.textContent = 'Playback failed. Close the player and try again.';
  };
  audio.addEventListener('play', () => {
    video?.pause();
    mark(true);
    status.textContent = '';
  });
  audio.addEventListener('pause', () => {
    if (audio.paused) mark(false);
  });
  audio.addEventListener('ended', () => mark(false));
  audio.addEventListener('error', message);
  video?.addEventListener('play', () => close());
  rate.addEventListener('change', speed);
  repeat.addEventListener('click', () => {
    audio.loop = !audio.loop;
    repeat.setAttribute('aria-pressed', String(audio.loop));
  });
  panel.querySelector('.ep-close')!.addEventListener('click', () => close(true));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden && !document.querySelector('dialog[open]'))
      close(panel.contains(document.activeElement));
  });
  async function choose(b: HTMLButtonElement) {
    if (current === b && !path) {
      close();
      return;
    }
    if (current === b && !audio.paused) {
      audio.pause();
      return;
    }
    const same = current === b && !!path && !audio.error;
    if (!same) {
      stop();
      current = b;
      b.closest('.ep-sounds, .ep-file')!.after(panel);
      panel.hidden = false;
      video?.pause();
      name.textContent = b.dataset.name!;
      status.textContent = 'Loading audio…';
      mark(true);
      controller = new AbortController();
    }
    const token = controller!;
    try {
      if (!same) {
        const blob = await soundFile(b.dataset.track!, token.signal);
        if (token.signal.aborted) return;
        audio.src = path = URL.createObjectURL(blob);
      }
      speed();
      status.textContent = '';
      await audio.play();
      if (!token.signal.aborted) speed();
    } catch {
      if (token.signal.aborted) return;
      mark(false);
      status.textContent = path
        ? 'Press play below to start the recording.'
        : 'Audio unavailable. Check your connection and try again.';
      if (!path) current = undefined;
    }
  }
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-track]')) {
    b.hidden = false;
    b.addEventListener('click', () => void choose(b));
  }
  for (const text of root.querySelectorAll<HTMLElement>('[data-fallback]')) text.hidden = true;
  for (const step of root.querySelectorAll<HTMLDetailsElement>('.ep-step'))
    step.addEventListener('toggle', () => {
      if (!step.open && step.contains(panel)) close();
    });
  window.addEventListener('pagehide', () => close());
  return close;
}
