import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { glossary } from '../../server/school/terms/rows';
import { spoken } from './pronounce';

const pronunciation: Record<string, string> = {
  vihuela: 'Виуэ́ла',
  progress: 'Плато́',
  phrase: 'Музыка́льная фра́за',
  frame: 'Кадр',
  solo: 'Со́ло',
  drone: 'Бурдо́н',
  compas: 'Компа́с',
  rasgueado: 'Расгеа́до',
  flamenco: 'Фламе́нко',
  reggae: 'Ре́гги',
  country: 'Ка́нтри',
  bossa: 'Босано́ва',
  ambient: 'Э́мбиент',
  shoegaze: 'Шуге́йз',
  metal: 'Мета́л',
  'death-metal': 'Дэт мета́л',
  funk: 'Фанк',
  pickup: 'Звукоснима́тель',
  piezo: 'Пьезода́тчик',
  impedance: 'Импеда́нс',
  'chorus-effect': 'Хо́рус',
  flanger: 'Фле́нджер',
  distortion: 'Дисто́ршн',
  pedalboard: 'Педалбо́рд',
  'fx-loop': 'Петля́ эффе́ктов',
  preset: 'Пресе́т',
  looper: 'Лу́пер',
  eq: 'Эквала́йзер',
  reverb: 'Ревербера́ция',
  octaver: 'Окта́вер',
  convolution: 'Свёртка',
  mix: 'Сведе́ние',
  soundcheck: 'Са́ундче́к',
  cardioid: 'Кардио́ида',
  setlist: 'Сетли́ст',
  clipping: 'Кли́ппинг',
  plugin: 'Пла́гин',
  reamp: 'Реа́мпинг',
  pima: 'Обозначе́ния пэ, и, эм, а',
  down: 'Да́унстро́к',
  up: 'А́пстро́к',
  bottleneck: 'Сла́йдовая тру́бка',
  tirando: 'Тира́ндо',
  apoyando: 'Апоя́ндо',
  hammer: 'Ха́ммер',
  'pull-off': 'Пул о́фф',
  fingerstyle: 'Фи́нгерста́йл',
  'palm-mute': 'Палм мьют',
  flageolet: 'Флажоле́т',
  artificial: 'Иску́сственный флажоле́т',
  vibrato: 'Вибра́то',
  tremolo: 'Тре́моло',
  trill: 'Трель',
  cadence: 'Када́нс',
  legato: 'Лега́то',
  staccato: 'Стакка́то',
  tapping: 'Тэ́ппинг',
  pluck: 'Щипо́к',
  barre: 'Баррэ́',
  peg: 'Коло́к',
  fret: 'Лад',
  pitch: 'Высота́ зву́ка',
  timbre: 'Тембр',
  capo: 'Капода́стр',
  sustain: 'Сусте́йн',
  natural: 'Бека́р',
  ionian: 'Иони́йский лад',
  aeolian: 'Эоли́йский лад',
  dorian: 'Дори́йский лад',
  phrygian: 'Фриги́йский лад',
  locrian: 'Локри́йский лад',
  lydian: 'Лиди́йский лад',
  mixolydian: 'Миксолиди́йский лад',
  sixth: 'Се́кста',
  seventh: 'Се́птима',
  third: 'Те́рция',
  octave: 'Окта́ва',
  tritone: 'Трито́н',
  shuffle: 'Ша́ффл',
  pentatonic: 'Пентато́ника',
  syncopation: 'Синко́па',
  nut: 'Ве́рхний поро́жек',
  sharp: 'Дие́з',
  flat: 'Бемо́ль',
  saddle: 'Седло́',
  decay: 'Затуха́ние',
};
export function spokenTerms() {
  return glossary.map(({ id, name, brief }) => {
    const title = pronunciation[id] ?? spoken(name);
    const body = spoken(
      brief
        .replace('E A D G B E', 'ми, ля, ре, соль, си, ми')
        .replace('линии 0', 'линии ноль')
        .replace('Знак ♭', 'Знак бемоль')
        .replace('Знак ♯', 'Знак диез')
        .replace('V ступень', 'Пятая ступень')
        .replace('C/E', 'до мажор с басом ми')
        .replace('Cmaj7', 'до мэйдж семь')
        .replace('C7', 'до семь')
        .replace('в 12 полутонов', 'в двенадцать полутонов'),
    );
    const lines = [title + '.', body];
    if (/[A-Za-z♮♭♯]/.test(lines.join(' '))) throw Error(id + ' · ' + lines.join(' '));
    const source = createHash('sha256').update(JSON.stringify(lines)).digest('hex');
    return { id, name, lines, source };
  });
}

if (process.argv[1]?.endsWith('/terms.ts')) {
  const dir = process.argv[2] || '.work/voice';
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const terms = spokenTerms();
  writeFileSync(join(dir, 'terms.json'), JSON.stringify(terms, null, 2) + '\n');
  console.log(terms.length, 'статей для синтеза');
}
