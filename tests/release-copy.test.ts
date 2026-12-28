import { describe, expect, it } from 'vitest';
import { checkFreeText } from '../scripts/content-check';

describe('Свободная библиотека в текстах, PDF и разметке', () => {
  it('учитывает валюту, неразрывные пробелы и переносы строк при печати', () => {
    for (const text of [
      '0 ₽',
      '1 990 рублей',
      'Оплатить\nзаказ',
      'Восстановить \nпокупки',
      '1 RUB',
      '990 руб.',
      'После оплаты',
      'Разблокировать книгу',
    ]) {
      expect(() => checkFreeText(text, 'p04.pdf · с. 7')).toThrow('p04.pdf · с. 7');
    }
  });
  it('отклоняет старые ссылки, форму заказа и описание предложения для поисковиков', () => {
    for (const markup of [
      '<a href="/shop/">Открыть</a>',
      '<form action="/checkout/"></form>',
      '{"@type": "Offer"}',
      '{"isAccessibleForFree":false}',
      '{"priceCurrency":"RUB"}',
      '/api/orders/confirmed',
    ])
      expect(() => checkFreeText(markup, 'index.html')).toThrow('index.html');
  });
  it('разрешает обсуждать выбор оборудования и измерения в учебных задачах', () => {
    for (const text of [
      'Проверьте гитару до покупки. Цена деления линейки равна 0,5 мм.',
      'На что обратить внимание после покупки кабеля?',
      'Скачать полный PDF · 212 стр.',
      'Восстановить ритм',
      'Чтобы разблокировать седло',
      '{"@type":"Book","isAccessibleForFree":true}',
      '/api/editions/p24/print.pdf',
    ])
      expect(() => checkFreeText(text, 'p24.pdf')).not.toThrow();
  });
});
