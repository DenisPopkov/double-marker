import { api, problem } from '../../lib/api';
import type { Chapter, Answer } from '../../academy/model';
import type { Step } from './model';
import { useEffect, useState } from 'react';

export type Content = { chapter: Chapter; answer?: Answer };
type Cache = Record<string, Content>;
export const code = (s: Pick<Step, 'book' | 'chapter'>) => s.book + '.' + s.chapter;
export function useContent(steps: Step[], keys: boolean) {
  const [state, set] = useState<Cache>({});
  const [message, tell] = useState('');
  const [retry, again] = useState(0);
  const request = steps.map((s) => code(s) + (keys ? '.' + s.quiz : '')).join(',');
  useEffect(() => {
    const signal = new AbortController();
    const todo = [...new Map(steps.map((s) => [code(s) + (keys ? '.' + s.quiz : ''), s] as const))];
    tell('');
    async function runner() {
      for (;;) {
        const entry = todo.shift();
        if (!entry || signal.signal.aborted) return;
        const [id, s] = entry;
        if (state[id]) continue;
        const url = `/api/editions/${s.book}/chapters/${s.chapter}` as const;
        const chapter = state[code(s)]?.chapter ?? (await api<Chapter>(url, undefined, signal.signal));
        if (signal.signal.aborted) return;
        const answer =
          keys && s.quiz
            ? await api<Answer>(`${url}/answers/${s.quiz}`, { reveal: true }, signal.signal)
            : undefined;
        if (signal.signal.aborted) return;
        set((cache) => ({ ...cache, [code(s)]: { chapter }, [id]: { chapter, answer } }));
      }
    }
    void Promise.all([runner(), runner(), runner()]).catch((e) => {
      if (signal.signal.aborted) return;
      signal.abort();
      tell(problem(e));
    });
    return () => signal.abort();
  }, [request, retry]);
  const data = steps.map((s) => state[code(s) + (keys ? '.' + s.quiz : '')] as Content | undefined);
  return { data, message, pending: data.filter((v) => !v).length, reload: () => again((v) => v + 1) };
}
