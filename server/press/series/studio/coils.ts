import { draw, dot, path, label, linePlot, type PlateMaker } from './plots';
import { cards } from './memory';
import { circuit, network, controls, pickupResponse, type PickupControl } from '../../../../src/music/pickup';
function response(mode: PickupControl) {
  const digits = controls[mode],
    unit = mode === 'pico' ? 'пФ' : mode === 'kilo' ? 'кОм' : 'Гн';
  const d = draw(
    'Частотная характеристика учебного контура при 24 кГц. Слева направо от нуля до 8 кГц. Уровень дан в децибелах, без общего уменьшения громкости файла. ',
  );
  const x = (hz: number) => 54 + hz * 0.051;
  const y = (db: number) => Math.round(51 - 2.45 * db);
  for (const i of [0, 2, 4, 6, 8]) {
    const a = x(i * 1000);
    path(d, 'M' + a + ' 18v110', 5, 6, 1.3);
    label(d, a, 148, i === 8 ? '8 кГц' : String(i));
  }
  for (const i of [10, 0, -10]) {
    path(d, 'M54 ' + y(i) + 'h408', i === 0 ? 0 : 5, 6, 1.1);
    label(d, 24, y(i) + 5, String(i).replace('-', '−'));
  }
  const positions: number[] = [];
  digits.forEach((value, j) => {
    const labelText = String(value).replace('.', ',') + ' ' + unit;
    const co = circuit(network(mode, value), 24000),
      db = (hz: number) => 20 * Math.log10(pickupResponse(co, hz));
    const peak = Array.from({ length: 801 }, (_, n) => n * 10).reduce((a, b) => (db(b) > db(a) ? b : a));
    d.alt +=
      labelText + ' — максимум около ' + peak + ' Гц, ' + db(peak).toFixed(1).replace('.', ',') + ' дБ. ';
    const c = [1, 2, 0][j];
    linePlot(d, 54, 0, 408, (t) => y(db(t * 8000)), c, 128);
    const px = Math.round(x(peak)),
      py = y(db(peak));
    dot(d, px, py, 4, c, 7);
    let lx = px - 4,
      ly = py - 13;
    if (positions.some((x) => Math.abs(x - lx) < 26)) {
      lx += 34;
      ly += 23;
    }
    if (ly < 16) {
      ly = py + 21;
      lx += 9;
    }
    if (mode === 'kilo' && j === 2) ly = 22;
    positions.push(lx);
    label(d, lx, ly, String(j + 1), c);
    label(d, 566, 40 + 36 * j, String(j + 1) + ' · ' + labelText, c);
  });
  return d;
}
const plans: Record<number, string[][]> = {
  6: [
    ['Split', 'Tap', 'Push-pull'],
    ['Одна из пары', 'Часть обмотки', 'Переключатель'],
  ],
  14: [
    ['Гитара', 'Перегруз', 'Выход'],
    ['Входной уровень', 'Форма волны', 'Громкость'],
  ],
  15: [
    ['Подключили', 'Играем', 'Убрали кабель'],
    ['Питание есть', 'Сигнал идёт', 'Экономим заряд'],
  ],
  16: [
    ['Струна', 'Порожек', 'Датчик', 'Вход'],
    ['Колебание', 'Усилие', 'Напряжение', 'Согласование'],
  ],
  17: [
    ['Гитара', 'Кабель', 'Усилитель'],
    ['Другое положение', 'Заведомо целый', 'Чистый канал'],
  ],
};
export const coils: PlateMaker = (k, a, b) => {
  if (k === 9 || k === 11) return response('henries');
  if (k === 12) return response('kilo');
  if (k === 13) return response('pico');
  if (plans[k]) return cards(plans[k]);
  if (k === 7 || k === 5 || k === 8) {
    const same = k === 8;
    const d = draw(
      same
        ? 'Эквивалентный путь. Слева два сопротивления подряд на одной линии. Справа между двумя точками две параллельные ветви.'
        : k === 5
          ? 'Для колебания струны волны складываются. Равные противоположные вклады внешней помехи в сумме дают ноль.'
          : 'Две одинаковые волны с углами ноль, сто десять и сто шестьдесят пять градусов. Ниже показана их полусумма.',
    );
    if (same) {
      const r = (x: number, y: number) => path(d, 'M' + x + ' ' + y + 'h72v24h-72Z', 1, 3);
      label(d, 162, 29, 'Подряд');
      label(d, 490, 29, 'Две ветви');
      path(d, 'M30 84h255M362 84h42v-32h160v64h-160v-32M564 84h66');
      r(63, 72);
      r(180, 72);
      r(448, 40);
      r(448, 104);
      for (const i of [30, 285, 362, 630]) dot(d, i, 84, 4, 0, 7);
      label(d, 162, 139, '4 + 4 = 8 кОм');
      label(d, 491, 151, '4 ÷ 2 = 2 кОм');
      return d;
    }
    const shifts = k === 7 ? [0, 110, 165] : [0, 180],
      step = 624 / shifts.length;
    shifts.forEach((v, i) => {
      const left = 32 + i * step,
        w = step - 26;
      label(d, left + w / 2, 22, k === 7 ? v + '°' : i ? 'Общая помеха' : 'Струна');
      for (const [y, c, phase] of [
        [49, 1, 0],
        [87, 2, (v * Math.PI) / 180],
        [131, 0, 0],
      ]) {
        path(d, 'M' + left + ' ' + y + 'h' + w, 5);
        linePlot(
          d,
          left,
          y,
          w,
          (t) =>
            -14 *
            (c
              ? Math.sin(4 * Math.PI * t + phase)
              : 0.5 * (Math.sin(4 * Math.PI * t) + Math.sin(4 * Math.PI * t + (v * Math.PI) / 180))),
          c,
        );
      }
    });
    return d;
  }
  if (k === 1 || k === 4 || k === 10) {
    const d = draw(
      k === 10
        ? 'Низ струны и верх полюса задают два конца измеряемого зазора. Справа сравните стороны под первой и шестой струнами.'
        : k === 1
          ? 'Струна над магнитным полюсом. Изменение потока через витки создаёт напряжение на выводах катушки.'
          : 'Под общей крышкой могут быть одна или две катушки. Видимых полюсов в ряду шесть.',
    );
    if (k === 4) {
      for (const i of [0, 1]) {
        label(d, 175 + i * 310, 22, i ? 'Две катушки' : 'Одна катушка');
        for (let j = 0; j <= i; j++) {
          const y = i === 0 ? 90 : 60 + 55 * j,
            x = 47 + 310 * i;
          path(d, 'M' + x + ' ' + (y - 21) + 'h254v42h-254Z', j ? 2 : 1, 3 + j);
          for (let p = 0; p < 6; p++) dot(d, x + 22 + 42 * p, y, 10, 0, 7);
        }
      }
      return d;
    }
    path(d, 'M35 28h586', 0, 6, 4);
    label(d, 554, 20, 'Струна');
    for (const i of k === 10 ? [0, 1] : [0]) {
      const x = 181 + 308 * i,
        y = 77 - 17 * i;
      path(d, 'M' + (x - 18) + ' ' + y + 'h36v68h-36Z', 1, 3);
      for (let j = 0; j < 5; j++) path(d, 'M' + (x - 61) + ' ' + (y + 12 + 10 * j) + 'h122v7h-122Z', 2, 4, 1.4);
      if (k === 10) {
        path(d, 'M' + (x - 32) + ' ' + y + 'h-62v-' + (y - 31) + 'h62', 0, 6, 1.4);
        label(d, x + 43, 59, i ? '1-я' : '6-я');
      }
    }
    if (k === 1) {
      path(d, 'M60 28Q180 2 306 28Q180 61 60 28', 1, 6);
      path(d, 'M201 82h75M246 126h30M58 92h62M58 92v52H24M245 136h30v9h-7', 0, 6, 1.4);
      label(d, 418, 86, 'Верх магнитного полюса');
      label(d, 418, 131, 'Витки катушки');
    }
    return d;
  }
  if (k === 2 || k === 3) {
    const d = draw(
      'От подставки слева к грифу справа. У подставки позиция Bridge, затем Middle, дальше Neck. Над струной показано изменение высоты отклонения по длине.',
    );
    path(d, 'M49 30v70M610 30v70M49 58h561', 0, 6, 3);
    linePlot(d, 49, 58, 561, (x) => -42 * Math.sin(Math.PI * x), 1);
    linePlot(d, 49, 58, 561, (x) => -23 * Math.sin(2 * Math.PI * x), 2);
    for (const [j, name] of ['Bridge', 'Middle', 'Neck'].entries()) {
      const x = 90 + j * 111;
      path(d, 'M' + (x - 14) + ' 86h28v30h-28Z', 0, 5);
      label(d, x, 141, name);
    }
    label(d, 503, 137, 'К грифу →');
    return d;
  }
  const voices = [a, b],
    d = draw('Время звучания в тактах А и Б. Цифры обозначают струны. Пустые интервалы — паузы. ');
  voices.forEach((score, i) => {
    const row = i ? 'Б' : 'А';
    let time = 0;
    const y = 29 + 71 * i;
    label(d, 31, y + 17, row);
    d.alt += row + '. ';
    for (const [str, , len] of score.beats) {
      const x = 61 + time * 72,
        w = len * 72 - 4;
      d.alt +=
        (str ? 'струна ' + str : 'пауза') +
        ' на ' +
        (['', 'одну восьмую', 'две восьмые', 'три восьмые', 'четыре восьмые'][len] ?? len + ' восьмых') +
        '. ';
      path(d, 'M' + x + ' ' + (y - 12) + 'h' + w + 'v46h-' + w + 'Z', str ? i + 1 : 5, str ? i + 3 : 7);
      label(d, x + w / 2, y + 18, str ? String(str) : '–');
      time += len;
    }
  });
  return d;
};
