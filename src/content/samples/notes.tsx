import { formatPitchClass, noteAt, positionsFor, readPitchClass, type Position } from '../../music/guitar';
import {
  T,
  Head,
  Copy,
  Caption,
  Pick,
  Rule,
  MapFigure,
  Marker,
  tuning,
  noteLabel,
  ink,
  blue,
  paper,
  orange,
  display,
} from './print';
import { Peghead, PitchedWave } from './woodcut';

const firstTwelve = (pitch: string) => positionsFor(readPitchClass(pitch)!).filter((p) => p.fret <= 12);
const allA = firstTwelve('A');
const allD4 = firstTwelve('D').filter((p) => p.octave === 4);
const tint = (p: Position) => (p.octave === 2 ? orange : p.octave === 3 ? blue : ink);

function OpenStrings() {
  return (
    <>
      <Head lines={['ОДНА НОТА', 'НА РАЗНЫХ', 'СТРУНАХ']} size={66} y={143} />
      <Peghead />
      <Copy
        y={358}
        lines={[
          'На гитаре звук одной высоты можно взять',
          'в разных местах. Начните со струн. Самая',
          'тонкая струна — первая, толстая — шестая.',
        ]}
      />
      <Caption y={466}>СТАНДАРТНЫЙ СТРОЙ</Caption>
      <rect x={42} y={481} width={516} height={104} fill={blue} />
      {tuning.map((p, i) => (
        <g key={p.string}>
          {i > 0 && <path d={`M${42 + i * 86} 493v78`} stroke={paper} strokeWidth={1} opacity={0.5} />}
          <Caption x={85 + i * 86} y={512} fill={paper} anchor="middle">
            {p.string}
          </Caption>
          <T x={85 + i * 86} y={561} fill={paper} font={display} size={38} weight={650} anchor="middle">
            {noteLabel(p)}
          </T>
        </g>
      ))}
      <Copy
        y={627}
        lines={['Если не прижимать струну к грифу, она', 'называется открытой. Сыграйте пятую (ля).']}
      />
    </>
  );
}

function Locate() {
  return (
    <>
      <Head lines={['ЛЯ НА ГРИФЕ']} />
      <Pick x={501} y={120} label="A" />
      <Copy
        y={199}
        lines={[
          'На схеме первая струна сверху. Цифры',
          'слева обозначают струны, над схемой —',
          'лады. Ноль означает открытую струну.',
        ]}
      />
      <MapFigure y={329} marks={allA} tint={tint} />
      <g transform="translate(0 570)">
        {['Большая', 'Малая', 'Первая'].map((label, i) => {
          const p = allA.find((p) => p.octave === 2 + i)!;
          return (
            <g key={p.midi}>
              <Marker x={61 + 170 * i} y={0} label={noteLabel(p)} radius={19} color={tint(p)} />
              <T x={89 + 170 * i} y={6} size={19} weight={650}>
                {label}
              </T>
            </g>
          );
        })}
      </g>
      <Copy
        y={627}
        lines={['Буква A означает ля. Цифра после буквы', 'указывает октаву. Найдите обе отметки A2.']}
      />
    </>
  );
}

function Unison() {
  return (
    <>
      <Head lines={['УНИСОН']} />
      <Pick x={501} y={120} label="A2" />
      <Copy
        y={198}
        lines={[
          'Сыграйте открытую пятую струну. Затем',
          'прижмите шестую на пятом ладу и сыграйте',
          'её. На настроенной гитаре высота совпадёт.',
        ]}
      />
      <MapFigure y={332} marks={allA.filter((p) => p.octave === 2)} tint={tint} end={5} />
      <Caption y={570} fill={blue}>
        СРАВНИТЕ НА СЛУХ
      </Caption>
      <Copy
        y={604}
        lines={[
          'Такое совпадение высоты называют унисоном.',
          'Послушайте, как меняется окраска звука,',
          'или тембр, при переходе на другую струну.',
        ]}
      />
    </>
  );
}

function Octave() {
  const low = noteAt(5, 0),
    high = noteAt(5, 12);
  return (
    <>
      <Head lines={['ОКТАВА']} />
      <Pick x={501} y={120} label="+12" />
      <Copy
        y={198}
        lines={[
          'Останьтесь на пятой струне. Сыграйте её',
          'открытой, а потом прижмите на 12-м ладу.',
          'Снова ля, но на октаву выше.',
        ]}
      />
      <Rule y={296} />
      {[low, high].map((p, i) => (
        <g key={p.fret} transform={`translate(0 ${i * 92})`}>
          <T x={42} y={358} font={display} weight={700} size={50} fill={i ? blue : '#BF3F0A'}>
            {noteLabel(p)}
          </T>
          <PitchedWave x={135} y={340} cycles={2 * (i + 1)} color={tint(p)} />
          <Caption x={556} y={347} anchor="end">
            {i ? 'ЛАД 12' : 'ЛАД 0'}
          </Caption>
        </g>
      ))}
      <Rule y={476} />
      <Copy y={521} lines={['За одно и то же время струна теперь', 'совершает вдвое больше колебаний.']} />
      <Copy
        y={606}
        lines={[
          'Один лад — один полутон. Двенадцать',
          'полутонов составляют октаву. На многих',
          'гитарах 12-й лад отмечен двумя точками.',
        ]}
      />
    </>
  );
}

