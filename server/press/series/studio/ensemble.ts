import { bodyHit } from '../../../../src/music/body';
import { harmonic, tabPoint } from '../../../../src/music/partials';
import { note, fingering, type Tone } from '../../../../src/academy/model';
import { page } from '../author';
import { eighths, pitched, quarterTempo, type Score, tableNote, take, duration, rounded, hz } from './score';
import { card, timeline } from './plots';

export const accompanimentPatterns = new WeakMap<ReturnType<typeof page>, string>();
export const chordVoicings: Record<string, string> = {
  C: 'x32010',
  C7: 'x32310',
  Cmaj: 'x32000',
  Cm: 'x35543',
  D: 'xx0232',
  D7: 'xx0212',
  Dm: 'xx0231',
  Dm7: 'xx0211',
  Dmaj: 'xx0222',
  E: '022100',
  E7: '020100',
  Em: '022000',
  Em7: '020000',
  F: 'xx3211',
  Fmaj: 'xx3210',
  Fm: 'xx3111',
  F7: '131211',
  Fs: '244322',
  Fsm: '244222',
  G: '320003',
  G7: '320001',
  Gm: '355333',
  Gmaj: '320002',
  A: 'x02220',
  Am: 'x02210',
  A7: 'x02020',
  Am7: 'x02010',
  Amaj: 'x02120',
  Bb: 'x13331',
  B: 'x24442',
  B7: 'x21202',
  Bm: 'x24432',
  Bm7: 'x24232',
  Bdim: 'x2323x',
  Bm5: 'x2343x',
  Dm6: 'xx0201',
  Gs: '466544',
  Cs: 'x46664',
  Csm: 'x46654',
  Eb: 'xx1343',
  Esus: '022200',
  Asus: 'x02230',
  Dsus: 'xx0233',
  'Dm7(без5)': 'x535xx',
  'G7(без5)': '3x34xx',
  'Cmaj7(без5)': 'x324xx',
  'C/E': '032010',
  'G/B': 'x20003',
  Dm9: 'x5355x',
  G9: '3x3435',
  Cmaj9: 'x3243x',
  G13: '3x345x',
  C6: '8x798x',
  G7sus4: '3x353x',
  'Cmaj7♯11': 'x3445x',
  'G7♭9': '3x34x4',
  'G7♯9': '3x34x6',
  'G7♭13': '3x344x',
  'Dm7♭5': 'x5656x',
  Cm6: 'x31213',
  'A7♭9': '5x56x6',
  'D♭9': 'x4344x',
  'C♯°7': 'x4535x',
  Fm6: '1x011x',
  Fm9: 'x8688x',
  'B♭13': '6x678x',
  'Dm9(без1)': 'xx355x',
  'G13(без1)': 'xx345x',
  'Cmaj9(без1)': 'xx243x',
  'D–G–C–F': 'xx0011',
  'E–A–D–G': 'xx2233',
  'G7♯11': '3x342x',
  'Em7(без5)': 'x757xx',
  'A7(без5)': '5x56xx',
};
export function accompaniment(a: Score, s: string) {
  const parts = s.trim().split(' ');
  const labels: string[] = [];
  const voices = parts.map((t): Tone => {
    const [id, len] = t.split(':');
    const d = len ? +len : a.ticks / parts.length;
    if (!(d > 0) || !Number.isInteger(4 * d)) throw Error('Значение длительности ' + s);
    if (id === '-') {
      labels.push('тишина');
      return [[], d];
    }
    if (chordVoicings[id] || id.includes('x')) {
      const shape = chordVoicings[id] ?? id;
      if (shape.length !== 6) throw Error('Форма ' + shape);
      labels.push(
        id
          .replace(/maj$/, 'maj7')
          .replace(/sus$/, 'sus4')
          .replace('Bm5', 'Bm7♭5')
          .replace('Fs', 'F♯')
          .replace('Gs', 'G♯')
          .replace('Cs', 'C♯')
          .replace('Bb', 'B♭'),
      );
      return [fingering(shape).flatMap((f, i) => (f === 'x' ? [] : [a.tuning[i] + Number(f)])), d, 0.59];
    }
    if (!/^[1-6][0-9]{1,2}$/.test(id)) throw Error('Неизвестная опора ' + s);
    const string = Number(id[0]),
      fret = +id.slice(1);
    const n = a.tuning[6 - string] + fret;
    if (n < 36 || n > 90 || fret > 24) throw Error('Бас вне диапазона ' + s);
    labels.push(note(n));
    return [[n], d, 0.68];
  });
  if (Math.abs(duration(voices) - a.ticks) > 0.001) throw Error('Длина опоры ' + s);
  return { voices, labels };
}
const point = (s: Score, j: number) => tableNote(pitched(s).at(j)!.b, s.tuning);
const chain = (s: Score) =>
  pitched(s)
    .map(({ m }) => note(m))
    .join(' · ');
