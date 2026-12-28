/** Lightweight prefix search for the small local catalogue. No external requests. */
export function queryTerms(value: string) {
  const normalized = value
    .trim()
    .replace(/^урок\s*№?\s*0*(\d+)$/iu, 'урок$1')
    .replace(/^(?:№|[PР])\s*(\d{3,})$/i, 'P$1')
    .replace(/^(?:№\s*|[PР]\s*)?0?(100|[1-9][0-9]?)$/i, (_, n) => 'P' + n.padStart(2, '0'));
  return (
    normalized
      .slice(0, 3200)
      .toLocaleLowerCase('ru-RU')
      .replaceAll('ё', 'е')
      .replace(/(?:нович(?:ок|ка|ку|кам|ков|ки)|начинающ(?:им|ий|ие|ему|их|ая|ей))(?![а-я])/gu, 'нуля')
      .replace(/кабел(?:я|ь|и|ей|ем|ю|ях|ям|ями)(?![а-я])/gu, 'кабель')
      .replace(/комбик(?:а|и|е|ом|ов|у|ами|ах)?(?![а-я])/gu, 'комбик')
      .replace(/медиатор(?:а|ы|е|ом|ов|у|ами|ах)?(?![а-я])/gu, 'медиатор')
      .replace(/педал(?:ь|и|ей|ям|ью|ями|ях)(?![а-я])/gu, 'педаль')
      .replace(/(?:пак(?:и|ами|ом|ет|еты|етов|а)?|набор(?:ы|ов|а|ам|ами)?)(?![а-я])/gu, 'набор')
      .replaceAll('♯', '#')
      .replaceAll('♭', 'b')
      .match(/[a-zа-я0-9#]+/gu) ?? []
  );
}
export function searchable(title: string, text: string, phrases = '') {
  return { title: queryTerms(title), body: queryTerms(text), aliases: queryTerms(phrases) };
}

function wordScore(needle: string, words: string[]) {
  if (words.includes(needle)) return 3;
  if (needle.length <= 1 || /^(?:p|урок)?\d+$/.test(needle)) return 0;
  if (words.some((w) => w.startsWith(needle))) return 2;
  // Match common case endings (гриф / грифе / грифа, ноты / ноту / нот).
  const stem = needle.replace(
    /(ами|ями|ого|ему|ими|ыми|ым|им|ом|ем|ую|ах|ях|ов|ев|ей|ие|ия|ии|ую|ые|ый|ой|а|я|ы|и|е|у|ю|о)$/u,
    '',
  );
  return stem.length >= 3 && words.some((w) => w.startsWith(stem)) ? 1 : 0;
}

export function matchScore(query: string, item: ReturnType<typeof searchable>) {
  const terms = queryTerms(query).filter(
    (term) =>
      ![
        'на',
        'в',
        'во',
        'по',
        'и',
        'из',
        'для',
        'с',
        'к',
        'как',
        'за',
        'об',
        'о',
        'от',
        'это',
        'без',
        'или',
        'со',
      ].includes(term),
  );
  if (!terms.length) return query.trim() === '' ? 1 : 0;
  let score = 0;
  for (const term of terms) {
    const best = Math.max(
      wordScore(term, item.title) * 4,
      wordScore(term, item.aliases) * 3,
      wordScore(term, item.body),
    );
    if (!best) return 0;
    score += best;
  }
  // With equally strong word matches prefer the title that starts with the query.
  // This keeps e.g. «Трезвучия на трёх струнах» above «Два трезвучия …».
  return score + (terms.every((t, i) => t === item.title[i]) ? 1 : 0);
}
