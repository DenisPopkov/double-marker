export const strokes = {
  T: 'T · рука у корпуса',
  F: 'F · рука у головки',
  d: 'Медиатор вниз',
  u: 'Медиатор вверх',
  p: 'p · большой палец',
  i: 'i · указательный',
  m: 'm · средний',
  a: 'a · безымянный',
  c: 'c · мизинец',
};
export type Stroke = keyof typeof strokes;
export function annotated(source: string, live: boolean[]): (Stroke | null)[] {
  const signs = source.split(''),
    result = live.map((on) => {
      if (!on) return null;
      const sign = signs.shift();
      if (!sign || !Object.hasOwn(strokes, sign)) throw Error('Неверный штрих ' + source);
      return sign as Stroke;
    });
  if (signs.length) throw Error('Лишние штрихи ' + source + ' для ' + live.filter(Boolean).length + ' атак');
  return result;
}