const stretch = (a: Score) => rounded((30 * a.ticks) / a.bpm, 2);
const where = (t: number, bpm: number) => rounded((t * 30) / bpm, 2) + ' с';
export function coach(a: Score, b: Score, k: number) {
  const p = pitched(a),
    q = pitched(b),
    start = q[0],
    end = q.at(-1)!;
  const delta = start.m - p.at(-1)!.m;
  const longest = q.reduce((a, b) => (b.len > a.len ? b : a));
  const high = q.reduce((a, b) => (b.m > a.m ? b : a));
  const low = q.reduce((a, b) => (b.m < a.m ? b : a));
  const transitions = q.slice(1).map((e, i) => ({ e, before: q[i], d: Math.abs(e.b[0] - q[i].b[0]) }));
  const jump = transitions.reduce((a, b) => (a.d > b.d ? a : b), { e: start, before: start, d: 0 });
  const intervening = b.voices.slice(jump.before.event + 1, jump.e.event);
  const labels = (s: Score) =>
    s.voices
      .map(
        ([ns, d, v]) =>
          (ns.length ? ((v ?? 1) < 0 ? 'шум' : note(ns[0])) : 'пауза') + '×' + String(d).replace('.', ','),
      )
      .join(' / ');
  const gap = a.ticks - (p.at(-1)!.tick + p.at(-1)!.len) + start.tick;
  const stops = b.voices.filter(([p]) => !p.length).length;
  const sample = q[k % q.length];
  if ([...a.beats, ...b.beats].some((t) => bodyHit(t[3]))) {
    const sequence = b.beats.map(
      ([s, , len, m], i) =>
        (bodyHit(m) ? m : s ? note(b.voices[i][0][0]) : 'тишина') + ' × ' + String(len).replace('.', ','),
    );
    const index = b.beats.findIndex((t) => bodyHit(t[3]));
    if (index < 0)
      return (
        'Сыграйте только линию с высотой. ' +
        sequence.join(' / ') +
        '. По очереди добавьте жесты из первого такта и проверьте, не сдвинулись ли ноты.'
      );
    return (
      'Ответ в восьмых. ' +
      sequence.join(' / ') +
      '. ' +
      (index
        ? 'Первый перкуссионный удар через ' +
          where(duration(b.voices.slice(0, index)), b.bpm) +
          ' после начала такта.'
        : 'Входите с перкуссии на первую долю.')
    );
  }
  const joined = b.voices.flatMap((v, i) => (v[4]?.carry ? [i] : []));
  if (joined.length) {
    const at = joined[k % joined.length],
      n = b.voices[at][4]!,
      f = b.beats[at],
      g = b.beats[at + 1];
    return (
      'От ' +
      tableNote(f, b.tuning) +
      ' перейдите к ' +
      tableNote(g, b.tuning) +
      '. ' +
      (n.kind === 'hammer'
        ? 'Подставьте новый палец ударом.'
        : n.kind === 'pull'
          ? 'Снимите верхний палец со срывом.'
          : 'Доведите скольжение до цели.') +
      ' Второй щипок не нужен. В этой паре цель приходится на отметку ' +
      where(duration(b.voices.slice(0, at + 1)), b.bpm) +
      ' от начала такта.'
    );
  }
  const prompts = [
    'Соедините конец исходного такта ' +
      point(a, -1) +
      ' с началом ответа ' +
      point(b, 0) +
      '. ' +
      (delta === 0
        ? 'Сохраните высоту и отдельно подготовьте повторное начало.'
        : 'Расстояние в полутонах равно ' + Math.abs(delta) + ', ход ' + (delta > 0 ? 'вверх.' : 'вниз.')) +
      (gap ? ' Между ними выдержите паузу в ' + eighths(gap) + '.' : ' Свободной доли на перестановку нет.'),
    'Прочитайте партию в окнах по одной восьмой. Цифра после знака умножения показывает число окон. ' +
      labels(b)
        .replace(/^пауза/, 'Пауза')
        .replace(/^шум/, 'Шум') +
      '. Заранее покажите точку следующего звука.',
    (longest.tick
      ? 'Дойдите до звука ' +
        tableNote(longest.b, b.tuning) +
        '. Он начинается через ' +
        where(longest.tick, b.bpm) +
        ' от начала такта и занимает '
      : 'Возьмите ' + tableNote(longest.b, b.tuning) + ' в самом начале такта. Нота длится ') +
      where(longest.len, b.bpm) +
      '. Держите внутренний счёт до конца этого участка.',
    jump.d
      ? (intervening.length ? 'Разберите переход от ' : 'Сначала соедините ') +
        tableNote(jump.before.b, b.tuning) +
        (intervening.length ? ' к ' : ' и ') +
        tableNote(jump.e.b, b.tuning) +
        (intervening.length
          ? intervening.every((v) => !v[0].length)
            ? '. Между ними пауза в ' + eighths(duration(intervening))
            : '. Сохраните промежуточные события'
          : '') +
        '. Расстояние в шагах между струнами равно ' +
        jump.d +
        '. Подготовьте движение на подходе, затем верните окружающие ноты.'
      : q.some((e) => harmonic(e.b[3]))
        ? 'Все звуки на одной струне. Назовите опорные лады и касания по порядку. ' +
          q.map((e) => tabPoint(e.b[1], e.b[3])).join(' · ') +
          '. Верните исходный ритм.'
        : 'Звучащие ноты лежат на одной струне. Проговорите номера ладов ' +
          q.map((e) => e.b[1]).join(' · ') +
          '. ' +
          (q.every((e) => !e.b[1])
            ? 'Все ноты открытые. Сосчитайте отдельные атаки, сохраняя пульс до тактовой черты.'
            : 'Наметьте положение руки для последнего звука до начала отсчёта.'),
    high.m === start.m
      ? low.m === high.m
        ? 'Все тоновые атаки приходятся на ' +
          note(high.m) +
          '. Отделите число щипков от числа разных высот. Простучите только начала, сохранив промежутки между ними.'
        : 'Верхняя точка ' +
          point(b, 0) +
          (start.tick ? ' звучит после паузы в начале. Найдите нижнюю — ' : ' дана сразу. Найдите нижнюю — ') +
          tableNote(low.b, b.tuning) +
          '. Расстояние в полутонах равно ' +
          (high.m - low.m) +
          '. Напойте обе в подходящей октаве.'
      : 'Сравните верхнюю точку ответа ' +
        tableNote(high.b, b.tuning) +
        ' с первой нотой ' +
        point(b, 0) +
        '. Разница в полутонах равна ' +
        (high.m - start.m) +
        '. Спойте верх в удобной октаве и пропойте фразу целиком.',
    'Вместо гитары назовите по порядку все звучащие высоты. ' +
      chain(b) +
      '. ' +
      (stops
        ? 'Число знаков паузы — ' + stops + '. В паузах держите пульс движением стопы.'
        : 'Знаков паузы в этом такте нет. Проверьте, не появилась ли случайная остановка на переходе.'),
    'На темпе ' +
      b.bpm +
      ' одна восьмая занимает около ' +
      where(1, b.bpm) +
      '. Прослушайте три оборота без отсчёта и без промежутка. Их общая длина должна получиться около ' +
      rounded((90 * b.ticks) / b.bpm, 2) +
      ' с.',
    'Найдите ' +
      point(b, -1) +
      ' в конце фразы. В равномерной темперации при A4 = 440 Гц это около ' +
      rounded(hz(end.m)) +
      ' Гц. Напойте эту опору до игры. Вступите с ' +
      point(b, 0) +
      ' и проверьте, дошла ли линия до цели.',
    'В точке ' +
      tableNote(sample.b, b.tuning) +
      ' замрите перед щипком. Номер тоновой атаки — ' +
      (q.indexOf(sample) + 1) +
      (sample.tick ? ', время от начала — ' + where(sample.tick, b.bpm) : ', точно в начале такта') +
      '. При следующем проходе сохраните ощущение подготовки, убрав остановку.',
  ];
  const prompt = prompts[k % prompts.length];
  if (b.strokes?.some((c) => c === 'F' || c === 'T'))
    return prompt
      .replace('перед щипком', 'перед ударом по ладу')
      .replace('число щипков', 'число ударов')
      .replace('Дойдите до звука', 'Найдите по времени ноту');
  const dip = b.voices.findIndex((t) => t[4]?.kind === 'release' && t[4].to < t[0][0]);
  if (dip >= 0) {
    const event = b.voices[dip],
      home = note(event[0][0]);
    return (
      (dip
        ? 'На отметке ' + where(duration(b.voices.slice(0, dip)), b.bpm) + ' от начала ответа сыграйте '
        : 'В самом начале ответа сыграйте ') +
      home +
      '. За ' +
      where(event[1], b.bpm) +
      ' пройдите путь ' +
      home +
      ' → ' +
      note(event[4]!.to) +
      ' → ' +
      home +
      ' на одном звуке. В отсутствие рычага пропойте этот контур.'
    );
  }
  return [...a.beats, ...b.beats].some((t) => harmonic(t[3]))
    ? prompt
        .replace(
          'Расстояние в полутонах равно',
          'По ближайшим темперированным нотам расстояние в полутонах равно',
        )
        .replace('Разница в полутонах равна', 'По ближайшим темперированным нотам разница в полутонах равна')
    : prompt;
}
export function ensemble(
  a: Score,
  b: Score,
  code: string,
  title: string,
  cue: string,
  k: number,
  solo = false,
  bassTap = false,
) {
  const { voices, labels } = accompaniment(a, code);

  if (bassTap) for (const t of voices) if (t[0].length) t[3] = 'tap';
  const p = pitched(a),
    q = pitched(b);
  const focus = q[k % q.length];
  let sum = 0;
  const cell = voices.findIndex(([, d]) => {
    sum += d;
    return sum > focus.tick;
  });
  const response = point(b, 0),
    last = point(b, -1),
    source = point(a, 0),
    tail = point(a, -1);
  const d = rounded((30 * focus.tick) / b.bpm, 2);
  const asks = [
    'Что слышно в сопровождении, когда в ответе звучит ' +
      tableNote(focus.b, b.tuning) +
      ' (тоновая атака № ' +
      ((k % q.length) + 1) +
      ')? В четвёртой записи оставьте ведущую линию себе после первого такта.',
    'Сыграйте ответ на месте пропущенной партии. Сколько времени от начала всего примера до первой звучащей ноты ответа в темпе ' +
      a.bpm +
      '?',
    'Во втором такте сыграйте только первую и последнюю высоты ответа, сохранив их адреса во времени. Чем замкнётся эта фраза при повторе с начала?',
    'Поменяйтесь ролями с записью. Напойте нижний звук сопровождения в удобном регистре. Назовите высоту ответа на позиции ' +
      ((k % q.length) + 1) +
      (voices[cell][0].some((n) => n > focus.m)
        ? ' среди тоновых атак и звук сопровождения в этот момент.'
        : ' среди тоновых атак и звук сопровождения под ней.'),
    'Дважды включите только опору. В первом такте пропойте мотив про себя, во втором вступите с ответом точно по счёту. На какой струне ждёт первая высота?',
    'Дайте партнёру только рисунок сопровождения. Сколько нот играет ведущая партия за оба такта? Повторы считайте отдельно. Пропустите паузы и глухие удары.',
    'Зациклите два такта, заменяя последнюю звучащую ноту ответа беззвучным движением. На каком расстоянии от конца цикла пришлось бы её взять?',
    'Пройдите переход между фразами без паузы сверх написанной. Сравните конец первого мотива с первой высотой ответа. Укажите направление шага и его размер в полутонах.',
  ];
  if (b.voices.some((v) => v[4]?.carry)) {
    asks[0] = asks[0].replace('тоновая атака', 'нота');
    asks[3] = asks[3].replace('среди тоновых атак', 'среди нот с высотой');
  }
  const delta = q[0].m - p.at(-1)!.m;
  const backing = labels[cell] === 'тишина' ? 'в сопровождении тишина' : 'звучит ' + labels[cell];
  const drums = [...a.beats, ...b.beats].some((t) => bodyHit(t[3]));
  const pickup = p[0].tick
    ? 'При возврате к первому такту перед ' +
      source +
      ' ' +
      a.voices
        .slice(0, p[0].event)
        .map(
          ([ns, d, , c]) =>
            (bodyHit(c) ? c : ns.length ? 'глухой удар' : drums ? 'пауза в мелодии' : 'пауза') +
            ' (' +
            where(d, a.bpm) +
            ')',
        )
        .join(', ') +
      '.'
    : '';
  const checks = [
    note(focus.m) +
      (focus.tick
        ? ' начинается через ' + d + ' с от начала второго такта. '
        : ' звучит с самого начала второго такта. ') +
      'В этот момент ' +
      backing +
      '. Сверяйте с дуэтом ответа.',
    'Около ' +
      where(a.ticks + q[0].tick, a.bpm) +
      '. Начало ответа ' +
      response +
      '. Первый такт длится ' +
      stretch(a) +
      ' с, даже если в конце есть тишина.',
    'Первая и последняя ноты ответа — ' +
      response +
      ' и ' +
      last +
      '. ' +
      (pickup ||
        (last === source
          ? 'На новом круге повторите ' + source + '.'
          : 'После ' + last + ' линия вновь идёт к ' + source + '.')) +
      ' Удержите только предписанные длительности.',
    'Нужна ' +
      tableNote(focus.b, b.tuning) +
      ', в этот момент ' +
      backing +
      (focus.tick
        ? '. Сравните партии через ' + where(focus.tick, b.bpm) + ' от начала ответа.'
        : '. Сравните партии в самом начале ответа.'),
    'Первая нота ответа — ' +
      response +
      (q[0].tick
        ? '. До неё от начала второго такта пройдёт ' + where(q[0].tick, b.bpm)
        : '. Вступите на первую долю второго такта') +
      '. Два такта примера занимают ' +
      where(a.ticks + b.ticks, b.bpm) +
      '.',
    'В первой фразе ' +
      p.length +
      ', в ответе ' +
      q.length +
      ', всего ' +
      (p.length + q.length) +
      '. Повторы считаются заново. Шумовые удары и паузы сюда не входят.',
    'Звук ' +
      last +
      ' начинается за ' +
      where(b.ticks - q.at(-1)!.tick, b.bpm) +
      ' до конца. Он занимает ' +
      eighths(q.at(-1)!.len) +
      '. При повторе вернитесь на ' +
      source +
      '.',
    tail +
      ' → ' +
      response +
      '. ' +
      (delta === 0
        ? 'Высота сохраняется, шаг равен нулю.'
        : 'Движение ' +
          (delta > 0 ? 'вверх' : 'вниз') +
          ', расстояние в полутонах равно ' +
          Math.abs(delta) +
          '.') +
      ' ' +
      (pickup || 'Начало следующего оборота — ' + source + '.'),
  ];
  if ([...a.beats, ...b.beats].some((t) => harmonic(t[3])))
    checks[7] = 'По ближайшим темперированным нотам. ' + checks[7];
  if (pickup) checks[6] = checks[6].replace('При повторе вернитесь на ' + source + '.', pickup);
  if (drums) {
    asks[1] = asks[1].replace('первой звучащей ноты ответа', 'первой ноты в ответе без учёта перкуссии');
    asks[6] = asks[6].replace('последнюю звучащую ноту ответа', 'последний щипок в ответе');
    checks[1] = checks[1].replace('Начало ответа', 'Первая нота после пропуска перкуссии —');
    asks[5] =
      'Сколько в партии мелодии нот с определённой высотой за два такта? Пропустите удары перкуссии и паузы. Повторы считайте заново.';
    asks[7] =
      'Сравните последнюю ноту первого такта с первой нотой ответа. Пропустите перкуссию, укажите направление и расстояние в полутонах.';
  }
  if (solo) {
    asks[5] = asks[5].replace(
      'Дайте партнёру только рисунок сопровождения.',
      'Сыграйте каждую партию отдельно, затем обе вместе.',
    );
    asks[3] = asks[3].replace('Поменяйтесь ролями с записью.', 'Сначала послушайте партию баса.');
  }
  const muted: Tone[] = [[[], b.ticks]];
  const rows = voices.map((t, i) => labels[i] + ' × ' + String(t[1]).replace('.', ','));
  const sourcePart = take(a, 'Только опора', voices);
  const firstPart = take(a, 'Дуэт с первым мотивом', a.voices, a.bpm, voices);
  const secondPart = take(b, 'Дуэт с ответом', b.voices, b.bpm, voices);
  const open = take(a, 'Сыграйте второй такт', [...a.voices, ...muted], a.bpm, [...voices, ...voices]);
  const played = labels.filter((l) => l !== 'тишина');
  const f = card(
    'Два такта · длительности в восьмых',
    (drums ? 'Партия|Первая нота|Последняя нота' : 'Партия|Первый звук|Последний звук') +
      ';Мотив|' +
      source +
      '|' +
      tail +
      ';Ответ|' +
      response +
      '|' +
      last +
      ';Опора|' +
      (played[0] ?? 'пауза') +
      '|' +
      (played.at(-1) ?? 'пауза'),
    timeline(a, voices, 'О', 'rhythm'),
  );
  const direction = solo
    ? 'Послушайте опору. Сыграйте обе партии на одной гитаре. Таблица показывает крайние ноты с высотой.'
    : drums
      ? 'Отделите удары от нот. В таблице указаны первая и последняя ноты с высотой.'
      : [
          'Сначала прослушайте опору, затем каждый мотив на её фоне.',
          'Отделите сопровождение от ведущей линии. Соедините две версии дуэта без дополнительной доли.',
          'Попробуйте сыграть партию со вторым музыкантом. В записях есть отдельно опора и две версии поверх неё.',
          'Напарник держит опору в удобном регистре или повторяет рисунок на второй гитаре. Допустима работа под запись.',
        ][k % 4];
  const entry = page(
    solo ? 'Обе партии' : 'Игра с партнёром',
    (solo ? 'Совмещение · ' : 'Дуэт · ') + title,
    direction +
      (drums ? ' Высоты мотива от ' : ' Мотив идёт от ') +
      point(a, 0) +
      ' к ' +
      tail +
      '. Границы ответа — ' +
      response +
      ' и ' +
      last +
      '. Темп — ' +
      quarterTempo(a.bpm) +
      '.',
    f,
    'На схеме А — ритм первого мотива, О — сопровождение. ' +
      (a.voices.some((t) => t[4]?.carry)
        ? 'Длина столбика показывает длительность ноты. Цель перехода звучит без повторного щипка. '
        : 'Высота столбика соответствует силе атаки. ') +
      'Повторите опору через ' +
      where(a.ticks, a.bpm) +
      '. ' +
      rows.join(' / ') +
      '.',
    cue + ' ' + asks[k % asks.length],
    checks[k % checks.length],
    [sourcePart, firstPart, secondPart, open],
  );
  accompanimentPatterns.set(entry, code);
  return entry;
}