function Moving() {
  const a = [noteAt(4, 7), noteAt(3, 2)],
    d = [noteAt(3, 7), noteAt(2, 3)];
  return (
    <>
      <Head lines={['СМЕНА СТРУНЫ']} size={62} />
      <Copy
        y={196}
        lines={[
          'Перенесите A3 с четвёртой струны на третью.',
          'Чтобы высота осталась той же, сдвиньтесь',
          'на пять ладов в сторону порожка.',
        ]}
      />
      <MapFigure end={7} y={318} marks={[...a, ...d]} tint={(p) => (a.includes(p) ? blue : orange)} />
      <Caption y={549} fill={blue}>
        ОСОБАЯ ПАРА • СТРУНЫ 3 И 2
      </Caption>
      <Copy
        y={587}
        lines={[
          'Теперь возьмите ре (D4) на третьей струне,',
          'лад 7. На второй струне звук D4 находится',
          'на третьем ладу. Здесь сдвиг в четыре лада.',
        ]}
      />
    </>
  );
}

function Find() {
  return (
    <>
      <Head lines={['ВАША ОЧЕРЕДЬ']} size={62} />
      <Copy
        y={195}
        lines={[
          'Закройте карту со страницы 2. Найдите все ля',
          'от открытых струн до 12-го лада включительно.',
          'На распечатке отметьте их карандашом.',
        ]}
      />
      <MapFigure marks={[]} y={326} />
      <Rule y={550} />
      <Caption y={584} fill={blue}>
        ПРОВЕРЬТЕ НА ИНСТРУМЕНТЕ
      </Caption>
      <Copy
        y={619}
        lines={['Где высота совпала? Между какими точками', 'октава? Сверьте ответы на следующем листе.']}
      />
    </>
  );
}

function Answers() {
  return (
    <>
      <Head lines={['СВЕРКА']} />
      <Pick x={501} y={120} label={String(allA.length)} />
      <Copy
        y={197}
        lines={['В пределах этой карты семь позиций ля.', 'В каждой строке таблицы высота одинакова.']}
      />
      <rect x={42} y={263} width={516} height={52} fill={ink} />
      <Caption x={61} y={295} fill={paper}>
        ЗВУК
      </Caption>
      <Caption x={161} y={295} fill={paper}>
        СТРУНА / ЛАД
      </Caption>
      {[2, 3, 4].map((o, i) => {
        const positions = allA.filter((p) => p.octave === o).reverse();
        return (
          <g key={o} transform={`translate(0 ${i * 72})`}>
            <T x={61} y={365} font={display} size={36} weight={700} fill={blue}>
              {noteLabel(positions[0])}
            </T>
            {positions.map((p, j) => (
              <Caption key={p.string} x={161 + j * 137} y={360} size={22}>
                {p.string} / {p.fret}
              </Caption>
            ))}
            <Rule y={387} weight={1} />
          </g>
        );
      })}
      <Copy
        y={584}
        lines={[
          'Сравните A2 с A3 и A3 с A4. В каждой паре',
          'одна октава. Между A2 и A4 их две. Если',
          'пропустили точку, проверьте края схемы.',
        ]}
      />
    </>
  );
}

function Next() {
  return (
    <>
      <Head lines={['НОВАЯ ОПОРА']} size={63} />
      <Copy
        y={194}
        lines={[
          'Проверьте, получится ли найти другую ноту.',
          'Сыграйте ре (D4) на третьей струне, лад 7.',
          'Найдите ещё два места с той же высотой.',
        ]}
      />
      <MapFigure y={316} step={34} marks={[noteAt(3, 7)]} />
      <Copy
        y={540}
        lines={['Оставайтесь в пределах 12 ладов. Попробуйте', 'повторить задание через неделю без карты.']}
      />
      <g>
        <rect x={42} y={597} width={516} height={72} fill={blue} />
        <Caption fill={paper} x={59} y={625}>
          ОТВЕТ / {formatPitchClass(allD4[0].pitchClass, 'ru').toUpperCase()} • СТРУНА / ЛАД
        </Caption>
        <T fill={paper} x={59} y={654} size={20} weight={650}>
          {allD4
            .filter((p) => p.string !== 3)
            .reverse()
            .map((p) => `${p.string} / ${p.fret}`)
            .join('   и   ')}
        </T>
      </g>
    </>
  );
}

export const notes = [OpenStrings, Locate, Unison, Octave, Moving, Find, Answers, Next] as const;
