import { afterEach, describe, expect, it, vi } from 'vitest';
import { Session, describeError, micUnavailable, spliceOffset } from '../src/school/tuner/audio';
import { checkFile, MAX_BYTES, mono } from '../src/school/tuner/source';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
function fakeInput() {
  const stop = vi.fn();
  const track = { readyState: 'live', stop, onended: null as null | (() => void) };
  const stream = { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream;
  const close = vi.fn(async () => {});
  const input = { connect: vi.fn(), disconnect: vi.fn() };
  const analyser = { getFloatTimeDomainData: vi.fn(), disconnect: vi.fn(), fftSize: 0 };
  const decode = vi.fn().mockRejectedValue(new DOMException('not a wave', 'EncodingError'));
  class AudioContext {
    state = 'running';
    sampleRate = 48000;
    currentTime = 0;
    resume = async () => {};
    close = close;
    createMediaStreamSource = () => input;
    createAnalyser = () => analyser;
    decodeAudioData = decode;
  }
  const access = vi.fn(async () => stream);
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: access } });
  vi.stubGlobal('AudioContext', AudioContext);
  vi.stubGlobal('window', { AudioContext, isSecureContext: true, setInterval, clearInterval });
  return { access, track, stream, stop, close, input, analyser };
}
describe('Локальные источники', () => {
  it('стыкует перекрывающиеся окна без лишнего или пропущенного блока звука', () => {
    const pcm = Float32Array.from({ length: 6000 }, (_, i) => Math.sin(i * 0.043) + 0.0001 * i);
    const recent = pcm.subarray(1536, 5632);
    const recorded = pcm.slice(0, 4096);
    for (const shift of [-256, -128, -7, 0, 128, 256]) {
      const at = spliceOffset(recorded, recorded.length, recent, 2560 + shift);
      expect(at).toBe(2560);
      expect(recent[at]).toBe(pcm[4096]);
    }
    expect(spliceOffset(recorded, 0, recent, 700)).toBe(700);
  });
  it('подсказывает выход для локальной сети без запроса разрешения', async () => {
    const { access } = fakeInput();
    vi.stubGlobal('window', { isSecureContext: false, clearInterval });
    expect(micUnavailable()).toMatch(/HTTPS/);
    expect(micUnavailable()).toMatch(/localhost/);
    const job = new Session();
    await expect(job.record(vi.fn(), vi.fn(), vi.fn())).rejects.toThrow(/HTTP/);
    expect(access).not.toHaveBeenCalled();
    expect(describeError(new DOMException('', 'NotAllowedError'))).toMatch(/разрешение/);
  });
  it('при поздней выдаче разрешения закрывает и поток, и контекст отменённого запроса', async () => {
    const { stop, stream, access, close } = fakeInput();
    let grant!: (value: MediaStream) => void;
    access.mockReturnValueOnce(
      new Promise((resolve) => {
        grant = resolve;
      }),
    );
    const job = new Session(),
      live = vi.fn(),
      done = vi.fn();
    const pending = job.record(live, vi.fn(), done);
    job.cancel();
    grant(stream);
    await pending;
    expect(stop).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
    expect(live).not.toHaveBeenCalled();
    expect(done).not.toHaveBeenCalled();
  });
  it('при обрыве на входе завершает запись и освобождает узлы ровно один раз', async () => {
    const { input, analyser, stop, close, track } = fakeInput();
    const job = new Session(),
      live = vi.fn(),
      done = vi.fn();
    await job.record(live, vi.fn(), done);
    expect(live).toHaveBeenCalledTimes(1);
    expect(input.connect).toHaveBeenCalledWith(analyser);
    track.onended!();
    job.finish();
    job.cancel();
    expect(done).toHaveBeenCalledTimes(1);
    expect(done.mock.calls[0]![1]).toMatch(/отключён/);
    expect(stop).toHaveBeenCalledTimes(1);
    expect(input.disconnect).toHaveBeenCalledTimes(1);
    expect(analyser.disconnect).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
  });
  it('отсекает неверные файлы и освобождает контекст после ошибки декодирования', async () => {
    const { close } = fakeInput();
    expect(() => checkFile(new File(['a'], 'wrong.txt'))).toThrow(/аудиофайл/);
    expect(() => checkFile({ size: MAX_BYTES + 1, name: 'large.wav' } as File)).toThrow(/8 МБ/);
    const job = new Session();
    await expect(job.decode(new File(['x'], 'broken.wav'))).rejects.toMatchObject({ name: 'EncodingError' });
    job.cancel();
    expect(close).toHaveBeenCalledTimes(1);
  });
  it('не уничтожает стерео противофазой и ограничивает длительность', () => {
    const left = new Float32Array(44100).fill(0.25),
      right = new Float32Array(44100).fill(-0.25);
    const fake = (duration: number) =>
      ({
        duration,
        sampleRate: 44100,
        numberOfChannels: 2,
        getChannelData: (i: number) => (i ? right : left),
      }) as AudioBuffer;
    const audio = mono(fake(1));
    expect(audio.pcm[0]).toBe(0.25);
    left.fill(0);
    expect(audio.pcm[1]).toBe(0.25);
    expect(mono(fake(1)).pcm[0]).toBe(-0.25);
    expect(() => mono(fake(0.1))).toThrow(/0,45/);
    expect(() => mono(fake(31))).toThrow(/30/);
  });
});
