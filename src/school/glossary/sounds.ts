import type { Word } from './model';
import { renderPluck, type Colour } from '../../music/strings';

// Short ear-training illustrations. Zero is one silent division.
type Sound = { notes: number[]; tone?: Colour; listen: string; spacing?: number; colours?: Colour[] };
function run(listen: string, ...notes: number[]): Sound {
  return { listen, notes };
}
function contrast(tone: Colour, listen: string, from: Colour = 'plain'): Sound {
  return { notes: [57, 57], colours: [from, tone], listen, spacing: 1.45 };
}
const more: Record<string, Sound> = {
  'open-string': run('Открытые струны · от шестой к первой', 40, 45, 50, 55, 59, 64),
  tuning: run('Сверьтесь с открытыми ми, ля, ре, соль, си, ми.', 40, 45, 50, 55, 59, 64),
  'drop-d': run('Шестая струна ниже на тон · ре, ля, ре, соль, си, ми.', 38, 45, 50, 55, 59, 64),
  dadgad: run('Ре, ля, ре, соль, ля, ре · от шестой к первой.', 38, 45, 50, 55, 57, 62),
  'seven-string': run('Семь открытых струн с нижней си.', 35, 40, 45, 50, 55, 59, 64),
  bass: run('Стандартный строй баса · от низкой ми к соль.', 28, 33, 38, 43),
  pitch: run('От низкой ми к высокой через две октавы.', 40, 64),
  frequency: run('Ля в трёх октавах · 110, 220 и 440 герц.', 45, 57, 69),
  timbre: contrast('bright', 'Две ля одной высоты · мягкая и яркая окраска.', 'round'),
  attack: contrast('tap', 'Обычное начало и короткий отчётливый щелчок.'),
  flageolet: contrast('h2', 'Та же ля на прижатой струне и октавный флажолет открытой пятой.'),
  'palm-mute': contrast('muted', 'Как укорачивается звук под краем ладони.'),
  natural: run('Фа-диез, затем фа с бекаром.', 66, 65),
  enharmonic: run('Одна высота с двумя именами · до-диез и ре-бемоль.', 61, 61),
  note: run('Первые две ноты на первой струне · ми и фа.', 64, 65),
  ninth: run('Малая и большая ноны от до.', 48, 61, 0, 48, 62),
  'inversion-interval': run('До–ми. Теперь ми и верхнее до.', 60, 64, 0, 64, 72),
  register: run('Одна буква в трёх регистрах.', 40, 52, 64),
  degree: run('До мажор · первая, третья, пятая и первая ступени.', 60, 64, 67, 72),
  leading: run('Вводный тон и его разрешение в тонику.', 59, 60),
  'harmonic-minor': run(
    'Ля гармонический минор вверх · послушайте фа и соль-диез.',
    57,
    59,
    60,
    62,
    64,
    65,
    68,
    69,
  ),
  'melodic-minor': run('Восходящий ля мелодический минор.', 57, 59, 60, 62, 64, 66, 68, 69),
  chromatic: run('Четыре звука подряд по полутонам.', 60, 61, 62, 63),
  diatonic: run('Семь ступеней до мажора.', 60, 62, 64, 65, 67, 69, 71),
  ionian: run('До ионийский · от до до верхнего до.', 60, 62, 64, 65, 67, 69, 71, 72),
  dorian: run('Ре дорийский. Найдите шестую ступень си.', 62, 64, 65, 67, 69, 71, 72, 74),
  phrygian: run('Ми фригийский. В начале всего полутон.', 52, 53, 55, 57, 59, 60, 62, 64),
  lydian: run('Фа лидийский. Четвёртая ступень си.', 53, 55, 57, 59, 60, 62, 64, 65),
  mixolydian: run('Соль миксолидийский. Седьмая ступень фа.', 55, 57, 59, 60, 62, 64, 65, 67),
  aeolian: run('Ля эолийский. От соль до ля целый тон.', 57, 59, 60, 62, 64, 65, 67, 69),
  locrian: run('Си локрийский. Обратите внимание на пятую ступень фа.', 59, 60, 62, 64, 65, 67, 69, 71),
  fifths: run('Три шага вверх по чистым квинтам · до, соль, ре, ля.', 48, 55, 62, 69),
  transpose: run('Три ступени от до и те же расстояния от ре.', 60, 62, 64, 0, 62, 64, 66),
  'power-chord': run('Ми, квинта си, октава ми.', 40, 47, 52),
  diminished: run('Две малые терции от си.', 59, 62, 65),
  augmented: run('Две большие терции от до.', 60, 64, 68),
  'dominant-seven': run('По звукам · соль, си, ре, фа.', 55, 59, 62, 65),
  'half-diminished': run('Полууменьшённый от си · си, ре, фа, ля.', 59, 62, 65, 69),
  'add-nine': run('До, ми, соль и добавленная ре.', 48, 52, 55, 62),
  sus: run('Ре с квартой, затем ре с терцией.', 50, 57, 62, 67, 0, 50, 57, 62, 66),
  subdominant: run('Фа, ля и до. Трезвучие четвёртой ступени до мажора.', 53, 57, 60),
  'blues-note': run('Ре, ми-бемоль, ми.', 62, 63, 64),
  od: contrast('overdrive', 'Чистая нота, затем мягкое ограничение.'),
  distortion: contrast('distortion', 'Один щипок без обработки и с дисторшном.'),
  fuzz: contrast('fuzz', 'Сравните чистый тон и жёсткое ограничение.'),
  'chorus-effect': contrast('chorus', 'Сначала чистая ля. Затем та же нота с хорусом.'),
  delay: contrast('echo', 'Сначала чистая ля. Затем послушайте повторы через 600 мс.'),
  feedback: contrast('echo', 'Сравните первый и последний повторы второй ноты.'),
  reverb: contrast('reverb', 'Сравните короткое затухание и отражения.'),
  tremolo: contrast('tremolo', 'Одна нота ровно, затем с колебаниями громкости.'),
};
export function demoFor(w: Word): Sound | undefined {
  return more[w.id] ?? w.sound;
}
export function plucks(demo: Sound, rate: number) {
  const step = demo.spacing ?? (demo.notes.length > 6 ? 0.39 : 0.54);
  const tones = demo.notes.map((midi, i) =>
    midi
      ? renderPluck({ midi, colour: demo.colours?.[i] ?? demo.tone ?? 'plain', label: demo.listen }, rate)
      : null,
  );
  const offset = (i: number) => Math.round(rate * step * i);
  const last = tones.at(-1);
  const out = new Float32Array(offset(tones.length - 1) + (last?.length ?? offset(1)));
  for (const [i, sample] of tones.entries()) {
    if (!sample) continue;
    const length =
      i === tones.length - 1 ? sample.length : Math.min(sample.length, Math.round(rate * step * 0.96));
    const at = offset(i);
    for (let t = 0; t < length; t++)
      out[at + t] = sample[t] * Math.min(1, (length - t) / (0.045 * rate)) * 0.72;
  }
  return out;
}
