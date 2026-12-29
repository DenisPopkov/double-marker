import { publicBase, studyFetch } from './host';
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export const problem = (error: unknown) =>
  error instanceof ApiError
    ? error.message
    : 'Не удалось связаться с библиотекой. Проверьте соединение и повторите попытку.';

export async function api<T>(path: `/api/${string}`, body?: unknown, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  // The first free-form question on Pages may need the full local index.
  // A new query, clearing the input or leaving the page still cancels it.
  const coldSearch = publicBase && (path === '/api/school/find' || path === '/api/school/coach');
  const timer = window.setTimeout(() => controller.abort(), coldSearch ? 60_000 : 25_000);
  const abort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener('abort', abort, { once: true });
  try {
    const response = await studyFetch(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers:
        body === undefined
          ? { Accept: 'application/json' }
          : { Accept: 'application/json', 'Content-Type': 'application/json' },
      credentials: 'omit',
      mode: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      // WebKit sends Origin: null for same-origin POSTs with no-referrer. Send only
      // the origin, never the page's path, query string or fragment.
      referrerPolicy: 'strict-origin',
      signal: controller.signal,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || data === null) {
      const result = data as { error?: string; code?: string } | null;
      let message = 'Библиотека временно недоступна. Попробуйте ещё раз чуть позже.';
      if (response.status === 429) message = 'Слишком много запросов. Подождите минуту и повторите попытку.';
      else if (response.status < 500 && typeof result?.error === 'string') message = result.error;
      throw new ApiError(response.status, result?.code || 'UNAVAILABLE', message);
    }
    return data as T;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}
