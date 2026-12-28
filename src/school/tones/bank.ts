import {
  add,
  ampTypes,
  cabinets,
  effectList,
  effects,
  guitars,
  initialRig,
  pickups,
  type Effect,
  type Guitar,
  type Phrase,
  type Rig,
} from '../../music/rig';
import type { Channel } from '../../music/rig-player';

export type Tone = {
  guitar: Guitar;
  pickup: Rig['pickup'];
  amp: Rig['amp']['type'];
  cab: Exclude<Rig['cabinet'], 'ir'>;
  fx: Effect | 'dry';
};
export type Choice = { A: Tone; B: Tone; phrase: Phrase };
export const attributes = {
  guitar: 'Гитара',
  pickup: 'Звукосниматель',
  amp: 'Усилитель',
  cab: 'Кабинет',
  fx: 'Педаль',
};
export const properties = Object.keys(attributes) as (keyof Tone)[];
export const selectors = {
  guitar: guitars,
  pickup: pickups,
  amp: ampTypes,
  cab: { open: cabinets.open, pair: cabinets.pair, stack: cabinets.stack, off: cabinets.off },
  fx: { dry: 'Без педали', ...Object.fromEntries(effectList.map((key) => [key, effects[key].name])) },
};
export const badge = (tone: Tone, k: keyof Tone) => (selectors[k] as Record<string, string>)[tone[k]];
export const encode = (t: Tone) => properties.map((k) => t[k]).join('.');
export function source(guitar: Guitar = 'direct', fx: Tone['fx'] = 'dry'): Tone {
  return { guitar, pickup: 'source', amp: 'off', cab: 'off', fx };
}
export function electric(
  pickup: Tone['pickup'] = 'single',
  amp: Tone['amp'] = 'clean',
  cab: Tone['cab'] = 'open',
  fx: Tone['fx'] = 'dry',
): Tone {
  return { guitar: 'direct', pickup, amp, cab, fx };
}
export function adjust<K extends keyof Tone>(t: Tone, key: K, value: Tone[K]): Tone {
  if (key === 'guitar') return source(value as Guitar, t.fx);
  if (key === 'fx') return { ...t, [key]: value };
  if (t.guitar !== 'direct') return t;
  if (key === 'amp')
    return { ...t, amp: value as Tone['amp'], cab: value === 'off' ? 'off' : t.cab === 'off' ? 'open' : t.cab };
  if (key === 'cab' && (value === 'off' || t.amp === 'off')) return t;
  return { ...t, [key]: value };
}
export const palette: Tone[] = [];
for (const guitar of Object.keys(guitars) as Guitar[]) {
  for (const pickup of (guitar === 'direct' ? Object.keys(pickups) : ['source']) as Tone['pickup'][]) {
    const paths: Tone[] = [{ ...source(guitar), pickup }];
    if (guitar === 'direct')
      for (const amp of ['clean', 'edge', 'lead'] as const)
        for (const cab of ['open', 'pair', 'stack'] as const) paths.push(electric(pickup, amp, cab));
    for (const item of paths) for (const fx of ['dry', ...effectList] as const) palette.push({ ...item, fx });
  }
}
const index = new Map(palette.map((t) => [encode(t), t]));
export const lookup = (key: string) => index.get(key);
export function makeChannel(t: Tone): Channel {
  const rig = initialRig();
  rig.pickup = t.pickup;
  rig.amp.type = t.amp;
  rig.cabinet = t.cab;
  return { guitar: t.guitar, rig: t.fx === 'dry' ? rig : add(rig, t.fx, 'input') };
}
export function titleOf(t: Tone) {
  return [
    t.guitar === 'direct' && t.pickup !== 'source' ? pickups[t.pickup] : guitars[t.guitar],
    t.amp === 'off' ? '' : ampTypes[t.amp] + ' ' + cabinets[t.cab].split(' ')[0],
    t.fx === 'dry' ? '' : effects[t.fx].name,
  ]
    .filter(Boolean)
    .join(' · ');
}
export function readPair(params: URLSearchParams): Choice | undefined {
  const A = lookup(params.get('toneA') || ''),
    B = lookup(params.get('toneB') || '');
  const num = params.get('phrase');
  return A && B ? { A, B, phrase: num === '2' ? 2 : num === '3' ? 3 : 1 } : undefined;
}
export function query(pair: Choice) {
  return new URLSearchParams({
    toneA: encode(pair.A),
    toneB: encode(pair.B),
    phrase: String(pair.phrase),
  }).toString();
}
export function changed(a: Tone, b: Tone) {
  return properties.filter((k) => a[k] !== b[k]);
}
function lesson(title: string, question: string, hint: string, A: Tone, B: Tone, phrase: Phrase) {
  return { title, question, hint, pair: { A, B, phrase } };
}
export const pairs = [
  lesson(
    'Два датчика',
    'Какой щипок острее?',
    'Сравните начало первой ноты и середину длинной. На одном и том же DI модель сингла подчёркивает верх, а хамбакер сильнее нагружает вход усилителя.',
    electric(),
    electric('double'),
    1,
  ),
  lesson(
    'Нейлон и сталь',
    'Где ярче слышно касание?',
    'Проследите, как из атаки вырастает нота. В A записаны одиночные щипки на классике. B синтезирован. Часть различий связана со способом получения звука.',
    source('nylon'),
    source('steel'),
    3,
  ),
  lesson(
    '6 и 12 струн',
    'Получится услышать второй голос?',
    'Ищите высокую тень первых двух нот. У толстой струны партнёр на октаву выше. На верхних двух парах слышнее лёгкие биения внутри унисона.',
    source('steel'),
    source('twelve'),
    3,
  ),
  lesson(
    'Два входа',
    'Слышно ли, как изменилась атака?',
    'DI — запись напрямую, Clean — отдельный набор щипков с обработкой. Здесь меняется вся исходная запись. В следующем опыте оставим источник тем же.',
    source(),
    source('electric'),
    1,
  ),
  lesson(
    'Перегруз',
    'Какие квинты слипаются сильнее?',
    'Слушайте, сколько места остаётся между ударами, особенно перед первой паузой. В обоих примерах одинаковые датчик, кабинет и положения ручек.',
    electric('double', 'clean', 'pair'),
    electric('double', 'lead', 'pair'),
    2,
  ),
  lesson(
    'Два кабинета',
    'Где больше слышно низ?',
    'Сравните низкую ноту после паузы и самый верх атаки. Условные кабинеты различаются полосой пропускания, резонансами и ранними отражениями.',
    electric('wide', 'edge'),
    electric('wide', 'edge', 'stack'),
    2,
  ),
  lesson(
    'Сжатие',
    'Стал ли тише первый удар относительно второго?',
    'Сравнивайте именно разницу между ударами внутри фразы. Общее выравнивание A и B оставляет этот рисунок нетронутым.',
    source(),
    source('direct', 'compressor'),
    2,
  ),
  lesson(
    'Пространство',
    'Можно ли отсчитать повторы?',
    'Во время паузы следите за отголоском. Дилей даёт отдельные копии, реверберация превращает их в общий шлейф.',
    source('electric', 'delay'),
    source('electric', 'reverb'),
    1,
  ),
];
export const exerciseFor = (pair: Choice) => pairs.find((x) => query(x.pair) === query(pair));
const haystack = palette.map(
  (t) =>
    [
      t,
      [titleOf(t), ...properties.map((k) => badge(t, k)), t.fx === 'dry' ? '' : effects[t.fx].code, encode(t)]
        .join(' ')
        .toLowerCase(),
    ] as const,
);
export function search(text: string) {
  const terms = text.toLowerCase().trim().split(/\s+/);
  return haystack.filter(([, line]) => terms.every((word) => line.includes(word))).map(([t]) => t);
}
