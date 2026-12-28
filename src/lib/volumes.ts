/** Both downloads contain the full text collection. Recorded examples are partitioned by book. */
export function libraryParts(total: number) {
  if (!Number.isInteger(total) || total <= 58 || total > 100)
    throw Error('Проверьте число книг для разделения аудиотеки');
  return (['A', 'B'] as const).map((name, i) => {
    const first = i === 0 ? 1 : 59;
    const last = i === 0 ? 58 : total;
    const label = (n: number) => 'P' + String(n).padStart(2, '0');
    return {
      name,
      key: 'complete-' + name.toLowerCase() + '.zip',
      file: 'DoubleMarker-Complete-' + name + '.zip',
      range: label(first) + '–' + label(last),
      includes(id: string) {
        const n = Number(id.slice(1));
        return /^p(?:\d{2}|100)$/i.test(id) && n >= first && n <= last;
      },
    };
  });
}
export type LibraryPart = ReturnType<typeof libraryParts>[number];
