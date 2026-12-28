// Редакторская разметка для синтеза. Исходный текст книги остаётся неизменным.
const letters: Record<string, string> = {
  A: 'а',
  B: 'бэ',
  C: 'цэ',
  D: 'дэ',
  E: 'е',
  F: 'эф',
  G: 'гэ',
  H: 'аш',
  I: 'и',
  J: 'джей',
  K: 'ка',
  L: 'эль',
  M: 'эм',
  N: 'эн',
  O: 'о',
  P: 'пэ',
  Q: 'ку',
  R: 'эр',
  S: 'эс',
  T: 'тэ',
  U: 'у',
  V: 'вэ',
  W: 'дубль вэ',
  X: 'икс',
  Y: 'игрек',
  Z: 'зэт',
};
const equipment: Record<string, string> = {
  maj: 'мэ́йдж',
  sus: 'сус',
  add: 'эд',
  CLEAN: 'клин',
  pickup: 'пи́кап',
  Distortion: 'дисто́ршн',
  SELECT: 'селе́кт',
  Hi: 'хай',
  Scarlett: 'ска́рлет',
  Solo: 'со́ло',
  pinch: 'пинч',
  chord: 'корд',
  melody: 'ме́лоди',
  Pull: 'пул',
  sweep: 'свип',
  picking: 'пи́кинг',
  Release: 'рили́з',
  Double: 'дабл',
  Addario: 'адда́рио',
  String: 'стринг',
  Tension: 'тэ́ншен',
  Guide: 'гайд',
  Mic: 'майк',
  Instrument: 'и́нструмент',
  overdub: 'о́вердаб',
  truss: 'трас',
  rod: 'род',
  Claria: 'кла́риа',
  BAPAM: 'ба́пам',
  tuning: 'тю́нинг',
  alfabeto: 'альфабе́то',
  Rickenbacker: 'ри́кенба́кер',
  George: 'джордж',
  Beauchamp: 'би́чем',
  Vivi: 'ви́ви',
  Les: 'лес',
  Paul: 'пол',
  Fat: 'фэт',
  Tuesday: 'тью́здэй',
  Iridium: 'ири́диум',
  La: 'ла',
  danse: 'данс',
  des: 'дэ',
  salons: 'сало́н',
  cante: 'ка́нтэ',
  baile: 'ба́йле',
  toque: 'то́ке',
  viola: 'вио́ла',
  machete: 'маче́тэ',
  Blue: 'блю',
  Grass: 'грас',
  Boys: 'бойз',
  wine: 'вайн',
  concert: 'ко́нсерт',
  party: 'па́рти',
  Nyame: 'нья́ме',
  Akan: 'ака́н',
  Trio: 'три́о',
  the: 'зэ',
  Black: 'блэк',
  Sabbath: 'сэ́ббат',
  Ramones: 'рамо́унз',
  Connection: 'конэ́кшн',
  Warehouse: 'уэ́рхаус',
  Electrifying: 'электрифа́йинг',
  Mojo: 'мо́джо',
  upstroke: 'а́пстро́ук',
  escape: 'искэ́йп',
  downstroke: 'да́унстроук',
  gitanos: 'хита́нос',
  palo: 'па́ло',
  tangos: 'та́нгос',
  palmas: 'па́льмас',
  sordas: 'со́рдас',
  claras: 'кла́рас',
  contratiempo: 'контратье́мпо',
  pulgar: 'пульга́р',
  apoyando: 'апоя́ндо',
  picado: 'пика́до',
  rasgueado: 'расгеа́до',
  golpe: 'го́льпе',
  por: 'пор',
  arriba: 'арри́ба',
  llamada: 'яма́да',
  falseta: 'фальсе́та',
  batida: 'бати́да',
  tumbao: 'тумба́о',
  tres: 'трэс',
  guajeo: 'гуахе́о',
  skank: 'скэнк',
  chop: 'чоп',
  roots: 'рутс',
  reggae: 'ре́гги',
  bubble: 'ба́бл',
  Sub: 'саб',
  Pop: 'поп',
  Pre: 'при',
  blast: 'бласт',
  Sunlight: 'са́нлайт',
  split: 'сплит',
  tap: 'тэп',
  Coil: 'койл',
  Push: 'пуш',
  bleed: 'блид',
  headroom: 'хэ́друм',
  sag: 'сэг',
  Top: 'топ',
  Five: 'файв',
  box: 'бокс',
  rating: 'рэ́йтинг',
  Fs: 'эф эс',
  CIOKS: 'чокс',
  Wet: 'уэт',
  to: 'ту',
  New: 'нью',
  All: 'ол',
  and: 'энд',
  Rain: 'рэйн',
  zip: 'зип',
  README: 'ри́дми',
  txt: 'тэ икс тэ',
  pizz: 'пиццика́то',
  arco: 'а́рко',
  cantus: 'ка́нтус',
  firmus: 'фи́рмус',
  shell: 'шел',
  voicing: 'во́йсинг',
  rootless: 'ру́тлесс',
  voicings: 'во́йсинги',
  backbeat: 'бэкби́т',
  fill: 'фил',
  half: 'хаф',
  Place: 'плэйс',
  Allen: 'а́ллен',
  Heath: 'хит',
  backdoor: 'бэкдо́р',
  PM: 'пи эм',
  BOSS: 'босс',
  IR: 'ай ар',
  OFF: 'офф',
  ON: 'он',
  GRID: 'грид',
  REF: 'реф',
  LOW: 'ло́у',
  DADGAD: 'дадга́д',
  TAB: 'таб',
  Open: 'о́упен',
  Drop: 'дроп',
  XLR: 'икс эл ар',
  DI: 'ди а́й',
  GX: 'джи икс',
  TRS: 'ти ар эс',
  TS: 'ти эс',
  log: 'логарифм',
  OUTPUT: 'а́утпут',
  INPUT: 'и́нпут',
  GAIN: 'гейн',
  MASTER: 'ма́стер',
  LEVEL: 'ле́вэл',
  LINE: 'лайн',
  WAV: 'вэйв',
  Stratocaster: 'стратока́стер',
  Telecaster: 'телека́стер',
  DELAY: 'дилэ́й',
  palm: 'палм',
  mute: 'мьют',
  RETURN: 'ритёрн',
  Inst: 'инст',
  SEND: 'сенд',
  Fender: 'фе́ндер',
  USB: 'ю эс би',
  Print: 'принт',
  DAW: 'доу',
  MIDI: 'ми́ди',
  Katana: 'ката́на',
  Gen: 'джен',
  AMP: 'эмп',
  OUT: 'аут',
  CARRYOVER: 'кэ́ри о́увер',
  Helix: 'хе́ликс',
  Live: 'лайв',
  in: 'ин',
  Standard: 'ста́ндард',
  Minor: 'ма́йнор',
  Walking: 'во́кинг',
  bass: 'бэс',
  HIGH: 'хай',
  LEAD: 'лид',
  COMP: 'комп',
  ROOM: 'рум',
  action: 'э́кшен',
  Blend: 'бленд',
  Volume: 'во́льюм',
  Tone: 'тоун',
  Thru: 'сру',
  Time: 'тайм',
  Feedback: 'фи́дбэк',
  Taylor: 'те́йлор',
  Martin: 'ма́ртин',
  Gibson: 'ги́бсон',
  Depth: 'депс',
  Rate: 'рейт',
  muting: 'мью́тинг',
  hammer: 'хэ́ммер',
  POWER: 'па́уэр',
  STANDBY: 'стэ́ндба́й',
  TREBLE: 'тре́бл',
  Boost: 'буст',
  MESA: 'ме́са',
  Mark: 'марк',
  Head: 'хэд',
  SPKR: 'спи́кер',
  load: 'лоуд',
  PUSHED: 'пушт',
  PANEL: 'пэ́нэл',
  SPEAKER: 'спи́кер',
  Roland: 'ро́ланд',
  MONO: 'мо́но',
  Celestion: 'селэ́стион',
  Vintage: 'ви́нтидж',
  Marshall: 'ма́ршалл',
  Shure: 'шур',
  Royer: 'ро́йер',
  Sennheiser: 'зенха́йзер',
  silver: 'си́лвер',
  FRONT: 'фронт',
  SETTINGS: 'сэ́ттингс',
  AIRD: 'эй ар ди',
  PREAMP: 'приэ́мп',
  TYPE: 'тайп',
  DIVIDER: 'дива́йдер',
  MIXER: 'ми́кшер',
  SINGLE: 'си́нгл',
  DUAL: 'дю́ал',
  DIRECT: 'дирэ́кт',
  ASSIGN: 'эса́йн',
  SETTING: 'сэ́ттинг',
  CONTROL: 'контро́л',
  FUNCTION: 'фа́нкшн',
  PREF: 'преф',
  SYSTEM: 'си́стэм',
  TEMPO: 'тэ́мпо',
  HOLD: 'холд',
  EFFECT: 'эфе́кт',
  Stadium: 'стэ́диум',
  Native: 'нэ́йтив',
  Snapshot: 'снэ́пшот',
  NORMAL: 'но́рмал',
  BYPASS: 'байпа́с',
  true: 'тру',
  DRIVE: 'драйв',
  impulse: 'и́мпульс',
  response: 'риспо́нс',
  Loader: 'ло́удер',
  Edit: 'э́дит',
  Ableton: 'э́йблтон',
  macOS: 'мак о эс',
  Audio: 'о́дио',
  Units: 'ю́нитс',
  VST: 'ви эс ти',
  standalone: 'стэ́нд эло́ун',
  samples: 'сэ́мплы',
  Neural: 'нью́рал',
  Modeler: 'мо́делер',
  Gate: 'гейт',
  Bounce: 'баунс',
  Track: 'трэк',
  Collect: 'колэ́кт',
  Save: 'сэйв',
  Stereo: 'сте́рео',
  punch: 'панч',
  Show: 'шоу',
  Take: 'тэйк',
  Lanes: 'лэйнс',
  Copy: 'ко́пи',
  Selection: 'селэ́кшн',
  Main: 'мэйн',
  Lane: 'лэйн',
  CAGED: 'кэ́йджд',
  One: 'уан',
  Two: 'ту',
};
const gear = new Map(Object.entries(equipment).map(([k, v]) => [k.toLowerCase(), v]));
const pitches: Record<string, string> = { A: 'ля', B: 'си', C: 'до', D: 'ре', E: 'ми', F: 'фа', G: 'соль' };
const digits = [
  'ноль',
  'один',
  'два',
  'три',
  'четыре',
  'пять',
  'шесть',
  'семь',
  'восемь',
  'девять',
  'десять',
  'одиннадцать',
  'двенадцать',
  'тринадцать',
  'четырнадцать',
  'пятнадцать',
  'шестнадцать',
  'семнадцать',
  'восемнадцать',
  'девятнадцать',
  'двадцать',
];
const chapter = [
  '',
  'первая',
  'вторая',
  'третья',
  'четвёртая',
  'пятая',
  'шестая',
  'седьмая',
  'восьмая',
  'девятая',
  'десятая',
  'одиннадцатая',
  'двенадцатая',
  'тринадцатая',
  'четырнадцатая',
  'пятнадцатая',
  'шестнадцатая',
  'семнадцатая',
  'восемнадцатая',
  'девятнадцатая',
  'двадцатая',
];
export function ordinal(n: number) {
  return (
    chapter[n] ||
    (n < 30
      ? 'двадцать ' + chapter[n - 20]
      : n === 30
        ? 'тридцатая'
        : n < 40
          ? 'тридцать ' + chapter[n - 30]
          : String(n))
  );
}
const roman =
  '- I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX XXI XXII XXIII XXIV'.split(' ');
