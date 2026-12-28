export type Voice = {
  duration: number;
  offsets: number[][];
  size: number;
};
export type Place = { position: number; rate: number; chapterOnly: boolean };
export const rates = [0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
export const labels = ['Заголовок', 'Введение', 'Объяснение', 'Пример', 'Задание'];
export const passages = ['title', 'intro', 'detail', 'example', 'action'];
export const voiceKey = (id: string) => 'dm.listen.v1.' + id;
export const voicePath = (id: string) => '/api/editions/' + id + '/speech.mp3';
export const releaseAudio = 'https://github.com/DenisPopkov/double-marker/releases/download/voice-100';
export function locationInBook(voice: Voice, milliseconds: number) {
  const clamped = Number.isFinite(milliseconds)
    ? Math.min(voice.duration, Math.max(0, Math.round(milliseconds)))
    : 0;
  let idx = 0,
    part = 0;
  while (idx + 1 < voice.offsets.length && voice.offsets[idx + 1][0] <= clamped) idx++;
  const row = voice.offsets[idx];
  while (part + 1 < row.length && row[part + 1] <= clamped) part++;
  const start = row[0];
  const end = voice.offsets[idx + 1]?.[0] ?? voice.duration;
  return { chapter: idx + 1, part, start, end, at: clamped, row };
}
export function playTime(time: number) {
  const total = Math.floor(Math.max(0, time) / 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  return (
    (total >= 3600 ? Math.floor(total / 3600) + ':' : '') +
    two(Math.floor(total / 60) % 60) +
    ':' +
    two(total % 60)
  );
}
export function restoreVoice(voice: Voice, data: Partial<Place> | null, chapter: number): Place {
  const position = data?.position;
  const saved =
    typeof position === 'number' && Number.isFinite(position) && position >= 0 && position < voice.duration;
  return {
    position: saved ? Math.floor(position) : voice.offsets[chapter - 1][0],
    rate: data && typeof data.rate === 'number' && rates.includes(data.rate) ? data.rate : 1,
    chapterOnly: data?.chapterOnly === true,
  };
}
