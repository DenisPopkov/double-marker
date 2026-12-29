import { fretBoundary } from '../../music/guitar';
export const parts = [
  { label: 'Головка и колки', from: [686, 122], to: [664, 54] },
  { label: 'Верхний порожек', from: [603, 130], to: [560, 54] },
  { label: 'Гриф и накладка', from: [404, 130], to: [382, 54] },
  { label: 'Корпус гитары', from: [75, 81], to: [34, 34] },
  { label: 'Отверстие с розеткой', from: [196, 189], to: [268, 261] },
  { label: 'Подставка и порожек', from: [112, 205], to: [74, 261] },
];

export const plugs = [
  ['TS', 'Два контакта', 'Одна полоска'],
  ['TRS', 'Три контакта', 'Две полоски'],
];

export function GuitarDrawing() {
  return (
    <svg
      data-dm-reflect=""
      viewBox="0 0 744 302"
      aria-label="Акустическая гитара. Струны протянуты от колков на головке грифа до подставки на корпусе."
      role="img"
    >
      <defs>
        <linearGradient id="spruce" x1="0%" x2="65%" y1="0%" y2="100%">
          <stop stopColor="#ed833e" />
          <stop offset=".5" stopColor="#ffc86e" />
          <stop offset="1" stopColor="#ea7638" />
        </linearGradient>
        <pattern id="pore" patternUnits="userSpaceOnUse" width="41" height="11">
          <path d="M0 1h41M0 4.5h41M0 6h41M0 9.5h41" stroke="#521d13" strokeWidth=".6" opacity=".29" />
        </pattern>
        <path
          id="shape"
          d="M24 151C22 44 104 14 162 55C209 88 224 41 288 82Q310 97 314 123V179Q310 205 288 220C224 261 209 214 162 247C104 288 22 258 24 151Z"
        />
      </defs>
      <use href="#shape" x="0" y="6" fill="#662919" stroke="#191718" strokeWidth="4" />
      <use href="#shape" fill="url(#spruce)" stroke="#191718" strokeWidth="4" />
      <use href="#shape" fill="url(#pore)" />
      <path
        d="M161 197C187 218 233 198 238 175L269 176Q278 213 221 226C183 236 149 215 161 197"
        fill="#552117"
      />
      <circle cx="196" cy="151" r="44" fill="#2e1c16" stroke="#481f12" strokeWidth="1" />
      <circle cx="196" cy="151" r="40" fill="#171515" stroke="#ffe099" strokeWidth="4" />
      <circle cx="196" cy="151" r="40" fill="none" stroke="#56362a" strokeWidth="3" strokeDasharray="1.5 3.5" />
      <path d="M99 96L126 96 126 206 99 206Q107 181 99 160L94 151Q106 133 99 96Z" fill="#221719" />
      <path d="M116 124L121 178" stroke="#fff4db" strokeWidth="4" />
      <path d="M232 128L607 135V167L232 174Z" stroke="#191818" fill="#402922" strokeWidth="3" />
      {Array.from({ length: 20 }, (_, i) => {
        const x = 603 - fretBoundary(i + 1) * 484;
        const h = (603 - x) * 0.019 + 15;
        return <path key={i} d={'M' + x + ' ' + (151 - h) + 'v' + h * 2} stroke="#b29d88" strokeWidth="2" />;
      })}
      <path d="M601 134V168" stroke="#f6e9c6" strokeWidth="5" />
      <path
        d="M605 134L632 122 719 115 717 187 632 180 605 168Z"
        stroke="#161414"
        fill="#5b2c1e"
        strokeWidth="3"
      />
      {Array.from({ length: 6 }, (_, i) => {
        const p = i < 3 ? i : 5 - i;
        const x = 641 + p * 30;
        const y = i < 3 ? 132 - p * 1.7 : 170 + p * 1.7;
        const side = i < 3 ? -1 : 1;
        const first = 151 + (i - 2.5) * 7.1;
        const nut = 151 + (i - 2.5) * 4.8;
        return (
          <g key={i}>
            <path d={'M' + x + ' ' + y + 'v' + side * 21} stroke="#191719" strokeWidth="5" />
            <rect
              x={x - 9}
              y={y + side * 22 - 6}
              width="18"
              height="12"
              rx="4"
              stroke="#191719"
              fill="#f5edcc"
              strokeWidth="2.2"
            />
            <circle cx={x} cy={y} r="5" fill="#f3debd" stroke="#211f1a" strokeWidth="2" />
            <circle cx="106" cy={first} r="2.45" fill="#f5efdc" />
            <path
              d={'M106 ' + first + 'L603 ' + nut + ' L' + x + ' ' + y}
              fill="none"
              stroke="#fffadd"
              strokeWidth={2 - i * 0.22}
            />
          </g>
        );
      })}
      {parts.map(({ from, to }, i) => (
        <g key={i}>
          <path d={'M' + from.join(' ') + 'L' + to.join(' ')} stroke="#151412" strokeWidth="2" fill="none" />
          <circle cx={from[0]} cy={from[1]} r="4.5" stroke="#171412" strokeWidth="2" fill="#fff" />
          <circle cx={to[0]} cy={to[1]} r="19" fill="#2046a8" />
          <text
            x={to[0]}
            y={to[1] + 8}
            fontFamily="Golos, sans-serif"
            fontWeight="600"
            fontSize="23"
            textAnchor="middle"
            fill="white"
          >
            {i + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function PlugDrawing({
  plug,
  title,
  detail,
  i,
}: {
  plug: string;
  title: string;
  detail: string;
  i: number;
}) {
  return (
    <svg viewBox="0 0 475 100" role="img" aria-label={title + '. ' + detail}>
      <defs>
        <linearGradient id={'metal-' + plug} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#6e7988" />
          <stop offset=".24" stopColor="#fffdfa" />
          <stop offset=".42" stopColor="#a9afbc" />
          <stop offset=".85" stopColor="#5e6470" />
          <stop offset=".98" stopColor="#d4d3cc" />
        </linearGradient>
        <pattern id={'lines-' + plug} width="4" height="8" patternUnits="userSpaceOnUse">
          <path d="M0 0L4 4 0 8M4 0L0 4 4 8" fill="none" stroke="#19202c" opacity=".68" />
        </pattern>
      </defs>
      <rect x="0" y="39" width="82" height="22" fill="#121212" />
      <path d="M47 36L126 23V77L47 64Z" stroke="#080808" strokeWidth="3" fill="#272931" />
      <g fill={'url(#metal-' + plug + ')'} stroke="#161615" strokeWidth="2.8">
        <path d="M107 22L121 16H228V84H121L107 78Z" />
        <rect x="119" y="16" width="76" height="68" fill={'url(#lines-' + plug + ')'} />
        <path d="M229 31H243V69H229Z" />
        <path d="M243 35H400Q418 46 426 37Q435 30 446 36L466 47Q471 50 466 53L446 64Q435 70 426 63Q418 54 400 65H243Z" />
      </g>
      {(i === 0 ? [394] : [394, 332]).map((x) => (
        <g key={x}>
          <rect x={x} y="34" width="8" height="32" fill="#111" />
          <path d={'M' + (x + 4) + ' 28l-9 -16h18ZM' + (x + 4) + ' 72l-9 16h18Z'} fill="#2046a8" />
        </g>
      ))}
    </svg>
  );
}

export function FingerDrawing() {
  return (
    <svg
      data-dm-reflect=""
      viewBox="0 0 700 240"
      role="img"
      aria-label="Струна прижата кончиком пальца рядом с металлической ладовой проволокой со стороны головки грифа."
    >
      <rect x="8" y="153" width="684" height="38" fill="#392720" />
      {[112, 389, 639].map((x) => (
        <path
          key={x}
          d={'M' + (x - 12) + ' 153v-12a12 12 0 1 1 24 0v12Z'}
          stroke="#121212"
          fill="#c3c1b8"
          strokeWidth="3"
        />
      ))}
      <path
        d="M8 104L112 112L327 139Q337 140 353 136L389 127L692 98"
        fill="none"
        stroke="#171a1d"
        strokeWidth="4.5"
      />
      <path d="M282 13L287 83C290 166 384 148 374 66L370 9" fill="#ffac69" stroke="#171a1d" strokeWidth="3" />
      <path
        d="M329 30L333 103M318 85L333 103L345 83"
        stroke="#161717"
        fill="none"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d="M515 63H449L395 118" stroke="#2046a8" strokeWidth="2.5" fill="none" />
      <g fill="#2046a8" fontFamily="Golos, sans-serif" fontSize="24" fontWeight="600">
        <text x="524" y="70">
          Лад
        </text>
        <text x="10" y="226">
          К головке
        </text>
        <text x="689" y="226" textAnchor="end">
          К корпусу
        </text>
      </g>
    </svg>
  );
}

export function WindingDrawing() {
  return (
    <svg
      role="img"
      aria-label="Сердечник внутри струны и плотно навитая вокруг него обмотка"
      viewBox="0 0 640 175"
    >
      <defs>
        <linearGradient id="core" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#484949" />
          <stop offset=".3" stopColor="#fff7dc" />
          <stop offset="1" stopColor="#777369" />
        </linearGradient>
        <linearGradient id="copper" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#854d1b" />
          <stop offset=".28" stopColor="#ffe998" />
          <stop offset=".8" stopColor="#af5d16" />
          <stop offset="1" stopColor="#804521" />
        </linearGradient>
      </defs>
      <rect x="10" y="96" width="620" height="27" rx="3" fill="url(#core)" stroke="#151718" strokeWidth="2" />
      {Array.from({ length: 21 }, (_, i) => (
        <rect
          key={i}
          x={12 + i * 16}
          y="79"
          width="17"
          height="60"
          rx="8.5"
          transform={'skewX(-7) translate(12 0)'}
          fill="url(#copper)"
          stroke="#321d10"
          strokeWidth="1.5"
        />
      ))}
      <path d="M129 43L173 73M491 44L467 88" fill="none" stroke="#171a1d" strokeWidth="2.5" />
      <g fontFamily="Golos, sans-serif" fontSize="27" fontWeight="600" fill="#2046a8">
        <text x="30" y="34">
          Обмотка
        </text>
        <text x="414" y="34">
          Сердечник
        </text>
      </g>
    </svg>
  );
}