const frets = new Set(
  '04.7 05.7 06.10 06.13 09.5 09.7 09.8 16.8 20.2 20.7 20.12 21.6 27.6 27.7 27.9 33.17 40.14 53.8 58.8'.split(
    ' ',
  ),
);
const stress =
  'ладу́ лада́м ко́рпуса щипни́те поро́жек поро́жки поро́жку поро́жками поро́жков то́ника то́нику то́ники то́никой субдомина́нта домина́нта акко́рд арпе́джио арпеджиа́тор дие́з бемо́ль капода́стр капода́стра капода́стром флажоле́т флажоле́тов флажоле́ты перегру́з каде́нция медиа́тор медиа́тором полуто́н полуто́на полутоно́в интерва́л ладо́нь лиги́руйте послезву́чие послезву́чия диле́й овердра́йв подстро́йте тре́тью подста́вка корнево́й мино́р мажо́р мино́ра струна́ струне́ струну́ окта́ва ри́ффы ритми́ческий де́ка де́ки де́ку колки́ колко́в ги́бкий сусте́йн ста́ккато лега́то глуше́ние амплиту́да аппликату́ра аппликату́ры туше́ акценти́руйте кви́нтовый па́льцами це́нтов тю́нер стру́нных рефре́н хамба́кер хамба́кера ата́ка та́кта та́ктов'.split(
    ' ',
  );
