import { note, pitch } from '../../academy/model';
import type { Chart } from '../../score/model';

export const desks = ['flute', 'clarinet', 'horn', 'violin', 'guitar', 'cello'] as const;
export type Desk = (typeof desks)[number];
export const leads: Desk[] = ['guitar', 'clarinet', 'violin', 'flute', 'flute', 'violin', 'clarinet', 'guitar'];
export const players: Record<Desk, { name: string; short: string; shift: number; program: number }> = {
  flute: { name: 'Флейта', short: 'Фл.', shift: 0, program: 74 },
  clarinet: { name: 'Кларнет B♭', short: 'Кл.', shift: 2, program: 72 },
  horn: { name: 'Валторна F', short: 'Вал.', shift: 7, program: 61 },
  violin: { name: 'Скрипка', short: 'Скр.', shift: 0, program: 41 },
  guitar: { name: 'Гитара', short: 'Гит.', shift: 12, program: 25 },
  cello: { name: 'Виолончель', short: 'Вч.', shift: 0, program: 43 },
};
export const title = 'Трамвай на мосту',
  seconds = 20,
  unit = 60 / 96 / 4;
export type VoiceNote = { at: number; length: number; pitch: number; accent?: boolean };
export type Lines = Record<Desk, VoiceNote[][]>;
export function assemble(score: Chart): Lines {
  if (
    score.tempo !== 96 ||
    score.meter !== '4/4' ||
    score.tracks.length !== 2 ||
    score.tracks.some((t) => t.bars.length !== 8)
  )
    throw Error('Нужны восемь тактов этюда из P91');
  const voices = Object.fromEntries(
    desks.map((k) => [k, Array.from({ length: 8 }, () => [] as VoiceNote[])]),
  ) as Lines;
  for (const [i, t] of score.tracks.entries())
    t.bars.forEach((bar, b) => {
      const desk = i ? 'cello' : leads[b];
      const lift = !i && b === 4 ? 12 : 0;
      for (const cell of bar) {
        const [s, f] = cell.fingers[0];
        if (cell.fingers.length !== 1 || cell.at % 2 || ![2, 4, 8].includes(cell.len))
          throw Error('Проверьте редукцию P91');
        voices[desk][b].push({
          at: cell.at,
          length: cell.len,
          pitch: pitch(s, f, t.tuning) + lift,
          accent: cell.fx === 'accent',
        });
      }
    });
  for (const i of [4, 5, 6])
    voices.horn[i] = [i === 6 ? 50 : 52, i === 6 ? 52 : 50].map((n, j) => ({ at: j * 8, pitch: n, length: 8 }));
  for (const [id, midi] of [
    ['flute', 72],
    ['violin', 64],
    ['horn', 55],
  ] as const)
    voices[id][7].push({ at: 8, length: 8, pitch: midi });
  for (const v of Object.values(voices))
    for (const bar of v)
      bar.reduce((last, n) => {
        if (n.at < last || n.at + n.length > 16) throw Error('Фразы пересекаются');
        return n.at + n.length;
      }, 0);
  return voices;
}
export function named(n: number, d: Desk, written: boolean) {
  return note(n + (written ? players[d].shift : 0));
}
export const prompt = [
  'Выключите гитару и возьмите на себя первый такт. Кларнет ответит на отметке 2,5 с. Сравните первую ноту кларнета в двух режимах записи.',
  'Перейдите к пятому такту. Уберите валторну, затем верните её. Найдите у флейты начало первой фразы на октаву выше.',
  'Включите такт 8. С третьей доли вместе звучат пять инструментов. Выключите флейту и сравните, как теперь слышно гитару.',
];
