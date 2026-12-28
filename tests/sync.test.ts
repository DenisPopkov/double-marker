import { it, expect } from 'vitest';
import { applyLocal, backup, checkLocal, collect, differences, prepare, unpack } from '../src/school/sync-data';
import { validItems } from '../src/school/sync-schema';
import { flowOrders } from '../src/data/flows';

class Memory {
  files = new Map<string, string>();
  throwAt = '';
  get length() {
    return this.files.size;
  }
  key(i: number) {
    return [...this.files.keys()][i] ?? null;
  }
  getItem(key: string) {
    return this.files.get(key) ?? null;
  }
  setItem(key: string, text: string) {
    if (this.throwAt === key) throw new Error('quota');
    this.files.set(key, text);
  }
  removeItem(key: string) {
    this.files.delete(key);
  }
  save(key: string, value: unknown) {
    this.setItem(key, JSON.stringify(value));
  }
  read(key: string) {
    return JSON.parse(this.getItem(key) ?? 'null');
  }
}
const base = 'dm.month.v1',
  lessons = 'dm.lessons.v1',
  recent = 'dm.recent.v1',
  shelf = 'dm.shelf.v1',
  saved = 'dm.school.saved.v1',
  log = 'dm.school.log.v1',
  day = 'dm.practice.p21.13',
  goal = 'dm.practice.p21.goal.3',
  intro = 'dm.intro.v1',
  history = 'dm.practice.v1';
const marker = 'dm.edition.v1.p20',
  note = 'dm.note.v1.p48.40',
  profile = 'dm.school.profile.v1';
const month = { instrument: 'acoustic', day: 4, done: { 2: '2026-12-23' }, checks: { 2: [0, 1], 4: [2] } };
const mark = {
  chapter: 14,
  task: 1,
  form: 3,
  sheet: 2,
  panel: 'read',
  done: [1, 5, 6],
  finished: false,
  scroll: 900,
};
const annotation = {
  saved: true,
  homework: true,
  pass: false,
  checked: [1, 2],
  highlights: {
    intro: [
      [0, 12],
      [15, 20],
    ],
    action: [[0, 4]],
  },
  updated: '2026-12-26',
};
const diary = { date: '2026-12-25', tempo: '80', rating: 'Самостоятельно', clean: '4', attempts: '5' };
const unit = { date: '2026-12-15', minutes: 10, skill: 'technique', source: 'p04', quality: 3 };
const practice = { level: 'basic', mode: 'rhythm', points: 4, total: 5, at: Date.UTC(2026, 11, 25) };
const prefs = { minutes: 30, goal: 'writing', hand: 'left', instrument: 'classical', level: 2 };

