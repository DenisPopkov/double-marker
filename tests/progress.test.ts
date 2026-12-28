import { afterEach, describe, expect, it, vi } from 'vitest';
import { flowOrders, lessonFlows, neighbours } from '../src/data/flows';
import {
  continuation,
  lastKey,
  progressKey,
  readProgress,
  recent,
  remember,
  saveProgress,
} from '../src/lib/progress';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Прогресс на устройстве', () => {
  it('запоминает последнее чтение отдельно от выполненных уроков и позволяет снять отметку', () => {
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    });
    expect(readProgress().size).toBe(0);
    expect(recent()).toBeNull();
    const completed = new Set(['sound-01', 'hands-08']);
    expect(saveProgress(completed)).toBe(true);
    remember('notes-04');
    expect(recent()).toBe('notes-04');
    expect(lastKey).not.toBe(progressKey);
    const loaded = readProgress();
    expect(loaded).toEqual(completed);
    loaded.delete('hands-08');
    expect(readProgress()).toEqual(completed);
    expect(saveProgress(loaded)).toBe(true);
    expect([...readProgress()]).toEqual(['sound-01']);
    expect(recent()).toBe('notes-04');
  });
  it('обрабатывает оборванную строку, неверную структуру, посторонние значения и повторы', () => {
    const getItem = vi.fn();
    vi.stubGlobal('localStorage', { getItem });
    for (const data of ['', '[', '{}', '42', 'null']) {
      getItem.mockReturnValueOnce(data);
      expect(readProgress().size).toBe(0);
    }
    getItem.mockReturnValueOnce('["notes-01",false,12,null,"notes-01"]');
    expect([...readProgress()]).toEqual(['notes-01']);
  });
  it('оставляет чтение доступным при запрете доступа к хранилищу', () => {
    const denied = () => {
      throw new Error('storage disabled');
    };
    vi.stubGlobal('localStorage', { getItem: denied, setItem: denied });
    expect(readProgress().size).toBe(0);
    expect(saveProgress(new Set(['notes-01']))).toBe(false);
    expect(recent()).toBeNull();
    expect(() => remember('notes-01')).not.toThrow();
  });
});

describe('Порядок уроков', () => {
  const ids = lessonFlows[0].items.map((l) => l.id);
  it('сверяет переходы всех маршрутов, наборов и тем со страницами уроков', () => {
    expect(new Set(lessonFlows.map((f) => f.key)).size).toBe(lessonFlows.length);
    for (const flow of lessonFlows) {
      const done = new Set<string>();
      for (const [i, lesson] of flow.items.entries()) {
        const key = flow.key;
        const next = flow.items[i + 1];
        const link = neighbours(lesson.id).find((f) => f.key === key)!;
        const bookmark = lesson.id + ':' + key;
        expect(continuation(bookmark, done, ids, flowOrders)?.id).toBe(lesson.id);
        done.add(lesson.id);
        if (!next) {
          expect(link.next).toBeNull();
          continue;
        }
        const via = key === 'all' ? undefined : key;
        expect(continuation(bookmark, done, ids, flowOrders)).toEqual({ id: next.id, via, repeat: false });
        expect(link.next?.href).toBe(next.href + (via ? '?via=' + via : ''));
      }
    }
  });
  it('сохраняет порядок первых шагов, пропускает уже пройденное и возвращается к незавершённым урокам', () => {
    const read = (done: string[]) => continuation('sound-01:start', new Set(done), ids, flowOrders);
    expect(read(['sound-01', 'guitars-01'])).toEqual({ id: 'hands-02', via: 'start', repeat: false });
    expect(read(flowOrders.find((o) => o.key === 'start')!.ids)).toEqual({
      id: 'sound-02',
      via: undefined,
      repeat: false,
    });
    expect(read(ids)).toEqual({ id: 'sound-01', via: 'start', repeat: true });
  });
  it('проверяет имя маршрута и принимает старые закладки', () => {
    const read = (key: string) => continuation(key, new Set(['sound-01']), ids, flowOrders);
    expect(read('sound-01')).toEqual({ id: 'sound-02', via: undefined, repeat: false });
    for (const key of ['cables', 'route-invalid', 'constructor', '//example.org', 'javascript:alert(0)']) {
      expect(read('sound-01:' + key)).toEqual(read('sound-01'));
    }
    expect(read('https://example.org')).toBeNull();
  });
});
