export const goals = {
  quiet: 'Ночью в наушниках',
  room: 'Через динамик комбика',
  dry: 'Записать чистый сигнал',
  wet: 'Записать готовый звук',
  mic: 'Записать микрофоном',
  group: 'Подключиться к пульту',
  loop: 'Метод четырёх кабелей',
};
export const sources = {
  passive: 'Электрогитара или бас',
  active: 'Инструмент с активным выходом',
  piezo: 'Акустика с пассивным пьезодатчиком',
  wood: 'Акустика без выхода',
};
export const paths = {
  phones: 'Наушники через комбик',
  processor: 'Наушники через процессор',
  software: 'Интерфейс и программа',
  full: 'Гитара в комбик',
  clean: 'Инструментальный вход',
  digital: 'Процессор по USB',
  usbamp: 'Комбик по USB',
  line: 'Линейный выход комбика',
  modeler: 'Процессор в линейный вход',
  air: 'Микрофон в интерфейс',
  directbox: 'В пульт через DI',
  pamic: 'Микрофон в пульт',
  four: 'Петли усилителя и процессора',
};
export type Goal = keyof typeof goals;
export type Source = keyof typeof sources;
export type Route = keyof typeof paths;
export type SetupMode = 'auto' | Route;
export const devices = {
  guitar: 'Гитара или бас',
  amp: 'Комбоусилитель',
  fx: 'Гитарный процессор',
  card: 'USB-аудиоинтерфейс',
  computer: 'Компьютер с программой для звука',
  headset: 'Проводные наушники',
  console: 'Микшерный пульт с Mic In',
  di: 'DI-бокс с микрофонным выходом',
  buffer: 'Предусилитель для пьезодатчика',
  microphone: 'XLR-микрофон',
  stand: 'Микрофонная стойка',
  power: 'Подходящее питание всех выбранных педалей',
};
export type Device = keyof typeof devices;
function port(of: Device, label: string) {
  return { of, label };
}
export const ports = {
  ampPhones: port('amp', 'Phones отключает динамик'),
  ampUSB: port('amp', 'USB передаёт обработанный звук'),
  ampLine: port('amp', 'Line Out для записи, моно TS'),
  ampLoop: port('amp', 'Последовательная петля Send / Return'),
  fxPhones: port('fx', 'Есть выход Phones'),
  fxUSB: port('fx', 'USB передаёт обработанный звук'),
  fxLine: port('fx', 'Есть линейный выход L/Mono, TS'),
  fxLoop: port('fx', 'Есть Send / Return и блок петли'),
  inst: port('card', 'Вход Inst / Hi-Z'),
  lineIn: port('card', 'Вход Line для моно TS'),
  micIn: port('card', 'Микрофонный вход XLR'),
  cardPhones: port('card', 'Выход Phones'),
  phantom: port('card', 'Питание 48 В на входе микрофона'),
  mixerPower: port('console', 'Питание 48 В на выбранном входе'),
};
export const cables = {
  ts: ['Инструментальный TS', 'Экранированный кабель с двумя моноштекерами 6,35 мм.'],
  patch: ['Патч TS', 'Короткий экранированный моно-кабель между соседними педалями.'],
  xlr: ['Микрофонный XLR', 'Балансный кабель с трёхконтактными разъёмами.'],
  usb: ['USB с передачей данных', 'Проверьте форму разъёмов. Зарядный кабель без линий данных не подходит.'],
  adapter: ['Переходник для наушников', 'Стерео TRS с 3,5 мм на 6,35 мм для выхода Phones.'],
};
export type Port = keyof typeof ports;
export type Cable = keyof typeof cables;
const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];
export const equipment = keys(devices);
export const capabilities = keys(ports);
export const leads = keys(cables);
export type Inventory = {
  goal: Goal;
  source: Source;
  route: SetupMode;
  own: Device[];
  confirmed: Port[];
  stock: Record<Cable, number>;
  pedals: number;
  inChain: number;
  needs48: boolean;
  smallPlug: boolean;
};
export const defaultKit: Inventory = {
  goal: 'quiet',
  source: 'passive',
  route: 'auto',
  own: [],
  confirmed: [],
  stock: { ts: 0, patch: 0, xlr: 0, usb: 0, adapter: 0 },
  pedals: 0,
  inChain: 0,
  needs48: false,
  smallPlug: false,
};
export const blueprints = {
  amp: [
    'Комбик и одна педаль',
    { goal: 'room', own: ['guitar', 'amp', 'power'], stock: { ts: 1 }, pedals: 1, inChain: 1 },
  ],
  phones: [
    'Наушники и процессор',
    { goal: 'quiet', own: ['guitar', 'fx', 'headset'], confirmed: ['fxPhones'], stock: { ts: 1 } },
  ],
  computer: [
    'Первая запись',
    {
      goal: 'dry',
      own: ['guitar', 'computer', 'card', 'headset'],
      confirmed: ['inst', 'cardPhones'],
      stock: { usb: 1 },
    },
  ],
  air: [
    'Запись акустики',
    {
      goal: 'mic',
      source: 'wood',
      own: ['guitar', 'microphone', 'card', 'computer', 'headset'],
      confirmed: ['micIn', 'cardPhones'],
      stock: { usb: 1 },
    },
  ],
  stage: [
    'Четыре кабеля',
    { goal: 'loop', own: ['guitar', 'amp', 'fx'], confirmed: ['ampLoop', 'fxLoop'], stock: { ts: 2 } },
  ],
};
function count(n: unknown, high: number) {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 ? Math.min(n, high) : 0;
}
function valid<T extends object>(o: T, k: unknown): k is keyof T {
  return typeof k === 'string' && Object.hasOwn(o, k);
}
export function restoreKit(raw: unknown): Inventory {
  const d = raw && typeof raw === 'object' ? (raw as Partial<Inventory>) : {};
  const src = valid(sources, d.source) ? d.source : 'passive';
  const own = equipment.filter((k) => Array.isArray(d.own) && d.own.includes(k));
  const next: Inventory = {
    goal: valid(goals, d.goal) ? d.goal : 'quiet',
    source: src,
    route: valid(paths, d.route) ? d.route : 'auto',
    own,
    confirmed: capabilities.filter(
      (k) => own.includes(ports[k].of) && Array.isArray(d.confirmed) && d.confirmed.includes(k),
    ),
    stock: Object.fromEntries(leads.map((k) => [k, count(d.stock?.[k], 32)])) as Inventory['stock'],
    pedals: count(d.pedals, 8),
    inChain: count(d.inChain, 8),
    needs48: d.needs48 === true,
    smallPlug: d.smallPlug === true,
  };
  if (next.route !== 'auto' && !available(next).includes(next.route)) next.route = 'auto';
  return next;
}
export function available(kit: Pick<Inventory, 'goal' | 'source'>): Route[] {
  const acoustic = kit.source === 'wood';
  switch (kit.goal) {
    case 'quiet':
      return acoustic ? [] : ['processor', 'phones', 'software'];
    case 'room':
      return acoustic ? [] : ['full'];
    case 'dry':
      return acoustic ? [] : ['clean'];
    case 'wet':
      return acoustic ? [] : ['digital', 'usbamp', 'modeler', 'line', 'air'];
    case 'mic':
      return ['air'];
    case 'group':
      return acoustic ? ['pamic'] : ['directbox', 'pamic'];
    case 'loop':
      return acoustic ? [] : ['four'];
  }
}
export const requiresMic = (k: Route) => k === 'air' || k === 'pamic';
export const takesPedals = (k: Route, source: Source) =>
  k !== 'clean' && source !== 'wood' && !(requiresMic(k) && source === 'piezo');
