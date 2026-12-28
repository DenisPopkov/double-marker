import { grooves, kitNames, slotCount } from '../../../../src/school/pocket/section';
import { page } from '../author';
import { draw, dot, path, label, card, timeline, type PlateMaker } from './plots';
import { accompaniment, accompanimentPatterns } from './ensemble';
import { take, type Score, rounded } from './score';
import { note, type Tone, type Clip } from '../../../../src/academy/model';
export function low(a: Score, code: string): Tone[] {
  return accompaniment(a, code).voices.map(([ns, len]) => {
    if (ns.length > 1 || ns.some((n) => n < 40)) throw Error('Струна баса');
    return [ns.map((n) => n - 12), len, 0.78];
  });
}
export function starts(events: Tone[]) {
  let at = 1;
  return events.flatMap(([ns, len]) => {
    const t = at;
    at += len * 2;
    return ns.length ? [t] : [];
  });
}
export const pocket: PlateMaker = (k, a, _b, code) => {
  const slots = slotCount(k),
    voices = low(a, code!);
  if (slots !== a.ticks * 2) throw Error('Сетка ударных ' + k);
  const rows = [...grooves[k - 1], starts(voices), starts(a.voices)];
  const names = [...kitNames, 'Бас', 'Гитара А'];
  const d = draw(
    'Атаки по шестнадцатым. ' + rows.map((r, j) => names[j] + ': ' + r.join(', ')).join('. ') + '.',
  );
  const dx = 560 / slots;
  for (let i = 1; i <= slots; i++) {
    const x = 94 + (i - 0.5) * dx;
    const main = k === 13 ? (i - 1) % 6 === 0 : (i - 1) % 4 === 0 && i <= (k === 15 ? 9 : 13);
    path(d, 'M' + (x - dx / 2) + ' 28v125', main ? 0 : 8, 6, main ? 2 : 1);
    label(d, x, 15 + 5, String(i), main ? 2 : 0);
  }
  path(d, 'M654 28v125', 8, 6, 1);
  rows.forEach((row, i) => {
    const y = 40 + i * 25;
    label(d, 46, y, names[i], i === 3 ? 2 : i === 4 ? 1 : 0);
    path(d, 'M94 ' + y + 'h560', 8, 6, 1);
    row.forEach((s) =>
      dot(d, 94 + (s - 0.5) * dx, y, 7.2, i === 3 ? 2 : i === 4 ? 1 : 0, i === 3 ? 4 : i === 4 ? 3 : 0),
    );
  });
  return d;
};
export function rhythmLesson(chapter: number, a: Score, b: Score, code: string, study: string, cue: string) {
  const bass = low(a, code);
  const slots = grooves[chapter - 1];
  const attach = (t: Clip, isolated = false): Clip => ({ ...t, rhythmSection: { chapter, isolated } });
  const grid = (ns: number[]) => ns.join(', ');
  const meet = (r: number[], v: number[]) => r.filter((x) => v.includes(x));
  const br = starts(bass),
    ask = starts(b.voices),
    common = meet(br, ask);
  const compare = chapter % 3;
  const buddies = compare === 0 ? slots[1] : compare === 1 ? br : slots[0];
  const what = ['малым барабаном', 'басом', 'бочкой'][compare];
  const shared = meet(ask, buddies);
  const time = rounded((30 * a.ticks) / a.bpm, 2);
  const line = bass
    .map(([ns, l]) => (ns.length ? note(ns[0]) : 'пауза') + ' × ' + String(l).replace('.', ','))
    .join(' / ');
  const table = card(
    'Клетки входа · по шестнадцатым',
    'Партия|Атаки;Гитара Б|' + grid(ask) + ';Бас|' + grid(br) + ';Вместе|' + (grid(common) || 'Нет общих атак'),
    timeline(b, bass, 'Бас', 'rhythm', true, 'Б'),
  );
  const intro =
    'B06 разделяет бас и барабаны. В B07 и B08 первая партия — гитара, вторая — вся ритм-секция. В B09 после А сыграйте Б самостоятельно. Смена такта через ' +
    time +
    ' с.';
  const entry = page(
    'Трио',
    'С группой · ' + study,
    intro,
    table,
    'Длина басовых звуков в восьмых. ' +
      line +
      '. На полоске показаны гитара Б и бас. В редакторе открываются обе струнные партии. Сравните с ударными в записях.',
    cue + ' В каких клетках гитара Б вступает одновременно с ' + what + '?',
    'Атаки ' +
      ['малого барабана', 'баса', 'бочки'][compare] +
      ' по сетке шестнадцатых — ' +
      grid(buddies) +
      '. ' +
      (shared.length
        ? (shared.length === 1 ? 'Совпадение в клетке ' : 'Совпадения в клетках ') + grid(shared) + '.'
        : 'У гитары Б нет совпадений с этой партией.') +
      ' Считайте с начала такта, включая паузы.',
    [
      attach(take(a, 'Бас и барабаны', bass, a.bpm, [[[], a.ticks]]), true),
      attach(take(a, 'Трио с мотивом', a.voices, a.bpm, bass)),
      attach(take(b, 'Трио с ответом', b.voices, b.bpm, bass)),
      attach(take(a, 'Ответьте ритм-секции', [...a.voices, [[], a.ticks]], a.bpm, [...bass, ...bass])),
    ],
  );
  accompanimentPatterns.set(entry, code);
  return entry;
}
