import type { Task } from './router';

type RequestData = { id: number; path: string; method: string; body?: string };

/** The same message protocol connects both the static site and the self-contained course player. */
export function serveRequests(handle: Task) {
  async function serve({ path, method, body }: RequestData) {
    const url = new URL(path, location.origin);
    if (url.origin !== location.origin) throw Error('Неверный адрес');
    return handle({ url, method, body });
  }
  self.onmessage = ({ data }: MessageEvent<RequestData>) => {
    void serve(data)
      .then(({ status, type, value }) => {
        const payload = value instanceof Uint8Array ? new Uint8Array(value).buffer : JSON.stringify(value);
        self.postMessage(
          { id: data.id, status, type, payload },
          { transfer: typeof payload === 'string' ? [] : [payload] },
        );
      })
      .catch(() => {
        self.postMessage({
          id: data.id,
          status: 500,
          type: 'application/json',
          payload: JSON.stringify({ code: 'worker', error: 'Не удалось подготовить упражнение.' }),
        });
      });
  };
}