export type Run = { from: string; to: string; via: Cable | 'air' | 'built' | 'phones'; detail: string };
export type Recipe = {
  route: Route;
  gear: Device[];
  ports: Port[];
  cables: Record<Cable, number>;
  runs: Run[];
  settings: string[];
  cautions: string[];
  missing: Device[];
  unchecked: Port[];
  short: Record<Cable, number>;
  pedals: number;
  shortPedals: number;
  missingCount: number;
};
function prepare(k: Inventory, r: Route): Recipe {
  const gear: Device[] = ['guitar'],
    required: Port[] = [],
    runs: Run[] = [],
    settings: string[] = [],
    cautions: string[] = [];
  const qty: Inventory['stock'] = { ts: 0, patch: 0, usb: 0, adapter: 0, xlr: 0 };
  const need = (device: Device, ...features: Port[]) => {
    if (!gear.includes(device)) gear.push(device);
    for (const f of features) {
      if (ports[f].of !== device) throw Error('Уточните устройство для ' + f);
      if (!required.includes(f)) required.push(f);
    }
  };
  const run = (from: string, to: string, via: Run['via'], detail = '') => {
    runs.push({ from, to, via, detail });
    if (via !== 'air' && via !== 'built' && via !== 'phones') qty[via]++;
  };
  const monitor = (name: string) => {
    need('headset');
    run(
      name + ' · Phones',
      'Наушники',
      k.smallPlug ? 'adapter' : 'phones',
      'Перед подключением убавьте громкость выхода.',
    );
  };
  const usb = (name: string) => {
    need('computer');
    run(name + ' · USB', 'Компьютер · USB', 'usb', 'Выберите устройство для записи в программе.');
  };
  const microphone = requiresMic(r);
  const unplugged = microphone && (k.source === 'wood' || k.source === 'piezo');
  const pedals = takesPedals(r, k.source) ? k.inChain : 0;
  let last = 'Гитара · выход';
  if (k.source === 'active')
    settings.push(
      'Проверьте батарею инструмента. Если сильный сигнал перегружает вход, уменьшите входное усиление и сверьтесь с инструкцией к Pad.',
    );
  if (!unplugged && k.source === 'piezo') {
    need('buffer');
    run(last, 'Предусилитель · пьезовход', 'ts');
    settings.push(
      'Для пассивного пьезодатчика в этой схеме есть отдельный буфер. Сверьте входное сопротивление с требованиями датчика. На выходе выберите инструментальный уровень.',
    );
    last = 'Предусилитель · инструментальный выход';
  }
  if (pedals) {
    need('power');
    for (let i = 1; i <= pedals; i++) {
      run(last, 'Педаль ' + i + ' · Input', i === 1 ? 'ts' : 'patch');
      last = 'Педаль ' + i + ' · Output';
    }
    settings.push('Начните с обхода всех педалей. Включайте их по одной, сравнивая громкость с обходом.');
    cautions.push(
      'У каждой педали проверьте напряжение, тип тока, полярность и потребление. Сверьте с паспортом источника питания.',
    );
  }
  const toAmp = () => {
    need('amp');
    run(last, 'Комбик · Input', 'ts', 'Вход для инструмента. Убавьте Master перед первым звуком.');
  };
  const toFx = () => {
    need('fx');
    run(last, 'Процессор · Guitar In', 'ts');
  };
  const toCard = (what: string) => {
    need('card', 'lineIn');
    run(
      what,
      'Интерфейс · Line In',
      'ts',
      'Монофонический линейный сигнал. Проверьте, допускают ли оба гнезда небалансный TS.',
    );
    settings.push(
      'На входе выберите Line. Отключите Inst и начните с минимального усиления. Не используйте микрофонный контакт XLR для линейного выхода.',
    );
  };
  const dialAmp = () =>
    settings.push(
      'Выберите чистый канал. Начните с небольшого Gain, эквалайзер поставьте в середину диапазона. Медленно прибавляйте Master.',
    );
  const processed = () =>
    settings.push(
      'Проверьте, включена ли модель кабинета на выходе для записи. Если она уже есть в сигнале, отключите вторую эмуляцию в программе.',
    );
  const mic = () => {
    need('microphone');
    need('stand');
    if (!unplugged) {
      toAmp();
      dialAmp();
    }
    run(
      unplugged ? 'Акустическая гитара' : 'Динамик комбика',
      'Микрофон на стойке',
      'air',
      'Звук идёт по воздуху, кабеля между ними нет.',
    );
    settings.push(
      unplugged
        ? 'Направьте микрофон к месту соединения грифа с корпусом. Послушайте такт и подберите расстояние, при котором бас не гудит.'
        : 'Направьте микрофон на динамик при небольшой громкости. Сделайте две записи, сдвинув микрофон от центра к краю.',
    );
    if (k.needs48) {
      if (r === 'air') need('card', 'phantom');
      else need('console', 'mixerPower');
      cautions.push(
        'Включайте 48 В только для микрофона, которому это питание требуется по инструкции. До подключения и отключения кабеля убавьте уровень и выключите 48 В. Проверьте все входы группы.',
      );
    } else settings.push('В этой схеме питание 48 В выключено. Уточните требования своего микрофона.');
  };
  switch (r) {
    case 'full':
      toAmp();
      run('Комбик · усилитель', 'Встроенный динамик', 'built', 'Соединение уже есть внутри.');
      dialAmp();
      break;
    case 'phones':
      toAmp();
      need('amp', 'ampPhones');
      monitor('Комбик');
      dialAmp();
      cautions.push('Проверьте на малой громкости, действительно ли разъём Phones заглушает динамик.');
      break;
    case 'processor':
      toFx();
      need('fx', 'fxPhones');
      monitor('Процессор');
      settings.push(
        'Выберите выход для наушников или прямого сигнала по меню устройства. Для начала включите один усилитель и кабинет.',
      );
      break;
    case 'clean':
    case 'software':
      need('card', 'inst');
      run(last, 'Интерфейс · Inst / Hi-Z', 'ts');
      settings.push(
        'Включите инструментальный режим на выбранном входе. Сделайте сильный штрих и подберите Gain без перегруза.',
      );
      if (r === 'clean')
        settings.push(
          'Выберите монофоническую дорожку с этим входом. Запишите сигнал без педалей и обработки, чтобы подобрать звук после записи.',
        );
      else
        settings.push(
          'В программе включите мониторинг через усилитель и кабинет. Прямой мониторинг на интерфейсе выключите. Если звук запаздывает, уменьшите буфер до устойчивого значения.',
        );
      break;
    case 'usbamp':
      toAmp();
      need('amp', 'ampUSB', 'ampPhones');
      dialAmp();
      usb('Комбик');
      monitor('Комбик');
      processed();
      break;
    case 'digital':
      toFx();
      need('fx', 'fxUSB', 'fxPhones');
      usb('Процессор');
      monitor('Процессор');
      processed();
      break;
    case 'line':
      toAmp();
      need('amp', 'ampLine');
      dialAmp();
      toCard('Комбик · Line Out');
      processed();
      break;
    case 'modeler':
      toFx();
      need('fx', 'fxLine');
      toCard('Процессор · L/Mono');
      processed();
      break;
    case 'air':
      mic();
      need('card', 'micIn');
      run('Микрофон · выход XLR', 'Интерфейс · Mic In', 'xlr');
      break;
    case 'pamic':
      mic();
      need('console');
      run('Микрофон · выход XLR', 'Пульт · Mic In', 'xlr');
      break;
    case 'directbox':
      need('di');
      need('console');
      run(last, 'DI-бокс · Input', 'ts');
      run('DI-бокс · Balanced Out', 'Пульт · Mic In', 'xlr');
      settings.push(
        'Уточните требования DI-бокса к питанию. Попросите звукорежиссёра проверить уровень. При прямом подключении электрогитары через DI в пульт придёт чистый сигнал.',
      );
      break;
    case 'four':
      toFx();
      need('fx', 'fxLoop');
      need('amp', 'ampLoop');
      run('Процессор · Send', 'Комбик · Input', 'ts');
      run('Комбик · FX Send', 'Процессор · Return', 'ts');
      run('Процессор · L/Mono', 'Комбик · FX Return', 'ts');
      settings.push(
        'Включите блок Send/Return в процессоре. Поставьте перегруз до него, задержку и реверберацию после. Начните с выключенными моделями преампа и кабинета.',
      );
      cautions.push(
        'Здесь нужна совместимая последовательная петля. Сопоставьте уровни Send и Return обоих приборов. При входе через Return регулятор Master может работать иначе.',
      );
      break;
  }
  if (gear.includes('card')) {
    need('card', 'cardPhones');
    usb('Интерфейс');
    monitor('Интерфейс');
    if (r !== 'software')
      settings.push(
        'Выберите в программе одно устройство ввода и вывода. Проверьте сигнал на одной дорожке. Оставьте один путь мониторинга, чтобы не слышать дубликат.',
      );
  }
  if (gear.includes('amp'))
    cautions.unshift(
      'Speaker Out предназначен для совместимой акустической нагрузки. Соединять его с интерфейсом, педалью, входом процессора или наушниками опасно. Оставьте штатный динамик подключённым.',
    );
  if (r === 'digital' || r === 'usbamp')
    settings.push(
      'В программе выберите USB-канал с обработанным сигналом. Сверьте назначение каналов и мониторинг с руководством устройства.',
    );
  if (r === 'pamic' || r === 'directbox')
    cautions.push(
      'Согласуйте с оператором пульта подключение, усиление и состояние фантомного питания до коммутации.',
    );
  const missing = gear.filter((id) => !k.own.includes(id));
  const unchecked = required.filter((id) => !k.confirmed.includes(id));
  const short = { ...qty };
  let total = 0;
  for (const key of leads) {
    short[key] = Math.max(qty[key] - k.stock[key], 0);
    total += short[key];
  }
  const shortPedals = Math.max(0, pedals - k.pedals);
  return {
    route: r,
    gear,
    ports: required,
    cables: qty,
    runs,
    settings,
    cautions,
    missing,
    unchecked,
    short,
    pedals,
    shortPedals,
    missingCount: missing.length + shortPedals + unchecked.length + total,
  };
}
export function planRoutes(k: Inventory) {
  const options = available(k).map((key) => prepare(k, key));
  // Favour fully usable wiring, then the setup with the fewest missing devices and unknown ports.
  function priority(plan: Recipe) {
    const unknown = plan.unchecked.filter((p) => !plan.missing.includes(ports[p].of));
    return (
      (plan.missing.length + plan.shortPedals) * 10000 +
      unknown.length * 100 +
      leads.reduce((s, c) => s + plan.short[c], 0)
    );
  }
  options.sort((a, b) => priority(a) - priority(b));
  return { options, plan: options.find((p) => p.route === k.route) ?? (options[0] as Recipe | undefined) };
}
export function patchInventory(k: Inventory, d: Partial<Inventory>) {
  return restoreKit({ ...k, ...d, ...(d.source || d.goal ? { route: 'auto' } : {}) });
}
export function kitNote(k: Inventory, plan: Recipe) {
  return [
    'Двойная метка · Схема подключения',
    goals[k.goal] + ' · ' + sources[k.source],
    paths[plan.route],
    'Перед подключением убавьте громкость, проверьте маркировку и руководство каждого устройства.',
    ...plan.cautions,
    'СОЕДИНЕНИЯ',
    ...plan.runs.map(
      (r, i) =>
        i +
        1 +
        '. ' +
        r.from +
        ' → ' +
        r.to +
        ' · ' +
        (r.via === 'air'
          ? 'по воздуху'
          : r.via === 'built'
            ? 'внутри комбика'
            : r.via === 'phones'
              ? 'штекер наушников'
              : cables[r.via][0]) +
        (r.detail ? ' · ' + r.detail : ''),
    ),
    'ОБОРУДОВАНИЕ',
    ...plan.gear.map((id) => (k.own.includes(id) ? '[✓] ' : '[ ] ') + devices[id]),
    ...(plan.pedals ? ['Педали · есть ' + k.pedals + ' из ' + plan.pedals] : []),
    'РАЗЪЁМЫ И ВОЗМОЖНОСТИ',
    ...plan.ports.map(
      (id) => (k.confirmed.includes(id) ? '[✓] ' : '[ ] ') + devices[ports[id].of] + ' · ' + ports[id].label,
    ),
    'КАБЕЛИ И ПЕРЕХОДНИКИ',
    ...leads
      .filter((id) => plan.cables[id])
      .map(
        (id) =>
          cables[id][0] +
          ' · нужно ' +
          plan.cables[id] +
          ', есть ' +
          k.stock[id] +
          ', недостаёт ' +
          plan.short[id],
      ),
    'НАСТРОЙКИ',
    ...plan.settings.map((t, i) => i + 1 + '. ' + t),
  ].join('\n\n');
}
