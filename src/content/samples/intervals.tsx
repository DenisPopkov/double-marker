import { noteAt } from '../../music/guitar';
import { Caption, Copy, Head, MapFigure, Pick, Rule, T, blue, display, ink, orange, paper } from './print';

function Thirds() {
  return (
    <>
      <Head lines={['ДВЕ ТЕРЦИИ']} />
      <Pick x={497} y={121} label="3" />
      <Copy
        y={195}
        lines={[
          'Ля, си, до — три ступени, если считать обе',
          'границы. Между ля и до — терция. Сколько',
          'полутонов нужно пройти по струне?',
        ]}
      />
      <MapFigure
        marks={[noteAt(3, 2), noteAt(3, 5), noteAt(3, 6)]}
        end={6}
        y={319}
        step={35}
        tint={(p) => (p.fret === 2 ? ink : p.fret === 5 ? orange : blue)}
      />
      <Caption y={549}>ТРЕТЬЯ СТРУНА • ОДИН ЛАД = ОДИН ПОЛУТОН</Caption>
      <Copy
        y={589}
        lines={[
          'Между ля и до три полутона. Это малая',
          'терция. Между ля и до-диез (C#) — четыре.',
          'Это большая терция. Сыграйте и сравните.',
        ]}
      />
    </>
  );
}

function Transfer() {
  return (
    <>
      <Head lines={['НА ДВУХ СТРУНАХ']} size={58} />
      <Copy
        y={191}
        lines={[
          'Возьмите ля (A3) и до-диез (C#4) на двух',
          'соседних струнах. Это та же большая терция.',
          'Сравните два варианта расположения.',
        ]}
      />
      <MapFigure
        marks={[noteAt(4, 7), noteAt(3, 6), noteAt(3, 2), noteAt(2, 2)]}
        tint={(p) => (p.fret === 2 ? blue : orange)}
        y={315}
        end={7}
        step={36}
      />
      <Caption y={544}>КАК МЕНЯЕТСЯ ФОРМА</Caption>
      <Copy
        y={580}
        lines={[
          'На струнах 4 и 3 перейдите с лада 7 на лад 6.',
          'На струнах 3 и 2 останьтесь на ладу 2. Между',
          'этими открытыми струнами четыре полутона,',
          'между остальными соседними — пять.',
        ]}
      />
    </>
  );
}

function Exercise() {
  return (
    <>
      <Head lines={['ТЕРЦИЯ ОТ РЕ']} size={61} />
      <Pick x={502} y={120} label="+4" />
      <Copy
        y={193}
        lines={[
          'Найдите большую терцию вверх от ре (D4).',
          'Для каждой точки возьмите верхний звук',
          'на соседней более тонкой струне.',
        ]}
      />
      <MapFigure y={315} end={7} step={35} marks={[noteAt(3, 7), noteAt(2, 3)]} tint={() => orange} />
      <Rule y={527} />
      <Caption y={565} fill={blue}>
        ПРОВЕРЬТЕ СВОЮ ВЕРСИЮ
      </Caption>
      <Copy
        y={603}
        lines={[
          'Сдвиньтесь на четыре лада к корпусу гитары',
          'по той же струне. Сравните высоту со звуком',
          'на соседней струне.',
        ]}
      />
    </>
  );
}

function Solution() {
  return (
    <>
      <Head lines={['ПРОВЕРКА']} size={63} />
      <Pick x={497} y={120} label="F#4" />
      <Copy
        y={193}
        lines={[
          'В обоих случаях верхний звук — фа-диез (F#4).',
          'От ре до фа-диез три ступени и четыре',
          'полутона. Это большая терция.',
        ]}
      />
      <MapFigure
        y={315}
        end={7}
        step={35}
        marks={[noteAt(3, 7), noteAt(2, 7), noteAt(2, 3), noteAt(1, 2)]}
        tint={(p) => (p.fret === 7 ? orange : blue)}
      />
      <rect x={42} y={525} width={516} height={45} fill={ink} />
      <T x={59} y={554} fill={paper} weight={600} size={19}>
        Струны 3 и 2
      </T>
      <T x={307} y={554} fill={paper} weight={600} size={19}>
        Струны 2 и 1
      </T>
      <T x={56} y={636} font={display} weight={700} size={48}>
        7 И 7
      </T>
      <T x={305} y={636} font={display} weight={700} size={48} fill={blue}>
        3 И 2
      </T>
      <Caption x={59} y={665}>
        ЛАДЫ
      </Caption>
      <Caption x={307} y={665}>
        ЛАДЫ
      </Caption>
    </>
  );
}

export const intervals = [Thirds, Transfer, Exercise, Solution] as const;
