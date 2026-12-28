import { expect, it } from 'vitest';
import { announcement, fragmentIndex } from '../scripts/content-check';
it('Плашки незавершённых изданий ловим отдельно от слова «Скорость»', () => {
  for (const text of ['Скоро', '«СКОРО»', 'в\u00a0разработке', 'ожидается к  выпуску', 'Издание готовится…'])
    expect(announcement(text)).toBe(true);
  for (const text of ['Скорость и синхронизация', 'С какой скоростью играть?', 'Подготовиться к записи'])
    expect(announcement(text)).toBe(false);
});
it('Проверка ищет полные фрагменты, в том числе совпадающие начала и спецсимволы', () => {
  const samples = [
    'ё',
    'Паузу удерживайте',
    'Паузу удерживаешь',
    'гитара+',
    '🎸 три струны',
    'B♭ [7]/D',
    'Q(.*)a?',
    'полоса',
  ];
  const lookup = fragmentIndex(samples);
  for (const p of samples)
    for (const prefix of ['', 'штрих', 'x'.repeat(500)]) expect(lookup(prefix + p)).toEqual(p);
  for (const x of ['', 'Пауза', 'Паузу удерживае', 'гитара', 'Qxxx', 'B♭']) expect(lookup(x)).toBeUndefined();
});
