import { useId } from 'react';
import { fretBoundary } from '../music/guitar';
import { openStrings } from './intro-state';

const blue = '#183e9e';
const ink = '#101e3f';
const paper = '#fffcf0';
const yellow = '#ffd600';
const orange = '#ff632e';
const soft = '#b5cdfb';

// The same three-a-side headstock marks the entry both in the book and in the introductory exercise.
export function IntroMark() {
  return (
    <svg viewBox="0 0 100 100" fill="none" aria-hidden="true">
      <g transform="rotate(20 48 46)" stroke={ink} strokeWidth="2.7" strokeLinejoin="round">
        <path d="M34 106V66L24 10Q39 13 50 5Q61 13 76 10L66 66V106" fill={yellow} />
        {[0, 1].map((side) => (
          <g key={side} transform={side ? 'translate(100 0) scale(-1 1)' : undefined}>
            {[0, 1, 2].map((i) => (
              <g key={i} transform={'translate(' + i * 3 + ' ' + i * 16 + ')'}>
                <path d="M17 22H31" strokeWidth="5" />
                <rect x="10" y="16" width="10" height="12" rx="3" fill={paper} />
                <circle cx="36" cy="22" r="5" fill={paper} />
              </g>
            ))}
          </g>
        ))}
        <path
          d="M36 22L48 66V106M39 38L43 66V106M42 54L39 66V106M64 22L52 66V106M61 38L57 66V106M58 54L61 66V106"
          strokeWidth="1.65"
        />
        <path d="M34 65H66V70H34Z" fill={paper} />
      </g>
    </svg>
  );
}

// Front view facing a right-handed player. The bridge is on the left.
function Guitar({ electric }: { electric: boolean }) {
  const body = electric
    ? 'M184 122C203 105 227 57 208 61C174 67 165 92 128 79C63 47 37 64 38 129C38 192 63 202 110 185C158 168 158 201 185 193C201 188 168 166 184 141Z'
    : 'M209 130C209 87 181 76 156 83C111 95 106 51 60 72C14 92 23 194 74 195C111 196 118 159 156 177C182 188 209 170 209 130Z';
  const wire = (n: number) => 377 - 299 * fretBoundary(n);
  return (
    <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
      <path d={body} transform="translate(-3 6)" fill={blue} />
      <path d={body} fill={yellow} />
      {electric ? (
        <>
          <path d="M99 143L108 96C140 88 170 101 201 79L169 131L163 164L122 171Z" fill={paper} />
          {[111, 145].map((x) => (
            <rect key={x} x={x} y="111" width="12" height="37" rx="3" fill={blue} />
          ))}
          {[116, 142].map((x) => (
            <circle key={x} cx={x} cy="158" r="5" fill={paper} />
          ))}
        </>
      ) : (
        <>
          <path d={body} fill="none" strokeWidth="1.2" transform="translate(6 6.5) scale(.95)" />
          <path d="M140 154Q114 149 112 121Q97 143 109 163Q123 172 140 154Z" fill={orange} />
          <circle cx="139" cy="130" r="26" fill={paper} />
          <circle cx="139" cy="130" r="21" fill={ink} />
        </>
      )}
      <rect x="67" y="105" width="17" height="50" rx="4" fill={ink} />
      <path d="M168 115L379 120V140L168 145Z" fill={blue} />
      {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
        <line
          key={n}
          x1={wire(n)}
          x2={wire(n)}
          y1={120 - (377 - wire(n)) / 42}
          y2={140 + (377 - wire(n)) / 42}
          stroke={paper}
          strokeWidth="1.2"
        />
      ))}
      {[3, 5, 7, 9, 12, 15, 17, 19].map((n) => (
        <g key={n} fill={yellow} stroke="none">
          {(n === 12 ? [124, 136] : [130]).map((cy) => (
            <circle key={cy} cx={(wire(n - 1) + wire(n)) / 2} cy={cy} r="2.8" />
          ))}
        </g>
      ))}
      <path d="M377 120L442 109Q437 130 442 151L377 140Z" fill={orange} />
      {[0, 1].map((side) => (
        <g key={side} transform={side ? 'translate(0 260) scale(1 -1)' : undefined}>
          {[0, 1, 2].map((i) => (
            <g key={i} transform={'translate(' + i * 16 + ' ' + -i * 2.5 + ')'}>
              <path d="M396 109V121" strokeWidth="4.5" />
              <rect x="391" y="104" width="10" height="6" rx="2" fill={paper} />
              <circle cx="396" cy="124" r="3" fill={paper} />
            </g>
          ))}
        </g>
      ))}
      <rect x="375" y="119" width="5" height="22" fill={paper} />
      {openStrings.map(({ string }, i) => (
        <line
          key={string}
          x1="77"
          x2="377"
          y1={119 + i * 4.4}
          y2={123 + i * 2.8}
          stroke={paper}
          strokeWidth={1.5 - i * 0.19}
        />
      ))}
    </g>
  );
}

