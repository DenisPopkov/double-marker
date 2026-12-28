import { renderPluck, type Colour } from '../../src/music/strings';
import { playExample } from '../press/audio';
import type { Tone } from '../../src/academy/model';
import type { DoctorTrack } from '../../src/school/doctor-model';

// Short synthetic comparisons. Timing examples use the press player. The
// equipment examples change one parameter on the same isolated pluck.
const rate = 24000;
type Wave = Float32Array;
type Pair = { a: string; b: string; tip: string; render: () => [Wave, Wave] };
function pluck(midi = 57, colour: Colour = 'plain'): Wave {
  return renderPluck({ label: 'Проба', midi, colour }, rate);
}
function phrase(events: Tone[], click = 0, bpm = 80): Wave {
  const wav = playExample({ label: 'Проба', events, bpm }, 'both', bpm, click);
  const out = new Float32Array((wav.length - 44) / 2);
  for (let i = 0; i < out.length; i++) out[i] = wav.readInt16LE(i * 2 + 44) / 32768;
  return out;
}
function mix(...parts: [wave: Wave, offset?: number, gain?: number][]): Wave {
  const span = Math.max(...parts.map(([wave, at = 0]) => wave.length + Math.round(at * rate)));
  const result = new Float32Array(span);
  for (const [wave, at = 0, gain = 1] of parts) {
    const start = Math.round(at * rate);
    for (let j = 0; j < wave.length; j++) result[start + j] += wave[j] * gain;
  }
  return result;
}
function cut(wave: Wave, seconds: number, fade = 0.018): Wave {
  return wave.map((v, i) => v * Math.min(1, Math.max(0, (seconds - i / rate) / fade)));
}
function slightlySharp(source: Wave) {
  return source.map((_, i) => {
    const sample = i * 2 ** (19 / 1200),
      n = Math.floor(sample),
      x = sample - n;
    return (source[n] ?? 0) * (1 - x) + (source[n + 1] ?? 0) * x;
  });
}
const pair = (a: string, b: string, tip: string, render: Pair['render']): Pair => ({ a, b, tip, render });
const G = [43, 47, 50, 55, 59, 67],
  Em = [40, 47, 52, 55, 59, 64],
  Am = [45, 52, 57, 60, 64];
