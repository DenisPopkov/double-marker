// Cyrillic word boundaries keep the name «Скорость и синхронизация» distinct
// from a placeholder «Скоро». Match the same wording in the build and the DOM.
export function announcement(text: string) {
  return /ожидается к выпуску|(?<!\p{L})(?:скоро|готовится)(?!\p{L})|в разработке/iu.test(
    text.replace(/\s+/gu, ' '),
  );
}

/**
 * Look for literal (already normalized) manuscript fragments in one pass.
 * The index selects candidates only. A hit always requires a full string comparison.
 * This keeps the negative scan linear for a growing collection of books.
 */
export function fragmentIndex(chunks: string[]) {
  const prefixLength = 6;
  const buckets = new Map<number, string[]>();
  const small: string[] = [];
  function prefix(source: string, start: number) {
    let hash = 0;
    for (let j = start; j < start + prefixLength; j++) hash = (Math.imul(31, hash) + source.charCodeAt(j)) | 0;
    return hash;
  }
  for (const chunk of new Set(chunks)) {
    if (!chunk) throw Error('Обнаружен пустой проверочный фрагмент');
    if (chunk.length < prefixLength) small.push(chunk);
    else {
      const h = prefix(chunk, 0);
      const list = buckets.get(h);
      if (list) list.push(chunk);
      else buckets.set(h, [chunk]);
    }
  }
  return (source: string): string | undefined => {
    for (const piece of small) if (source.includes(piece)) return piece;
    for (let start = 0; start <= source.length - prefixLength; start++) {
      const bucket = buckets.get(prefix(source, start));
      if (bucket) for (const piece of bucket) if (source.startsWith(piece, start)) return piece;
    }
    return undefined;
  };
}

// Run this before discarding punctuation in extracted PDF text. A currency
// symbol or a purchase prompt must not leak from a previous release. Advice
// about choosing a guitar, strings or effects remains ordinary lesson text.
const commerce = [
  /₽|\d\s*(?:руб(?:л(?:я|ей|ь))?\.?)(?!\p{L})|\d\s+RUB(?!\p{L})/iu,
  /купить книгу|оплатить|перейти к оплате|после покупки книги|доступ после покупки|вернуть покупк|сумма заказа|демооплата/iu,
  /корзин[ауеы]|платн(?:ая|ый) доступ|разблокировать(?=$|\s*(?:<|[»!]|за \d|книг|глав|урок|курс|доступ|издани|полную|весь|материал))|оформить заказ|восстановить покупк|имитация оплаты|мои покупки|промокод|добавить в заказ|после оплаты|подарочн(?:ая|ый) (?:карта|сертификат)/iu,
  /priceCurrency|["']offers["']\s*:|["']@type["']\s*:\s*["'](?:Offer|AggregateOffer|BuyAction)["']|isAccessibleForFree["']?\s*:\s*false/iu,
  /\/api\/(?:orders|purchases|access|quote|catalog|library|events)\b|\/(?:cart|mock|checkout|shop|order|gift|newsletter)\//iu,
];
export function checkFreeText(text: string, file: string) {
  const normalized = text.replace(/\s+/gu, ' ');
  for (const rule of commerce) {
    const match = normalized.match(rule);
    if (match) throw Error('Устаревшая ссылка или текст в ' + file + ' (' + match[0] + ')');
  }
}