const accents = new Map(stress.map((word) => [word.replaceAll('́', ''), word]));
const plural = new Intl.PluralRules('ru');
const measures: Record<string, string[]> = {
  дБ: ['децибе́л', 'децибе́ла', 'децибе́л'],
  Гц: ['герц', 'ге́рца', 'герц'],
  кГц: ['килоге́рц', 'килоге́рца', 'килоге́рц'],
  мс: ['миллисеку́нда', 'миллисеку́нды', 'миллисеку́нд'],
  с: ['секунда', 'секунды', 'секунд'],
  '%': ['процент', 'процента', 'процентов'],
  '°': ['градус', 'градуса', 'градусов'],
  мм: ['миллиметр', 'миллиметра', 'миллиметров'],
  мВ: ['милливольт', 'милливольта', 'милливольт'],
  В: ['вольт', 'вольта', 'вольт'],
  Вт: ['ватт', 'ватта', 'ватт'],
};
function measure(n: string, unit: string) {
  const f = plural.select(Number(n.replace(',', '.')));
  const name = measures[unit][f === 'one' ? 0 : f === 'few' || f === 'other' ? 1 : 2];
  if ((unit === 'мс' || unit === 'с') && !n.includes(',')) {
    if (f === 'one' || (f === 'few' && n.endsWith('2'))) {
      const v = +n % 10;
      return (+n > 10 ? String(+n - v) + ' ' : '') + (v === 1 ? 'одна' : 'две') + ' ' + name;
    }
  }
  return n + ' ' + name;
}
function speakToken(token: string, context: string, before: string): string {
  if (/^[♭♯][IViv]/.test(token)) return token[0] + ' ' + speakToken(token.slice(1), context, before);
  if (/^(maj|sus|add)\d+$/.test(token)) return gear.get(token.slice(0, 3)) + ' ' + token.slice(3);
  const found = token.match(/^([ABT])0(\d+)$/);
  if (found) return letters[found[1]] + ' ноль ' + (digits[+found[2]] || found[2]);
  if (/^[0-9x]{5,9}$/.test(token)) return [...token].map((x) => digits[+x] || 'икс').join(', ');
  const chord = token.match(/^([A-G])([♭♯#]?)(m|maj|dim|sus|add|aug|ø|°)?(\d{0,2})([♭♯]\d+)?$/);
  if (chord) {
    if (
      token.length === 1 &&
      /(букв\p{L}*|вариант\p{L}*|част\p{L}*|вход\p{L}*|режим\p{L}*|канал\p{L}*|выход\p{L}*|пример\p{L}*|запис\p{L}*|групп\p{L}*|секци\p{L}*|позиц\p{L}*|кабел\p{L}*)\s+$/iu.test(
        before,
      )
    )
      return letters[token];
    const [, base, acc, quality, num, extra] = chord;
    const kind: Record<string, string> = {
      m: 'минор',
      maj: 'мэ́йдж',
      dim: 'уменьшённый',
      sus: 'сус',
      add: 'эд',
      aug: 'увеличенный',
      ø: 'полууменьшённый',
      '°': 'уменьшённый',
    };
    return [pitches[base], acc, kind[quality], num ? digits[+num] || num : '', extra].filter(Boolean).join(' ');
  }
  const degree = token.match(/^([IVXivx]+)(°?)(7?)$/);
  if (degree && (token !== 'i' || /VI|III|I–i|ступен/.test(context)) && token !== 'x') {
    const n = roman.indexOf(degree[1].toUpperCase());
    if (n > 0)
      return [digits[n] || String(n), degree[2] ? 'уменьшённая' : '', degree[3] ? 'семь' : '']
        .filter(Boolean)
        .join(' ');
  }
  if (gear.has(token.toLowerCase())) return gear.get(token.toLowerCase())!;
  if (/^([A-Z]{1,4}|[a-z])\d*$/.test(token))
    return [...token].map((a) => letters[a.toUpperCase()] || digits[+a]).join(' ');
  if (/^[0-9]+$/.test(token)) return token;
  return token;
}
export function spoken(source: string, key = '') {
  const raw = source
    .replace(/mMaj/g, 'm мэйдж ')
    .replace(/G7alt/g, 'G7 альт')
    .replace(/Bb/g, 'B♭')
    .replace(/LAeq,15min/g, 'эль а эквивалент, пятнадцать минут')
    .replace(/alzapúa/g, 'альсапу́а')
    .replace(/soleá/g, 'солеа́')
    .replace(/compás/g, 'компа́с')
    .replace(/2i2/g, 'два ай два')
    .replace(/re-entrant/gi, 'ри э́нтрант')
    .replace(/(\d)f/g, '$1 эф')
    .replace(/(\d)L/g, '$1 эль ')
    .replace(/(\d+)\s+1\/с(?![а-яё])/giu, '$1 в секунду')
    .replace(/уд\/мин|BPM/g, 'ударов в минуту')
    .replace(/dBFS/g, 'децибел относительно полной шкалы')
    .replace(/(\d+(?:,\d+)?)\s*(Гц|кГц|дБ|мс|мм|мВ|В|Вт|%|°|с(?=[,.)]|$))(?![\p{L}\d])/gu, (_, n, m) =>
      measure(n, m),
    )
    .replace(
      /(\d+),(\d+)/g,
      (_, x, y) => x + ' запятая ' + (y.startsWith('0') ? [...y].map((z) => digits[+z]).join(' ') : y),
    )
    .replace(/(?<![A-Z\d])(\d+) *\/ *(\d+)(?!\d)/g, (_, x, y) => {
      if (!frets.has(key)) {
        if (y === '4' && +x >= 2 && +x <= 5)
          return (
            {
              '2': 'две четверти',
              '3': 'три четверти',
              '4': 'четыре четверти',
              '5': 'пять четвертей',
            } as Record<string, string>
          )[x];
        if (y === '8' && +x >= 3 && +x <= 15) return digits[+x] + ' восьмых';
        if (y === '16' && +x >= 5 && +x <= 20) return digits[+x] + ' шестнадцатых';
      }
      return (digits[+x] || x) + ' через ' + (digits[+y] || y);
    })
    .replace(/([A-G][♭♯]?[a-z]*\d*)\/(?=[A-G])/g, '$1 с басом ')
    .replace(/(?<=\d)–(?=\d)/g, ' — ')
    .replace(/(?<=\d)\s?-(?=\d)/g, ', ')
    .replace(/(?<!\d)-(?=\d)|−/g, ' минус ')
    .replace(
      /(?<![а-яё])(первой|второй|третьей|четвёртой|пятой|шестой|седьмой|восьмой|одной|другой|этой|каждой|открытой|соседней|тонкой|толстой|длины|натяжение|натяжения|колебания|звука?|звучание|строй|края|часть|диаметр|частота|длину|толщины|длина|масса|движение|высоты|номер|для|от|со|с|до) струны(?![а-яё])/gi,
      '$1 струны́',
    );
  return raw
    .replace(/[a-zA-Z0-9♯♭#°ø]+/g, (tok, offset) => speakToken(tok, raw, raw.slice(0, offset)))
    .replace(/[а-яё]+/gi, (word) => accents.get(word.toLowerCase()) || word)
    .replace(/♯|#/g, ' диез ')
    .replace(/♭/g, ' бемоль ')
    .replace(/№/g, ' номер ')
    .replace(/±/g, ' плюс минус ')
    .replace(/\+/g, ' плюс ')
    .replace(/[×·](?= *\d)/g, ' умножить на ')
    .replace(/≈/g, ' примерно ')
    .replace(/=/g, ' равно ')
    .replace(/½/g, ' половина ')
    .replace(/¼/g, ' четверть ')
    .replace(/¾/g, ' три четверти ')
    .replace(/√/g, ' корень из ')
    .replace(/²/g, ' в квадрате ')
    .replace(/[:·–—|/→]/g, ', ')
    .replace(/[()«»“”]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/ +([.,!?])/g, '$1')
    .replace(/,+/g, ',')
    .replace(/^[., ]+/, '')
    .replace(/[, ]+([.?!])/g, '$1')
    .trim();
}
