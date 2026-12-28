export function fileSize(bytes: number) {
  return bytes < 1000000
    ? Math.round(bytes / 1000) + ' КБ'
    : (bytes / 1000000).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' МБ';
}