function Player({ electric }: { electric: boolean }) {
  return (
    <>
      <path
        d="M151 0H225L228 28Q269 36 284 43Q316 57 330 123L280 142L268 231L105 230L81 133L41 108Q51 43 93 37L144 26Z"
        fill={blue}
      />
      <path d="M146 -5L142 27Q172 74 229 28L223 -5" fill={paper} />
      <path
        d="M129 30Q172 91 244 31M101 61Q94 73 92 106M279 66Q268 96 282 124"
        fill="none"
        stroke={soft}
        strokeWidth="1.9"
      />
      <path d="M57 284Q56 212 98 194Q155 173 198 226Q250 173 288 192Q346 218 324 284" fill={soft} />
      <path d="M198 226V269" fill="none" />
      <path
        d="M281 127L294 172Q298 188 291 205L271 212Q262 222 267 231Q271 236 276 231L287 225L287 252Q290 261 296 254L299 250Q305 264 312 251Q320 259 326 245L332 222Q334 213 327 202L332 174L321 112Z"
        fill={paper}
      />
      <path d="M299 249L300 233M312 250L314 233M326 244L326 233" fill="none" strokeWidth="1.8" />
      <g transform="translate(16 69) rotate(-12 130 130)">
        <Guitar electric={electric} />
      </g>
      <path
        d="M40 109L46 87L93 104L87 119Q115 158 157 181L174 192Q183 205 177 214L166 227Q159 232 156 226L158 215L150 208Q153 219 147 222Q135 218 134 205Q54 170 39 145Q31 128 40 109Z"
        fill={paper}
      />
      <path d="M143 202L153 207M176 200L167 209L164 222" fill="none" strokeWidth="1.7" />
      <path d="M80 86L93 105L42 88M295 122L330 107" fill="none" stroke={soft} />
      <g fill="none" stroke={orange} strokeWidth="5">
        <path d="M111 255Q137 233 173 245M87 134Q114 160 134 168" />
      </g>
    </>
  );
}

function Pick() {
  return (
    <>
      <g stroke={blue} strokeWidth="2" opacity=".65">
        <path d="M15 234H465M15 256H465" />
      </g>
      <path
        d="M3 59Q127 74 208 78Q289 83 322 135Q347 163 326 184Q307 205 280 193L215 153L164 191Q140 206 106 199L3 176"
        fill={soft}
      />
      <path d="M58 135L138 109Q188 100 208 127L242 173C252 196 236 206 220 195L190 173" fill={paper} />
      <path d="M51 155L119 133Q146 124 167 151L199 186C211 205 190 212 175 202L145 184" fill={paper} />
      <path d="M50 178L101 167Q120 164 131 176L154 200Q164 217 143 215L114 202L43 195" fill={paper} />
      <path d="M122 82Q236 49 297 95L343 146Q364 178 342 195Q324 213 300 193L258 154L205 154" fill={paper} />
      <path d="M302 190Q313 176 336 181M240 85Q262 109 261 143" fill="none" strokeWidth="1.8" />
      <path
        d="M239 101C233 85 247 73 267 72C300 68 339 74 353 89Q366 104 343 154L314 219Q311 226 306 221L251 132Z"
        fill={yellow}
      />
      <path
        d="M-5 45Q67 67 102 69L198 79Q231 76 250 86L328 122C362 144 341 192 309 192Q290 192 266 181L198 146Q181 139 140 145L40 177L-5 190"
        fill={paper}
      />
      <path
        d="M273 113Q307 116 324 139Q329 152 311 162Q287 160 257 147Q258 124 273 113Z"
        fill={soft}
        strokeWidth="1.7"
      />
      <path d="M212 97Q220 109 207 132M202 97Q211 111 199 128" fill="none" strokeWidth="1.7" />
      <path d="M309 200L309 219" stroke={orange} strokeWidth="5" />
      <path d="M383 195V249L373 238M383 249L393 238" stroke={blue} fill="none" strokeWidth="5" />
    </>
  );
}

function Contact() {
  return (
    <>
      <path d="M9 178H471V220H9Z" fill={soft} />
      <path d="M9 203H471V220H9Z" fill={blue} />
      {[60, 197, 344].map((x) => (
        <path
          key={x}
          transform={'translate(' + x + ' 0)'}
          d="M-5 192V178H-13C-13 145 13 145 13 178H5V192Z"
          fill={paper}
        />
      ))}
      <path d="M11 137L197 151Q226 164 235 164L344 153L471 141" fill="none" strokeWidth="5" />
      <path
        d="M298 -4C299 37 280 60 277 87L270 132Q266 164 239 162Q202 159 210 113L217 76L206 -4"
        fill={paper}
      />
      <path d="M217 73Q234 84 267 79M224 83Q241 91 259 85" fill="none" strokeWidth="1.6" />
      <path d="M223 131L226 103Q239 93 257 104L252 136Q229 142 223 131Z" fill={soft} strokeWidth="1.7" />
      <path d="M123 103V75L112 86M123 75L134 86M123 103L123 123" stroke={blue} strokeWidth="4" fill="none" />
      <path d="M115 86L123 75L131 86M115 112L123 123L131 112" stroke={blue} strokeWidth="4" fill="none" />
      <path d="M206 156Q218 163 234 164" fill="none" stroke={orange} strokeWidth="7" />
    </>
  );
}