it('Сверка маршрутов переносит все реальные идентификаторы уроков и наборов с сайта', () => {
  for (const flow of flowOrders)
    for (const id of flow.ids) {
      expect(validItems({ [lessons]: [id], [recent]: id + ':' + flow.key }, false), id + ':' + flow.key).toBe(
        true,
      );
    }
});
it('Копия по умолчанию исключает ответы и личный текст. Неизвестные ключи пропускаются', () => {
  const storage = new Memory();
  const docs = {
    [base]: month,
    [marker]: mark,
    [note]: annotation,
    [lessons]: ['hands-08'],
    [recent]: 'hands-08:pack-hands',
    [day]: diary,
    [shelf]: ['p01', 'p42', 'level-3', 'hands'],
    [saved]: ['p03.5.q2', 'p48.40.300', 'p48.40.q300', 'hands-08'],
    [log]: [unit],
    [profile]: prefs,
    [history]: [practice, { ...practice, total: 16, mode: 'diagnostic' }],
    [intro]: { instrument: 'none', left: true, step: 1, done: true, completedWith: 'none', heard: [1, 2, 3] },
  };
  for (const [k, v] of Object.entries(docs)) storage.save(k, v);
  storage.setItem(recent, docs[recent]);
  storage.setItem(goal, 'Личная цель');
  storage.save(note, { ...annotation, body: 'Личный текст' });
  storage.save(day, { ...diary, remark: 'Личный комментарий' });
  storage.save(marker, { ...mark, score: { '1-1': 1 } });
  storage.save('dm.packs.v1', ['cables']);
  storage.save('dm.other.session', { token: 'secret' });
  const snapshot = collect(storage, false);
  expect(snapshot.raw).not.toHaveProperty('dm.other.session');
  expect(snapshot.blocked).toEqual([]);
  expect(snapshot.items).toEqual(docs);
  const transfer = backup(snapshot.items, false);
  expect(transfer).not.toMatch(/score|Личн|secret|cables/);
  expect(unpack(transfer, true).items).toEqual(docs);
  const complete = collect(storage, true);
  expect(complete.items).toEqual({
    ...docs,
    [goal]: storage.getItem(goal),
    [note]: storage.read(note),
    [day]: storage.read(day),
  });
  expect(unpack(backup(complete.items, true), false).items).toEqual(docs);
});
it('Импорт незнакомого формата, ответов и стороннего содержимого останавливается до записи', () => {
  const valid = JSON.parse(backup({ [marker]: mark }, false));
  for (const invalid of [
    { ...valid, items: { [note]: { ...annotation, body: 'скрытая строка' } } },
    { ...valid, items: { [marker]: { ...mark, score: { '1-1': 1 } } } },
    { ...valid, items: { 'dm.school.profile.v1': { ...prefs, owner: 'foreign' } } },
    { ...valid, items: { [profile]: { ...prefs, hand: 'other' } } },
    { ...valid, items: { [log]: [{ ...unit, source: 'https://example.invalid/' }] } },
    {
      ...valid,
      items: {
        [note]: {
          ...annotation,
          highlights: {
            intro: [
              [1, 5],
              [3, 10],
            ],
          },
        },
      },
    },
    { ...valid, items: { [day]: { ...diary, photo: 'image' } } },
    { ...valid, items: { [saved]: ['p48.40.301'] } },
    ...['p00', 'p101', 'level-4', 'start', 'hands-01', 'P01', 'https://example.invalid/'].map((v) => ({
      ...valid,
      items: { [shelf]: [v] },
    })),
    { ...valid, items: { [shelf]: ['p01', 'p01'] } },
    { ...valid, items: { [base]: { ...month, done: { 31: '2026-02-01' } } } },
    { ...valid, items: { [history]: [{ ...practice, points: 6 }] } },
    { ...valid, items: { [profile]: prefs, 'dm.packs.v1': [] } },
    { ...valid, items: { [note]: { ...annotation, body: 'пароль: мой секрет' } }, includeText: true },
    { ...valid, format: 'unrecognised' },
    { ...valid, extra: 'пропуск' },
  ])
    expect(() => unpack(JSON.stringify(invalid), true)).toThrow();
  expect(() => unpack('not JSON', false)).toThrow();
  const unsafe = JSON.parse(
    '{"dm.month.v1":{"instrument":"acoustic","day":1,"done":{"__proto__":{"opaque":"x"}},"checks":{}}}',
  );
  expect(validItems(unsafe, false)).toBe(false);
});
it('Пропуск конфликта сохраняет обе стороны. Объединение календаря и истории не удаляет совпадающие повторы', () => {
  const storage = new Memory();
  storage.save(log, [unit, unit]);
  storage.save(lessons, ['hands-01', 'hands-02']);
  storage.save(base, month);
  storage.save(history, [practice]);
  storage.save(profile, prefs);
  storage.save(marker, mark);
  const local = collect(storage, false);
  const nextPractice = { ...practice, at: practice.at + 100 };
  const other = {
    [log]: [unit, { ...unit, date: '2026-12-16' }],
    [lessons]: ['hands-02', 'sound-03'],
    [base]: { ...month, day: 5, done: { 5: '2026-12-27' }, checks: { 4: [1, 2] } },
    [history]: [nextPractice, practice],
    [day]: diary,
    [marker]: { ...mark, chapter: 15 },
  };
  const rows = differences(local, other);
  expect(prepare(rows, {})).toEqual({ [day]: diary });
  const pull = prepare(rows, {
    [lessons]: 'merge',
    [base]: 'merge',
    [log]: 'merge',
    [history]: 'merge',
    [profile]: 'skip',
    [day]: 'skip',
  });
  expect(pull).not.toHaveProperty(profile);
  expect(pull[log]).toEqual([unit, unit, { ...unit, date: '2026-12-16' }]);
  expect(pull[lessons]).toEqual(['hands-01', 'hands-02', 'sound-03']);
  expect(pull[base]).toEqual({
    ...month,
    day: 5,
    done: { 2: '2026-12-23', 5: '2026-12-27' },
    checks: { 2: [0, 1], 4: [2, 1] },
  });
  expect(pull[history]).toEqual([nextPractice, practice]);
  const different = { ...month, done: { 2: '2026-12-22' } };
  expect(differences(local, { [base]: different })[0].merge).toBeUndefined();
  expect(differences(local, { [profile]: { ...Object.fromEntries(Object.entries(prefs).reverse()) } })).toEqual(
    [],
  );
});
it('Перенос из файла сохраняет локальные ответы, тексты, посторонние настройки и строки дневника', () => {
  const storage = new Memory();
  storage.save(note, { ...annotation, body: 'мой текст' });
  storage.save(marker, { ...mark, score: { '1-1': 2 } });
  storage.save(day, { ...diary, remark: 'моя запись' });
  storage.save(lessons, ['hands-03']);
  storage.setItem('dm.other.session', 'не трогать');
  const local = collect(storage, false);
  const imported = {
    [note]: { ...annotation, pass: true },
    [marker]: { ...mark, chapter: 12 },
    [recent]: 'hands-03',
    [day]: { ...diary, tempo: '85' },
    [goal]: 'попасть в долю',
  };
  const pull = prepare(differences(local, imported), {
    [note]: 'incoming',
    [marker]: 'incoming',
    [day]: 'incoming',
  });
  expect(pull).toEqual(imported);
  applyLocal(storage, local, pull);
  expect(storage.read(note)).toEqual({ ...imported[note], body: 'мой текст' });
  expect(storage.read(day)).toEqual({ ...imported[day], remark: 'моя запись' });
  expect(storage.read(marker)).toEqual({ ...imported[marker], score: { '1-1': 2 } });
  expect(storage.getItem(recent)).toBe(imported[recent]);
  expect(storage.getItem(goal)).toBe(imported[goal]);
  expect(storage.read(lessons)).toEqual(['hands-03']);
  expect(storage.getItem('dm.other.session')).toBe('не трогать');
});
it('При локальном конфликте, повреждённой записи или переполнении хранилища данные не затираются', () => {
  const storage = new Memory();
  storage.setItem(base, 'повреждённая запись');
  storage.save(lessons, ['amps-05']);
  const local = collect(storage, false);
  expect(local.blocked).toEqual([base]);
  expect(differences(local, { [base]: month })).toEqual([]);
  expect(() => applyLocal(storage, local, { [base]: month })).toThrow();
  const changes = { [lessons]: ['amps-07'], [profile]: prefs, [day]: diary };
  storage.throwAt = day;
  expect(() => applyLocal(storage, local, changes)).toThrow();
  expect(collect(storage, false)).toEqual(local);
  storage.throwAt = '';
  storage.save(lessons, ['amps-08']);
  expect(() => checkLocal(storage, local, [lessons])).toThrow();
  expect(() => applyLocal(storage, local, changes)).toThrow();
  expect(storage.read(lessons)).toEqual(['amps-08']);
  applyLocal(storage, collect(storage, false), changes);
  expect(storage.read(lessons)).toEqual(['amps-07']);
  expect(storage.getItem(base)).toBe('повреждённая запись');
});

it('Полка переносит все издания и позволяет объединить выбранные книги и тетради без повторов', () => {
  const storage = new Memory();
  const books = Array.from({ length: 100 }, (_, i) => 'p' + String(i + 1).padStart(2, '0'));
  const notebooks =
    'sound guitars hands rhythm notes harmony cables amps pedals processors level-0 level-1 level-2 level-3'.split(
      ' ',
    );
  const all = [...books, ...notebooks];
  expect(unpack(backup({ [shelf]: all }, false), false).items[shelf]).toEqual(all);
  storage.save(shelf, ['p42', 'sound', 'level-2']);
  const local = collect(storage, false);
  const file = unpack(backup({ [shelf]: ['level-2', 'p01', 'sound', 'processors'] }, false), false);
  const rows = differences(local, file.items);
  expect(prepare(rows, {})).toEqual({});
  expect(prepare(rows, { [shelf]: 'incoming' })).toEqual(file.items);
  const merged = prepare(rows, { [shelf]: 'merge' });
  applyLocal(storage, local, merged);
  expect(storage.read(shelf)).toEqual(['p42', 'sound', 'level-2', 'p01', 'processors']);
  expect(differences(collect(storage, false), merged)).toEqual([]);
});
