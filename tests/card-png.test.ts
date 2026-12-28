import { afterEach, expect, it, vi } from 'vitest';
import { cardPng } from '../src/lib/card-png';

function drawing() {
  vi.useFakeTimers();
  const toDataURL = vi.fn(() => 'data:image/png;base64,iVBORw0KGgo=');
  let callback: BlobCallback;
  const canvas = {
    toDataURL,
    toBlob(cb: BlobCallback) {
      callback = cb;
    },
  };
  return { canvas, toDataURL, finish: (blob: Blob | null) => callback(blob) };
}
afterEach(() => vi.useRealTimers());

it('PNG · если браузер успел, повторное кодирование не нужно', async () => {
  const { canvas, finish, toDataURL } = drawing();
  const output = cardPng(canvas);
  const blob = new Blob(['card'], { type: 'image/png' });
  finish(blob);
  expect(await output).toBe(blob);
  expect(vi.getTimerCount()).toBe(0);
  vi.advanceTimersByTime(9000);
  expect(toDataURL).not.toHaveBeenCalled();
});

it('PNG · при занятом браузере готов один файл, позднее завершение его не меняет', async () => {
  const { canvas, finish, toDataURL } = drawing();
  const received = vi.fn();
  const output = cardPng(canvas);
  void output.then(received);
  vi.advanceTimersByTime(900);
  const png = await output;
  expect(png.type).toBe('image/png');
  expect([...new Uint8Array(await png.arrayBuffer())]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  finish(new Blob(['late']));
  await Promise.resolve();
  expect(toDataURL).toHaveBeenCalledOnce();
  expect(received).toHaveBeenCalledOnce();
  expect(received).toHaveBeenCalledWith(png);
});

it('PNG · пустой ответ вызывает немедленную повторную попытку, непригодный результат отклоняется', async () => {
  const { canvas, finish, toDataURL } = drawing();
  toDataURL.mockReturnValueOnce('data:,');
  const output = cardPng(canvas);
  finish(null);
  await expect(output).rejects.toThrow('Не удалось создать PNG');
  expect(vi.getTimerCount()).toBe(0);
});