const samples = {
  buzz: pair(
    'С призвуком',
    'Чистая нота',
    'Сравните первые полсекунды и послушайте, как меняется хвост. Дребезг здесь смоделирован.',
    () => {
      const s = pluck(52);
      const rattle = s.map((v, i) => {
        const t = i / rate;
        const cycle = Math.sin(Math.PI * 2 * 164.81 * t);
        return v + Math.max(0, cycle - 0.72) * Math.sin(2 * Math.PI * 2270 * t) * Math.exp(-4.3 * t) * 0.7;
      });
      return [rattle, s];
    },
  ),
  dead: pair(
    'Одна струна гаснет',
    'Обе продолжаются',
    'Второй звук выше. Сравните его длительность в каждой пробе.',
    () => {
      const first = pluck(60),
        next = pluck(64);
      return [mix([first], [cut(next, 0.12), 0.45]), mix([first], [next, 0.45])];
    },
  ),
  miss: pair('Соседняя заделась', 'Одна струна', 'После низкой ля в первой пробе вступает ещё и ре.', () => {
    const a = pluck(45);
    return [mix([a], [pluck(50), 0.055, 0.77]), a];
  }),
  rest: pair(
    'Лишний звон',
    'Доля тишины',
    'Щелчки идут равномерно. Вторая доля во второй пробе остаётся без струны.',
    () => [
      phrase(
        [
          [[59], 4],
          [[59], 2],
          [[], 2],
        ],
        2,
      ),
      phrase(
        [
          [[59], 2],
          [[], 2],
          [[59], 2],
          [[], 2],
        ],
        2,
      ),
    ],
  ),
  pick: pair(
    'Неравные удары',
    'Один уровень',
    'На одной ноте чередуются четыре щипка. Сравните их громкость.',
    () => [
      phrase([
        [[55], 2, 1],
        [[55], 2, 0.32],
        [[55], 2, 1],
        [[55], 2, 0.32],
      ]),
      phrase([
        [[55], 2, 0.8],
        [[55], 2, 0.8],
        [[55], 2, 0.8],
        [[55], 2, 0.8],
      ]),
    ],
  ),
  mute: pair(
    'Два баса вместе',
    'Первый остановлен',
    'Слушайте низкий звук после перехода к пятой струне.',
    () => {
      const start = pluck(40),
        next = pluck(45);
      return [mix([start], [next, 0.48]), mix([cut(start, 0.47)], [next, 0.48])];
    },
  ),
  slide: pair(
    'Повторный удар',
    'Один щипок',
    'Соль появляется в обеих пробах. В первой её атакуют повторно.',
    () => [
      phrase([
        [[62], 2, 1, 'plain', { kind: 'glide', to: 67 }],
        [[67], 2],
      ]),
      phrase([[[62], 4, 1, 'plain', { kind: 'slide', to: 67 }]]),
    ],
  ),
  bend: pair(
    'До фа',
    'До фа-диеза',
    'Из ми сначала поднимитесь на полтона, затем на целый тон. Сравните с последней прямой нотой фа-диез.',
    () => [
      phrase([
        [[64], 4, 1, 'plain', { kind: 'bend', to: 65 }],
        [[66], 2],
      ]),
      phrase([
        [[64], 4, 1, 'plain', { kind: 'bend', to: 66 }],
        [[66], 2],
      ]),
    ],
  ),
  change: pair(
    'Вход позже счёта',
    'Вход на «три»',
    'Первый Em на «раз». Сравните начало Am с третьим щелчком.',
    () => [
      phrase(
        [
          [Em, 3],
          [[], 1.5],
          [Am, 3.5],
        ],
        2,
      ),
      phrase(
        [
          [Em, 3],
          [[], 1],
          [Am, 4],
        ],
        2,
      ),
    ],
  ),
  bass: pair('В басу ми', 'В басу ля', 'У двух версий один и тот же верх Am. Найдите разницу внизу.', () => [
    phrase([
      [[40], 2],
      [[40, ...Am], 4],
    ]),
    phrase([
      [[45], 2],
      [Am, 4],
    ]),
  ]),
  barre: pair(
    'Верхняя ми',
    'Верхняя фа',
    'Первая струна меняет Fmaj7 на F. Сначала звучит верхняя нота, затем весь аккорд.',
    () => [
      phrase([
        [[64], 2],
        [[53, 57, 60, 64], 4],
      ]),
      phrase([
        [[65], 2],
        [[53, 57, 60, 65], 4],
      ]),
    ],
  ),
  pulse: pair(
    'Доли укорачиваются',
    'Ровно со щелчком',
    'Слушайте, как щипок отрывается от метронома к концу первого такта.',
    () => [
      phrase(
        [
          [[57], 2],
          [[57], 1.86],
          [[57], 1.75],
          [[57], 2.39],
        ],
        2,
      ),
      phrase(
        [
          [[57], 2],
          [[57], 2],
          [[57], 2],
          [[57], 2],
        ],
        2,
      ),
    ],
  ),
  sync: pair(
    'Атака на доле',
    'Атака перед долей',
    'Вторая атака во второй пробе приходится на «и» после «два». Держите её через третий щелчок.',
    () => [
      phrase(
        [
          [[55], 4],
          [[57], 2],
          [[55], 2],
        ],
        2,
      ),
      phrase(
        [
          [[55], 3],
          [[57], 3],
          [[55], 2],
        ],
        2,
      ),
    ],
  ),
  triplet: pair(
    'Деление на два',
    'Деление на три',
    'За одинаковые два щелчка сыграны четыре или шесть звуков. Первый звук каждой группы чуть выделен.',
    () => [
      phrase(
        Array.from({ length: 4 }, (_, i) => [[57], 1, i % 2 ? 0.62 : 1]),
        2,
        60,
      ),
      phrase(
        Array.from({ length: 6 }, (_, i) => [[57], 2 / 3, i % 3 ? 0.62 : 1]),
        2,
        60,
      ),
    ],
  ),
  interval: pair(
    'Малая терция',
    'Большая терция',
    'Слушайте только второй звук. Начало у обеих пар одинаковое.',
    () => [
      phrase([
        [[57], 2],
        [[60], 2],
      ]),
      phrase([
        [[57], 2],
        [[61], 2],
      ]),
    ],
  ),
  octave: pair('Унисон', 'Октава', 'Первые ноты равны. Во второй пробе ля поднимается на октаву.', () => [
    phrase([
      [[45], 2],
      [[45], 2],
    ]),
    phrase([
      [[45], 2],
      [[57], 2],
    ]),
  ]),
  tune: pair(
    'Высоты расходятся',
    'В унисон',
    'Обе ноты начинаются вместе. В первой пробе слышны колебания громкости из-за небольшой разницы высоты.',
    () => {
      const s = pluck(57);
      return [mix([s, 0, 0.5], [slightlySharp(s), 0, 0.5]), s];
    },
  ),
  color: pair('Ярче', 'Мягче', 'Высота ноты одна и та же. Меняется соотношение обертонов.', () => [
    pluck(57, 'bright'),
    pluck(57, 'round'),
  ]),
  hum: pair(
    'Ровный фон',
    'Без фона',
    'Сначала послушайте паузу, затем звук струны. Это условная модель помехи.',
    () => {
      const s = mix([pluck(52), 0.43]);
      return [
        s.map(
          (v, i) =>
            v +
            0.028 *
              (Math.cos((2 * Math.PI * 100 * i) / rate) + 0.55 * Math.sin((2 * Math.PI * 200 * i) / rate)),
        ),
        s,
      ];
    },
  ),
  drive: pair(
    'Больше перегруза',
    'Чистый звук',
    'Громкость примеров приблизительно выровнена. Сравните атаку и способность различать струны.',
    () => [phrase([[G, 6, 1, 'overdrive']]), phrase([[G, 6]])],
  ),
  gate: pair(
    'Раннее закрытие',
    'Полное затухание',
    'Проследите, как быстро обрывается один и тот же щипок. В первой пробе порог смоделирован отсечкой.',
    () => {
      const s = pluck(60);
      return [cut(s, 0.34, 0.025), s];
    },
  ),
  delay: pair(
    'Восьмая с точкой',
    'Повтор на четверть',
    'При 100 ударах в минуту сравните 450 мс и 600 мс. Первый повтор приходится на восьмую с точкой, второй на четверть.',
    () => [pluck(57, 'dotted'), pluck(57, 'echo')],
  ),
  reverb: pair(
    'Длинный хвост',
    'Сухие паузы',
    'Сравните промежуток между двумя короткими ударами. В первом примере добавлена модель отражений.',
    () => {
      const a = cut(pluck(55), 0.25);
      const dry = mix([a], [a, 0.95]);
      const parts: [Wave, number, number][] = [];
      for (let k = 0; k < 25; k++)
        parts.push([dry, 0.022 + 0.036 * k + 0.007 * Math.sin(k * 17), 0.32 * Math.exp(-0.092 * k)]);
      return [mix([dry], ...parts), dry];
    },
  ),
  mod: pair(
    'Качается высота',
    'Пульсирует громкость',
    'В первой пробе слышно вибрато, во второй тремоло. Для обеих взят один исходный звук.',
    () => [pluck(60, 'vibrato'), pluck(60, 'tremolo')],
  ),
  latency: pair(
    'Отклик позже',
    'Вместе со щелчком',
    'Сравните щелчок метронома и атаку струны. В первой пробе задержка намеренно увеличена.',
    () => [
      phrase(
        [
          [[], 0.25],
          [[57], 1.75],
          [[], 0.25],
          [[57], 1.75],
          [[], 0.25],
          [[57], 1.75],
        ],
        2,
      ),
      phrase(
        [
          [[57], 2],
          [[57], 2],
          [[57], 2],
        ],
        2,
      ),
    ],
  ),
  double: pair(
    'Два пути',
    'Один путь',
    'За первым щипком в первой пробе идёт вторая копия с задержкой. В вашей системе расстояние может быть короче.',
    () => {
      const s = pluck(60);
      return [mix([s], [s, 0.075, 0.8]), s];
    },
  ),
  clip: pair(
    'Срезанные пики',
    'Запас по уровню',
    'Пример перегрузки смоделирован на одной ноте. Следите за хрипом в начале.',
    () => {
      const s = pluck(52);
      return [s.map((v) => Math.max(-0.067, Math.min(0.067, v))), s];
    },
  ),
} satisfies Record<string, Pair>;
export type DoctorSound = keyof typeof samples;
const cache = new Map<DoctorSound, [Buffer, Buffer]>();
function wav(wave: Wave) {
  // A gentle RMS match and independent peak ceiling. Keep the first and
  // last few ms tapered even on effects with steady noise.
  let energy = 0,
    peak = 0;
  for (let i = 0; i < wave.length; i++) {
    const v = wave[i] * Math.min(1, i / (rate * 0.003), (wave.length - 1 - i) / (rate * 0.015));
    wave[i] = v;
    energy += v * v;
    peak = Math.max(peak, Math.abs(v));
  }
  if (!energy || !Number.isFinite(energy)) throw Error('Пустая запись');
  const scale = Math.min(0.73 / peak, 0.084 / Math.sqrt(energy / wave.length));
  const bytes = Buffer.alloc(44 + 2 * wave.length);
  bytes.write('RIFF');
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(rate, 24);
  bytes.writeUInt32LE(rate * 2, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(bytes.length - 44, 40);
  for (let i = 0; i < wave.length; i++) bytes.writeInt16LE(Math.round(wave[i] * 32767 * scale), 44 + i * 2);
  return bytes;
}
function takes(key: DoctorSound) {
  if (!cache.has(key)) {
    const [a, b] = samples[key].render();
    cache.set(key, [wav(a), wav(b)]);
  }
  return cache.get(key)!;
}
export function doctorWav(key: DoctorSound, index: 0 | 1) {
  return takes(key)[index];
}
export function audioForIssue(id: string, key: DoctorSound) {
  const { a, b, tip } = samples[key];
  function track(index: 0 | 1, label: string): DoctorTrack {
    const bytes = doctorWav(key, index);
    const n = (bytes.length - 44) / 2;
    const size = 46;
    const envelope = Array.from({ length: size }, (_, i) => {
      let peak = 0;
      for (let j = Math.floor((i * n) / size); j < Math.floor(((i + 1) * n) / size); j++)
        peak = Math.max(peak, Math.abs(bytes.readInt16LE(44 + j * 2)));
      return Math.round(peak / 240);
    });
    return {
      label,
      url: '/api/school/doctor/' + id + '/' + (index === 0 ? 'a' : 'b') + '.wav',
      seconds: n / rate,
      envelope,
    };
  }
  return { tip, tracks: [track(0, a), track(1, b)] as [DoctorTrack, DoctorTrack] };
}
