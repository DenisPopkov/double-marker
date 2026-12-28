import { afterEach, describe, expect, it, vi } from 'vitest';
import { frequency } from '../src/music/guitar';
import {
  finishIntro,
  introKey,
  openStrings,
  readIntro,
  saveIntro,
  stages,
  twoNotes,
} from '../src/school/intro-state';

afterEach(() => vi.unstubAllGlobals());

describe('P01 · Первые 15 минут с гитарой', () => {
  it('шесть шагов, стандартный строй и унисон в двух тембрах', () => {
    expect(stages.reduce((sum, s) => sum + s.minutes, 0)).toBe(15);
    expect(openStrings.map((s) => [s.string, s.pitch, s.name])).toEqual([
      [6, 'E2', 'ми'],
      [5, 'A2', 'ля'],
      [4, 'D3', 'ре'],
      [3, 'G3', 'соль'],
      [2, 'B3', 'си'],
      [1, 'E4', 'ми'],
    ]);
    expect(openStrings.map((s) => s.tone.midi)).toEqual([40, 45, 50, 55, 59, 64]);
    expect(twoNotes.map((s) => frequency(s.midi))).toEqual([110, 110]);
    expect(twoNotes[0].colour).not.toBe(twoNotes[1].colour);
  });

  it('пройденное на слух отличается от игры, а повтор без гитары сохраняет практический результат', () => {
    vi.stubGlobal('localStorage', undefined);
    const first = finishIntro({ ...readIntro(), instrument: 'none', step: 5, heard: [6] });
    expect(first).toMatchObject({ done: true, completedWith: 'none', step: 0, heard: [] });
    const next = finishIntro({ ...first, instrument: 'electric' });
    expect(next.completedWith).toBe('electric');
    expect(finishIntro({ ...next, instrument: 'none' }).completedWith).toBe('electric');
  });

  it('хранит шаги независимо от основного прогресса книги и оповещает календарь', () => {
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => values.get(k),
      setItem: (k: string, v: string) => values.set(k, v),
    });
    const subscriber = vi.fn();
    vi.stubGlobal('window', { dispatchEvent: subscriber });
    const data = { ...readIntro(), left: true, step: 3, heard: [1, 2] };
    expect(saveIntro(data)).toBe(true);
    expect([...values.keys()]).toEqual([introKey]);
    expect(readIntro()).toEqual({ ...data, heard: [2, 1] });
    expect(subscriber).toHaveBeenCalledOnce();
    expect(subscriber.mock.calls[0][0].type).toBe('dm:intro');
    expect(subscriber.mock.calls[0][0].detail).toEqual(data);
  });

  it('отбрасывает повреждённые записи, неизвестные варианты и дубли номеров струн', () => {
    const getItem = vi.fn<() => string | null>(() => null);
    vi.stubGlobal('localStorage', { getItem });
    const initial = readIntro();
    for (const s of [
      '',
      'null',
      '[]',
      '1',
      '{',
      '{"done":true,"completedWith":"__proto__","instrument":"constructor","step":6,"left":1}',
    ]) {
      getItem.mockReturnValueOnce(s);
      expect(readIntro()).toEqual(initial);
    }
    getItem.mockReturnValueOnce('{"heard":[0,1,3,3,7,"6"],"step":-1}');
    expect(readIntro()).toEqual({ ...initial, heard: [3, 1] });
  });

  it('работает без разрешения на локальное хранение', () => {
    const fail = () => {
      throw Error('blocked');
    };
    vi.stubGlobal('localStorage', { getItem: fail, setItem: fail });
    expect(readIntro()).toMatchObject({ done: false, step: 0, heard: [] });
    expect(saveIntro(readIntro())).toBe(false);
  });
});