type ArtProps = { step: number; electric: boolean; left: boolean; selected: number; playing: string };
export function IntroArt({ step, electric, left, selected, playing }: ArtProps) {
  const grid = useId();
  const mirror = left ? 'translate(480 0) scale(-1 1)' : undefined;
  const pos = (n: number) => (left ? 480 - n : n);
  return (
    <svg className="i15-drawing" viewBox="0 0 480 272" aria-hidden="true" fill={ink}>
      <pattern id={grid} width="24" height="24" patternUnits="userSpaceOnUse">
        <circle cx="12" cy="12" r="1.4" fill={blue} opacity=".13" />
      </pattern>
      <rect width="480" height="272" fill={'url(#' + grid + ')'} />
      <g stroke={ink} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" transform={mirror}>
        {step === 0 && (
          <>
            <g transform="translate(4 9) rotate(-12 240 130)">
              <Guitar electric={electric} />
            </g>
            <path d="M89 70L109 70L116 109M344 165L344 149L330 130" fill="none" stroke={blue} strokeWidth="2" />
            <circle fill={orange} cx="116" cy="109" r="5" stroke="none" />
            <circle fill={orange} cx="330" cy="130" r="5" stroke="none" />
          </>
        )}
        {step === 1 && <Player electric={electric} />}
        {step === 2 && (
          <>
            <Pick />
            <path
              d="M195 43L260 43L276 101M422 154L422 174L314 211"
              fill="none"
              stroke={blue}
              strokeWidth="2"
            />
            <circle fill={orange} cx="276" cy="101" r="5" stroke="none" />
          </>
        )}
        {step === 4 && <Contact />}
      </g>
      <g fontFamily="var(--body)" fontSize="20" fontWeight="650" textAnchor="middle">
        {step === 0 && (
          <>
            <text x={pos(70)} y="58">
              Корпус
            </text>
            <text x={pos(344)} y="191">
              Гриф
            </text>
          </>
        )}
        {step === 2 && (
          <>
            <text x={pos(154)} y="35">
              Большой палец
            </text>
            <text x={pos(420)} y="143">
              Кончик
            </text>
          </>
        )}
        {step === 3 &&
          openStrings.map(({ string, pitch, name }, i) => {
            const active = string === selected;
            return (
              <g key={string} transform={'translate(0 ' + (31 + i * 42) + ')'}>
                <circle cx={pos(41)} cy="0" r="17" fill={active ? yellow : blue} />
                <text x={pos(41)} y="7" fill={active ? ink : paper}>
                  {string}
                </text>
                <path
                  d="M76 0H333"
                  transform={mirror}
                  stroke={active ? blue : ink}
                  strokeWidth={6 - 0.95 * i}
                  strokeLinecap="round"
                />
                {playing === 's' + string && (
                  <path
                    transform={mirror}
                    d="M76 0Q200 -25 333 0Q200 25 76 0"
                    stroke={blue}
                    strokeWidth="2"
                    fill="none"
                  />
                )}
                <text fontFamily="var(--mono)" fontWeight="500" x={pos(374)} y="7">
                  {pitch}
                </text>
                <text x={pos(431)} y="7" fill={blue}>
                  {name}
                </text>
              </g>
            );
          })}
        {step === 4 && (
          <>
            <text x={pos(198)} y="250">
              5
            </text>
            <text x={pos(344)} y="250">
              4
            </text>
            <text x={pos(111)} y="57">
              Струна
            </text>
            <text x={pos(398)} y="105">
              К колкам
            </text>
            <path
              d="M351 119H446L436 111M446 119L436 127"
              transform={mirror}
              stroke={blue}
              fill="none"
              strokeWidth="3"
            />
          </>
        )}
        {step === 5 && (
          <>
            <path d="M60 126H420" strokeWidth="2" stroke={blue} />
            <text x="240" y="49">
              Считайте ровно
            </text>
            {['5 / 0', 'Стоп', '6 / 5', 'Стоп'].map((name, i) => (
              <g key={i} transform={'translate(' + (60 + i * 120) + ' 126)'}>
                <circle r="38" fill={i % 2 ? paper : yellow} stroke={ink} strokeWidth="2.5" />
                <text y="11" fontSize="34" fontFamily="var(--display)">
                  {i + 1}
                </text>
                <text y="85" fill={i % 2 ? ink : blue} fontSize="22">
                  {name}
                </text>
              </g>
            ))}
          </>
        )}
      </g>
    </svg>
  );
}
