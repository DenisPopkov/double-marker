import type { Fieldwork } from './field';
import { processors } from './processors';
import { pedals } from './pedals';
import { amps } from './amps';
import { cables } from './cables';
import { harmony } from './harmony';
import { notes } from './notes';
import { rhythm } from './rhythm';
import { hands } from './hands';
import { guitars } from './guitars';
import { sound } from './sound';

export const studies: Fieldwork[] = [
  ...guitars,
  ...hands,
  ...rhythm,
  ...notes,
  ...harmony,
  ...cables,
  ...amps,
  ...pedals,
  ...processors,
  ...sound,
];
const fields = new Map(studies.map((s) => [s.id, s]));
export function studyFor(id: string, bothHands = false) {
  const study = fields.get(id);
  if (!study) throw new Error('Не найден дополнительный разбор ' + id);
  // The standard PDF follows the printed second edition. Online and left-handed
  // copies use positions on the instrument as reference points instead.
  if (!bothHands) return study;
  const page = structuredClone(study);
  switch (id) {
    case 'guitars-01':
      page.actions[0] =
        'Нарисуйте горизонтальную линию. Со стороны грифа отметьте колок и верхний порожек. У корпуса укажите седло и крепление струны.';
      break;
    case 'guitars-02':
      page.actions[1] =
        'Запишите под каждым столбцом адрес в виде «струна/лад». Проговорите, в каком щипке рука на грифе свободна.';
      break;
    case 'hands-02':
      page.cases[0][1] =
        'Корпус можно опереть на бедро со стороны играющей у подставки руки. Лёгкий контакт предплечья с краем удерживает корпус от поворота. Если гриф опускается, проверьте сначала, где лежит выемка и насколько скользит одежда.';
      break;
    case 'hands-06':
      page.point =
        'У руки, которая щиплет струну, большой палец обозначают p, указательный — i. В этом упражнении буквы p и i задают исполнителя щипка. Звучащая струна указана отдельно.';
      break;
    case 'notes-06':
      page.actions[0] =
        'Поставьте на бумаге отметку 2. В сторону корпуса отложите четыре промежутка и подпишите лады до шестого включительно. Обведите место, до которого три шага.';
      break;
    case 'sound-08':
      page.actions[0] =
        'Проведите отрезок длиной 16 см. У грифа отметьте верхний порожек, на другом конце — подставку. Подпишите открытую ноту E2.';
      page.actions[1] =
        'Разделите отрезок пополам. Отметьте двенадцатый лад и подпишите звучащую часть от лада до подставки. Проверьте длину линейкой.';
      page.why =
        'После первого деления до подставки остаётся 8 см, после второго — 4 см. Их нужно вычесть из полной длины 16 см. На 8 см находится E3, на 12 см E4. Сам инструмент может иметь меньше ладов.';
      break;
  }
  return page;
}
