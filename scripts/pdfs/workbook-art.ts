import { parts, plugs } from '../../src/components/learn/Drawings';
import { photos, tuningExamples, cableExamples } from '../../src/data/lesson-photos';
import { diagrams, octavePairs } from '../../src/data/study-diagrams';
import { labVisuals } from '../../src/data/lab-plates';
import { OPEN_MIDI, formatNote } from '../../src/music/guitar';
import { basics } from '../../server/school/textbook-basics';

// Each lesson needs an aid that works on paper, including the ones that use
// an interactive tool online. Keep the source independent of PDF rendering.
export function workbookArt(id: string) {
  const diagram = diagrams[id] ?? octavePairs(id) ?? labVisuals[id];
  if (diagram) return { kind: 'diagram' as const, diagram, text: [diagram.title, diagram.legend] };
  if (id === 'guitars-01') return { kind: 'parts' as const, text: parts.map((p) => p.label) };
  if (id === 'hands-07')
    return {
      kind: 'finger' as const,
      title: 'Прижатие струны',
      legend:
        'Поставьте палец рядом с металлической полоской, чуть ближе к головке грифа. Струна должна коснуться металла.',
    };
  if (id === 'sound-07')
    return {
      kind: 'winding' as const,
      title: 'Струна с обмоткой',
      legend: 'Слева показана готовая струна. Справа часть обмотки условно снята, чтобы показать сердечник.',
    };
  if (cableExamples.includes(id))
    return {
      kind: 'plugs' as const,
      title: id === 'cables-08' ? 'Что передаёт TRS' : 'Штекеры 6,35 мм',
      legend:
        id === 'cables-08'
          ? 'Две полоски означают три контакта. Проверьте подпись у гнезда. Phones обычно передаёт левый и правый каналы, Balanced Out может передавать один балансный сигнал.'
          : 'На штекере TS одна изолирующая полоска, на TRS две. По форме штекера нельзя определить назначение кабеля.',
      details: plugs.map(([name]) => name),
    };
  if (tuningExamples.includes(id))
    return {
      kind: 'tuning' as const,
      title: 'Стандартный строй',
      legend:
        id === 'notes-02'
          ? 'Сначала сверьте номер струны и букву на тюнере. Затем добейтесь, чтобы стрелка указывала на середину шкалы.'
          : id === 'sound-09'
            ? 'Сыграйте открытую струну и проверьте высоту по тюнеру. Одинаковая буква E на двух крайних струнах обозначает ми в разных октавах.'
            : 'Струны от толстой до тонкой. Число возле буквы означает октаву.',
      details: [...OPEN_MIDI].reverse().map((n) => formatNote(n)),
    };
  if (['guitars-04', 'guitars-10', 'hands-01', 'hands-04'].includes(id)) {
    const table = basics[id];
    return { kind: 'table' as const, table, text: [table.name, ...table.cols, ...table.rows.flat()] };
  }
  const photo = photos[id];
  if (photo) return { kind: 'photo' as const, photo, text: [photo[2]] };
  throw Error('Нет наглядного примера для печати · ' + id);
}

export function workbookArtText(id: string) {
  const art = workbookArt(id);
  return art.text ?? [art.title, art.legend, ...(art.details ?? [])];
}
