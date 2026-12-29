import type { LineDrawing } from '../../academy/model';

// The studio's vector plates may show the instrument, several views side by side,
// or a time axis. Never reverse the order of panels, words or musical events.
const physical = [
  'Гриф сбоку, расстояния',
  'Шарик прижат к нижней опоре',
  'Узел на подставке, вид сбоку',
  'Обычный вал с поперечным',
  'Прямой отрезок струны над прогибом',
  'Высота открытой струны над ладом',
  'Номинальная мензура и поправка',
  'Струны прижаты на последнем ладу',
  'Пьезоэлемент под седлом и внешний',
  'Струна передаёт колебание подставке',
  'Дека с подставкой и отверстием',
  'Один датчик в центре короткого отрезка',
  'Промежутки между ладами уменьшаются',
  'У зажатой струны путь к ладу',
  'От вала слева струна',
  'Ручка соединена с винтовой',
  'Верхний порожек, вид с торца',
  'Палец стоит в ладовом',
  'Схематический разрез вдоль шейки',
  'Гриф уходит пяткой',
  'Вдоль внутреннего края обечайки',
  'За седлом струна проходит',
  'У классической подставки за седлом',
  'Защитная пластина на верхней деке',
  'Вид сверху. Под каждой из шести',
  'Пластина моста поворачивается',
  'Слева головка, затем гриф',
  'Инструмент держится на ремне',
  'При изменении угла локтя',
  'Три звена пальца соединены',
  'При переносе рука на грифе',
  'Чем ближе к нужному ладу',
  'Небольшое движение соседнего пальца',
  'Вид вдоль струн. Кончик',
  'Пятый и восьмой лады соединены',
  'Две соседние струны можно прижать',
  'На общем виде гитары',
  'Расстояния между ладами уменьшаются',
  'Вид сверху на горизонтальный инструмент',
  'Два звукоснимателя у первого макета',
  'Вид вдоль струн, третья',
  'Срез вдоль струн, дека внизу',
  'От подставки слева к грифу',
  'Гитара спереди. Микрофон',
  'Вид на акустическую гитару. Подставка',
];
type Axis = { path: (i: number) => number; label: (i: number) => number; split?: boolean };
const both = (axis: number): Axis => ({ path: () => axis, label: () => axis });
const pair = (a: number, b: number, paths: number, labels: number): Axis => ({
  path: (i) => (i < paths ? a : b),
  label: (i) => (i < labels ? a : b),
});
export function geometry(d: LineDrawing): Axis | undefined {
  const { alt } = d;
  if (alt.startsWith('Аппликатуры сопровождения.')) {
    // Each box consists of five fret lines, six strings and one mark per string.
    const center = (index: number) => d.labels[index * 8][0] + 2;
    return {
      path: (i) => center(Math.floor(i / 17)),
      label: (i) => (i % 8 === 0 ? 0 : center(Math.floor(i / 8))),
    };
  }
  if (alt.startsWith('Струны от шестой к первой. До мажор x32010'))
    return { path: (i) => (i < 13 ? 194 : 498), label: (i) => (i % 4 === 0 ? 0 : i < 4 ? 194 : 498) };
  if (alt.startsWith('Сравнение фиксированной и подвижной')) return pair(151, 504, 4, 2);
  if (alt.startsWith('Положение каподастра и контакт')) return { ...pair(178, 505, 12, 2), split: true };
  if (alt.startsWith('При сдвиге левой границы на треть')) return { path: () => 380, label: () => 0 };
  if (alt.startsWith('Два примера рёбер под верхней декой'))
    return { path: (i) => (i < 2 || i === 4 ? 152 : 487), label: () => 0 };
  if (alt.startsWith('Слева вид сбоку, справа сверху. Показаны')) return pair(155, 495, 4, 1);
  if (alt.startsWith('Чем больше расстояние между линией действия')) return pair(122, 464, 3, 1);
  if (alt.startsWith('Одна и та же условная форма показана спереди')) return pair(225, 0, 4, 1);
  if (alt.startsWith('Вид вдоль струны. Два одинаковых')) return pair(167, 486, 5, 1);
  if (alt.startsWith('Вид сверху на деку. Лежащий вдоль')) return pair(167, 486, 2, 1);
  if (physical.some((prefix) => alt.startsWith(prefix))) return both(330);
}
export const flipPath = (axis: number) => (axis ? 'translate(' + 2 * axis + ' 0) scale(-1 1)' : undefined);
export const flipX = (axis: number, x: number) => (axis ? 2 * axis - x : x);
