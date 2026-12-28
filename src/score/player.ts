import { bodyHit, resonate } from '../music/body';
import { renderGesture } from '../music/gesture';
import { intervalOf, harmonic } from '../music/partials';
import { pitch } from '../academy/model';
import { renderPluck, type Colour } from '../music/strings';
import { size, type Chart, type Line, type Cell } from './model';
/** Schedule a few steps at a time, so long scores need no minute-long buffers. */
export function scorePlayer() {
  let ctx: AudioContext | undefined,
    token = 0,
    handle: number | undefined;
  const sounding = new Set<AudioBufferSourceNode>(),
    bank = new Map<string, AudioBuffer>();
  function stop() {
    token++;
    if (handle !== undefined) window.clearInterval(handle);
    for (const n of sounding) {
      n.onended = null;
      try {
        n.stop();
      } catch {}
      n.disconnect();
    }
    sounding.clear();
  }
  function joint(x?: Cell, y?: Cell) {
    return !!(
      x &&
      y &&
      (x.fx === 'glide' || x.fx === 'legato') &&
      y.fx === 'normal' &&
      x.at + x.len === y.at &&
      x.fingers.length === 1 &&
      y.fingers.length === 1 &&
      x.fingers[0][0] === y.fingers[0][0] &&
      x.fingers[0][1] !== y.fingers[0][1]
    );
  }
  function sound(t: Line, x: Cell, next: Cell | undefined, when: number, step: number) {
    const audio = ctx!;
    x.fingers.forEach(([s, f]) => {
      const midi = pitch(s, f, t.tuning) + intervalOf(x.fx);
      const pm = x.fx === 'pm' || x.fx === 'pmAccent';
      const colour: Colour = harmonic(x.fx)
        ? x.fx
        : x.fx === 'dead'
          ? 'attack'
          : pm
            ? 'muted'
            : x.fx === 'vibrato'
              ? 'vibrato'
              : x.stroke === 'F' || x.stroke === 'T'
                ? 'tap'
                : t.voice;
      const transfer = joint(x, next);
      const key = bodyHit(x.fx)
        ? 'body' + x.fx
        : midi +
          '-' +
          colour +
          (x.fx === 'dip' || x.fx === 'vibrato' ? ':' + x.fx + ':' + x.len + ':' + step : '') +
          (transfer ? '|' + [x.fx, next!.fingers[0][1], step, x.len, next!.len].join('-') : '');
      let b = bank.get(key);
      if (!b) {
        const a = bodyHit(x.fx)
          ? resonate(x.fx)
          : x.fx === 'dip'
            ? renderGesture(midi, { kind: 'release', to: midi - 1 }, Math.round(x.len * step * 24000), 24000)
            : x.fx === 'vibrato'
              ? renderGesture(
                  midi,
                  { kind: 'vibrato', to: midi, swing: 0.22 },
                  Math.round(x.len * step * 24000),
                  24000,
                )
              : transfer
                ? renderGesture(
                    midi,
                    {
                      kind: x.fx === 'glide' ? 'glide' : next!.fingers[0][1] > f ? 'hammer' : 'pull',
                      to: pitch(s, next!.fingers[0][1], t.tuning),
                      carry: true,
                    },
                    Math.round((x.len + next!.len) * step * 24000),
                    24000,
                    Math.round(x.len * step * 24000),
                  )
                : renderPluck(
                    { label: '', colour, midi },
                    24000,
                    colour === 'plain' || colour === 'tap' || harmonic(colour) ? 6 : 0,
                  );
        b = audio.createBuffer(1, a.length, 24000);
        b.copyToChannel(a, 0);
        if (bank.size > 96) bank.delete(bank.keys().next().value!);
        bank.set(key, b);
      }
      const src = audio.createBufferSource(),
        amp = audio.createGain();
      src.buffer = b;
      src.connect(amp);
      amp.connect(audio.destination);
      const d = transfer
        ? (x.len + next!.len) * step
        : Math.max(
            0.04,
            x.fx === 'dead'
              ? 0.07
              : x.len * step * (x.fx === 'short' ? 0.42 : pm ? 0.55 : x.fx === 'ring' ? 1.14 : 0.99),
          );
      const href = next?.fingers.find((p) => p[0] === s);
      const spread = transfer
        ? 0
        : x.fx === 'bend'
          ? 2
          : href && (x.fx === 'slide' || x.fx === 'legato')
            ? href[1] - f
            : 0;
      if (spread) {
        src.detune.setValueAtTime(0, when + d * (x.fx === 'bend' ? 0.12 : x.fx === 'legato' ? 0.94 : 0.5));
        src.detune.linearRampToValueAtTime(spread * 100, when + d * 0.97);
      }
      const end = when + d;
      const volume =
        ((t.level / 100) *
          0.54 *
          (x.fx === 'accent' || x.fx === 'pmAccent' ? 1.28 : x.fx === 'soft' ? 0.49 : 1)) /
        Math.sqrt(x.fingers.length);
      amp.gain.setValueAtTime(volume, when);
      amp.gain.setValueAtTime(volume, end - Math.min(0.03, d * 0.4));
      amp.gain.linearRampToValueAtTime(0, end);
      src.onended = () => {
        sounding.delete(src);
        src.disconnect();
        amp.disconnect();
      };
      sounding.add(src);
      src.start(when);
      src.stop(end + 0.01);
    });
  }
  async function ready() {
    const id = token;
    const audio = (ctx ??= new AudioContext());
    if (audio.state !== 'running') await audio.resume();
    return token === id ? audio : null;
  }
  return {
    stop,
    release() {
      stop();
      bank.clear();
      void ctx?.close().catch(() => {});
      ctx = undefined;
    },
    async preview(t: Line, x: Cell) {
      stop();
      const a = await ready();
      if (a) sound(t, { ...x, len: 3 }, undefined, a.currentTime + 0.015, 0.14);
    },
    async play(
      c: Chart,
      from: number,
      to: number,
      loop: boolean,
      solo: number,
      click: boolean,
      move: (bar: number, pos: number) => void,
      done: () => void,
    ) {
      stop();
      const a = await ready();
      if (!a) return;
      const step = 15 / c.tempo,
        width = size(c),
        duration = (to + 1 - from) * width,
        start = a.currentTime + 0.12;
      let head = 0,
        last = -1;
      const tick = () => {
        const elapsed = (a.currentTime - start) / step,
          index = Math.floor(elapsed);
        if (!loop && index >= duration) {
          stop();
          done();
          return;
        }
        if (index >= 0 && index !== last) {
          last = index;
          move(from + Math.floor((index % duration) / width), index % width);
        }
        while (head < elapsed + 0.22 / step && (loop || head < duration)) {
          const k = from + Math.floor((head % duration) / width),
            pos = head % width,
            when = start + head * step;
          if (click && pos % (c.meter.endsWith('/8') ? 2 : 4) === 0) {
            const osc = a.createOscillator(),
              level = a.createGain();
            osc.frequency.value = pos === 0 ? 1450 : 910;
            level.gain.setValueAtTime(0.115, when);
            level.gain.exponentialRampToValueAtTime(0.00001, when + 0.042);
            osc.connect(level).connect(a.destination);
            osc.start(when);
            osc.stop(when + 0.046);
          }
          c.tracks.forEach((t, j) => {
            if (solo >= 0 ? j !== solo : t.mute) return;
            const bar = t.bars[k],
              n = bar.findIndex((z) => z.at === pos);
            if (n >= 0 && !joint(bar[n - 1], bar[n]))
              sound(
                t,
                bar[n],
                bar[n + 1] ?? (bar[n].fx === 'slide' ? t.bars[k + 1]?.[0] : undefined),
                when,
                step,
              );
          });
          head++;
        }
      };
      handle = window.setInterval(tick, 25);
      tick();
    },
  };
}
