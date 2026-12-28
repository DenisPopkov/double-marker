import { describe, expect, it } from 'vitest';
import { referencePages, referencePage } from '../src/data/reference';
import { seoClusters } from '../src/data/seo-clusters';
import { chordPages, chordResource, reviewGrip } from '../src/data/chord-pages';
import { tools } from '../src/data/tools';
import { guides, guidePath } from '../src/data/guides';
import { MAX_FRET, STRINGS, readPitchClass, formatNote, noteAt } from '../src/music/guitar';
import { analyzeShape, chordType, chordTypes, identify, readShape, shapeKey } from '../src/music/chords';
import { roots, formula, wrap } from '../src/music/theory';
import { measureInterval } from '../src/music/intervals';
import { scaleTones } from '../src/music/scales';
import { meters, bar } from '../src/music/rhythm';
import { accentsFor, clickBuffer, clickPath, nextTap, readClick } from '../src/music/metronome';
import { circle, circleKeys, keyDetails, degreeChords, capoSettings, capoResult } from '../src/music/keys';
import {
  customTones,
  readSteps,
  initialSteps,
  integer,
  mapPath,
  practicePath,
  readAtlas,
  readNoteMap,
  readPracticeBar,
  octavePath,
  intervalsFor,
} from '../src/music/practice';

const params = (s: string) => new URL(s, 'http://localhost').searchParams;
const query = (s: string) => new URLSearchParams(s);

describe('Справочник из проверенных страниц', () => {
  it('отделяет адреса справочника от уже опубликованных инструментов', () => {
    const urls = [...referencePages, ...tools].map((p) => p.href);
    expect(new Set(urls).size).toBe(urls.length);
    expect(referencePages.map((p) => p.href).sort()).toEqual(
      [
        '/theory/',
        '/theory/intervals/',
        '/theory/note-duration/',
        '/notes/guitar-fretboard/',
        '/scales/a-minor/',
        '/scales/c-major/',
        '/chords/am/',
        '/chords/am7/',
        '/chords/fmaj7/',
        '/chords/cadd9/',
        '/tools/metronome/',
        '/tools/circle-of-fifths/',
        '/tools/capo-calculator/',
        '/challenges/',
      ].sort(),
    );
    expect(urls).toContain('/tools/chord-finder/');
    for (const key of ['title', 'description'] as const)
      expect(new Set(referencePages.map((p) => p[key])).size).toBe(referencePages.length);
    for (const item of referencePages) {
      expect(referencePage(item.href)).toBe(item);
      expect(item.description.length).toBeGreaterThan(65);
      expect(item.keywords.length).toBeGreaterThan(2);
    }
    expect(() => referencePage('/chords/unreviewed/')).toThrow();
  });
  it('даёт 12 двуязычных групп с тематической посадочной страницей и источниками', () => {
    const paths = [...referencePages, ...tools].map((p) => p.href).concat(guides.map(guidePath));
    expect(new Set(seoClusters.map((row) => row.topic)).size).toBe(12);
    for (const row of seoClusters) {
      expect(paths).toContain(row.href);
      expect(new Set(row.ru).size).toBeGreaterThanOrEqual(5);
      expect(new Set(row.en).size).toBeGreaterThanOrEqual(5);
      expect(row.ru.every((q) => /[а-яё]/i.test(q))).toBe(true);
      expect(row.en.every((q) => /[a-z]/i.test(q))).toBe(true);
      expect(row.sources.length).toBeGreaterThan(0);
      expect(row.sources.every((u) => new URL(u).protocol === 'https:')).toBe(true);
      expect(row.intent.length).toBeGreaterThan(25);
      expect(row.action.length).toBeGreaterThan(25);
    }
  });
  it.each(chordPages)('сверяет все варианты и сравнения $slug с общей моделью', (item) => {
    const sheet = chordResource(item);
    expect(sheet.forms.length).toBeGreaterThanOrEqual(3);
    expect(new Set(sheet.forms.map((f) => shapeKey(f.shape))).size).toBe(sheet.forms.length);
    expect(sheet.meta.title).toContain(sheet.name);
    expect(item.errors.length).toBeGreaterThanOrEqual(2);
    for (const f of sheet.forms) {
      const { bass, classes } = analyzeShape(f.shape);
      expect(bass?.pitchClass).toBe(readPitchClass(item.root));
      expect(classes).toEqual(new Set(sheet.tones.map((t) => t.pc)));
      expect(identify(f.shape).map((c) => c.name)).toContain(sheet.name);
    }
    for (const c of item.compare) expect(identify(readShape(c.code)!).map((c) => c.name)).toContain(c.name);
  });
  it('не пропускает неверную постановку, бас или длинную растяжку', () => {
    const am = chordPages[0],
      form = am.forms[0];
    expect(() => reviewGrip(am, { ...form, code: 'x02220' })).toThrow();
    expect(() => reviewGrip(am, { ...form, code: '002210' })).toThrow();
    expect(() => reviewGrip(am, { ...form, fingers: 'x01110' })).toThrow();
    expect(() => reviewGrip(chordPages[3], { ...form, code: 'x35753', fingers: 'x12431' })).toThrow();
  });
});

describe('Сохранение упражнений', () => {
  it('собирает только локальные пути и кодирует диакритические знаки', () => {
    const path = practicePath('/tools/scales/', { root: 'C♯', sign: 'flat', down: false, unused: undefined });
    expect(params(path).get('root')).toBe('C♯');
    expect(params(path).has('unused')).toBe(false);
    for (const input of ['https://example.org/', '//example.org/', '/a/../', '/a/#bad', '/a?token=0', '/a/%2f'])
      expect(() => practicePath(input, {})).toThrow();
    for (const raw of [null, '', '1e2', '-1', '0.5', '999999999999']) expect(integer(raw, 0, 200, 80)).toBe(80);
  });
  it('обратимо кодирует все 138 координат, язык, октаву и знаки', () => {
    for (const s of STRINGS)
      for (let fret = 0; fret <= MAX_FRET; fret++) {
        const state = {
          point: noteAt(s, fret),
          first: Math.min(18, Math.max(1, fret - 2)),
          russian: s % 2 === 0,
          flat: fret % 2 === 0,
          onlyOctave: fret % 3 === 0,
        };
        expect(readNoteMap(params(mapPath(state)))).toEqual(state);
      }
    expect(readNoteMap(query('string=9&fret=23')).point).toEqual(noteAt(3, 2));
  });
  it('держит тонику и читает собственный набор полутонов в обоих направлениях', () => {
    const raw = '0.1.3.6.7.11';
    const atlas = readAtlas(
      params(
        practicePath('/tools/scales/', {
          root: 'G♭',
          scale: 'custom',
          steps: raw,
          direction: 'down',
          labels: 'degrees',
          position: 18,
          pick: '1-22',
        }),
      ),
    );
    expect(atlas).toMatchObject({
      id: 'custom',
      root: 'G♭',
      down: true,
      degrees: true,
      first: 18,
      chosen: noteAt(1, 22),
    });
    expect(customTones(atlas.root, atlas.offsets, true).map((t) => t.steps)).toEqual([0, 11, 7, 6, 3, 1]);
    for (const root of roots)
      expect(customTones(root, readSteps(raw)).map((t) => t.pc)).toEqual(
        [0, 1, 3, 6, 7, 11].map((n) => wrap(readPitchClass(root)! + n)),
      );
    for (const value of ['', '0', '0.1.1', '0.2.1', '0.12', '0.-1', '1.3.5'])
      expect(readSteps(value)).toEqual(initialSteps);
    for (const bad of [[], [1, 2], [0, 1, 1], [0, 12], [0, 3.5]]) expect(() => customTones('C', bad)).toThrow();
  });
  it('проверяет длительности, длину и границы такта в ссылке', () => {
    const meter = meters[2];
    const valid = readPracticeBar('triplet.quarter.rest-eighth.eighth.quarter', meter);
    expect(bar(valid!, meter).remaining).toBe(0);
    expect(readPracticeBar(Array(16).fill('rest-sixteenth').join('.'), meter)).toHaveLength(16);
    expect(readPracticeBar('quarter', meter)).toEqual(['quarter']);
    for (const invalid of [
      null,
      '',
      'whole.quarter',
      'quarter.logo',
      'constructor',
      '__proto__',
      'triplet..quarter',
      Array(17).fill('sixteenth').join('.'),
    ])
      expect(readPracticeBar(invalid, meter)).toBeUndefined();
  });
});

describe('Ступени, тональности и струны', () => {
  it('даёт одну и ту же звучащую октаву в открытой и закрытой позициях', () => {
    for (const id of ['major', 'minor', 'harmonic', 'melodic'] as const)
      for (const down of [true, false]) {
        const slug = id === 'major' ? 'c-major' : 'a-minor';
        const open = octavePath(slug, id, false, down);
        const closed = octavePath(slug, id, true, down);
        expect(open.map((n) => n.p.midi)).toEqual(closed.map((n) => n.p.midi));
        expect(closed.every((n) => n.p.fret > 0)).toBe(true);
        expect(open.some((n) => n.p.fret === 0)).toBe(true);
        expect(open[7].p.midi - open[0].p.midi).toBe(down ? -12 : 12);
        expect(open.map((n) => n.tone.pc)).toEqual(open.map((n) => n.p.pitchClass));
        const steps = [0, ...open.slice(1).map((n) => Math.abs(open[0].p.midi - n.p.midi))];
        expect([...steps].sort((a, b) => a - b)).toEqual(steps);
        if (id === 'melodic')
          expect(open.map((n) => n.tone.note)).toEqual(
            down ? ['A', 'G', 'F', 'E', 'D', 'C', 'B', 'A'] : ['A', 'B', 'C', 'D', 'E', 'F♯', 'G♯', 'A'],
          );
        const triads = degreeChords(
          scaleTones(id === 'major' ? 'C' : 'A', id === 'melodic' && down ? 'minor' : id),
        );
        expect(triads).toHaveLength(7);
      }
    expect(() => octavePath('c-major', 'minor', false, false)).toThrow();
  });
  it('различает два написания тритона в таблице от до и ля', () => {
    for (const root of ['C', 'A']) {
      const a = root === 'C' ? noteAt(5, 3) : noteAt(3, 2);
      const rows = intervalsFor(root);
      expect(rows.map((r) => r.steps)).toEqual([0, 1, 2, 3, 4, 5, 6, 6, 7, 8, 9, 10, 11, 12]);
      const names = rows.map((r) => measureInterval(a, noteAt(a.string, a.fret + r.steps), root, r.note).name);
      expect(names.slice(6, 8)).toEqual(['увеличенная кварта', 'уменьшённая квинта']);
      expect(new Set(names).size).toBe(14);
    }
  });
  it('замыкает 12 квинт, меняет энгармоническую запись и сверяет все трезвучия', () => {
    for (const flat of [true, false]) {
      const wheel = circle(flat);
      expect(wheel).toHaveLength(12);
      for (const { major, index } of wheel) expect(readPitchClass(major)).toBe((7 * index) % 12);
    }
    expect(keyDetails('D').signs).toEqual(['F♯', 'C♯']);
    expect(keyDetails('E♭').signs).toEqual(['B♭', 'E♭', 'A♭']);
    expect(keyDetails('F♯').signs.at(-1)).toBe('E♯');
    expect(keyDetails('G♭').signs.at(-1)).toBe('C♭');
    for (const name of circleKeys) {
      const major = keyDetails(name),
        minor = keyDetails(name, true);
      expect(major.tones.map((t) => t.note).sort()).toEqual(minor.tones.map((t) => t.note).sort());
      expect(major.relative).toBe(minor.root);
      expect(
        major.tones
          .filter((t) => t.note.length > 1)
          .map((t) => t.note)
          .sort(),
      ).toEqual([...major.signs].sort());
      for (const key of [major, minor]) {
        expect(key.chords.map((c) => c.id)).toEqual(
          key.minor
            ? ['minor', 'dim', 'major', 'minor', 'minor', 'major', 'major']
            : ['major', 'minor', 'minor', 'major', 'major', 'minor', 'dim'],
        );
        for (const chord of key.chords) {
          const q = params(chord.target.href);
          const expected = formula(q.get('root')!, chordType(q.get('type')!).degrees).map((t) => t.pc);
          expect(chord.pitches.map((m) => m % 12)).toEqual(expected);
          expect(chord.tones.map((t) => t.pc)).toEqual(expected);
        }
      }
    }
    expect(() => keyDetails('unknown')).toThrow();
    expect(() => degreeChords(scaleTones('C', 'blues'))).toThrow();
  });
  it('проверяет три режима каподастра на всех ладах и всех обозначениях тоники', () => {
    for (const root of roots)
      for (let fret = 0; fret <= 12; fret++) {
        const settings = capoSettings(query('mode=sound&root=' + root + '&fret=' + fret + '&type=minor'));
        const forward = capoResult(settings);
        const pc = readPitchClass(root)!;
        expect(readPitchClass(forward.sound)).toBe((pc + fret) % 12);
        expect(forward.table).toHaveLength(13);
        const inverse = capoResult({ ...settings, mode: 'shape', target: forward.sound });
        expect(readPitchClass(inverse.shape)).toBe(pc);
        expect(capoResult({ ...settings, mode: 'fret', target: forward.sound }).place).toBe(fret % 12);
      }
    expect(capoSettings(query('mode=garbage&root=K&fret=13&type=invalid&target=J'))).toEqual(
      capoSettings(query('')),
    );
  });
  it('поднимает каждую звучащую струну, сохраняя тип, и не выходит за 22-й лад', () => {
    for (const type of chordTypes)
      for (const fret of [0, 2, 7, 12]) {
        const result = capoResult(capoSettings(query('type=' + type.id + '&root=G&fret=' + fret)));
        expect(result.first).toBeDefined();
        expect(result.raised.map((p) => p.midi)).toEqual(result.positions.map((p) => p.midi + fret));
        expect(result.raised.every((p) => p.fret <= 22)).toBe(true);
        expect(new Set(result.raised.map((p) => p.pitchClass))).toEqual(
          new Set(formula(result.sound, type.degrees).map((t) => t.pc)),
        );
      }
    const demo = capoResult(capoSettings(query('')));
    expect([demo.shape, demo.place, demo.sound]).toEqual(['G', 2, 'A']);
    expect(formatNote(demo.raised[0].midi)).toBe('A2');
  });
});

describe('Метроном', () => {
  it('не переносит лишние параметры ссылки и поддерживает размер 6/8 с двумя крупными долями', () => {
    const config = readClick(query('meter=6/8&bpm=120&accents=01&volume=0&token=value'));
    expect(config).toMatchObject({ parts: 3, accents: [false, true], volume: 0, bpm: 120 });
    expect(readClick(params(clickPath(config)))).toEqual(config);
    expect(clickPath(config)).not.toContain('token');
    expect(readClick(query('parts=0&volume=101&accents=101&bpm=241'))).toEqual(readClick(query('')));
  });
  it('определяет темп касаниями и отбрасывает большой одиночный выброс', () => {
    let taps: number[] = [];
    for (const at of [0, 500, 1000, 1500, 2000]) taps = nextTap(taps, at).taps;
    expect(nextTap(taps, 2500).bpm).toBe(120);
    expect(nextTap(taps, 3100).bpm).toBe(120);
    expect(nextTap(taps, 2050).taps).toEqual(taps);
    expect(nextTap(taps, 4400)).toEqual({ taps: [4400], bpm: undefined });
    expect(nextTap([50], 2050).bpm).toBe(30);
    expect(nextTap([50], 300).bpm).toBe(240);
  });
  it('размещает щелчки на равных интервалах и разделяет уровни акцентов', () => {
    const rate = 8000;
    for (const meter of meters) {
      const c = { meter, parts: 3, bpm: 120, accents: accentsFor(meter), volume: 100 };
      const result = clickBuffer(c, rate);
      expect(result.length).toBe(meter.beats * 4000);
      const peak = (pulse: number) => {
        const from = Math.round((4000 * pulse) / 3);
        return Math.max(...result.slice(from, from + 160).map(Math.abs));
      };
      expect(peak(0)).toBeGreaterThan(peak(3));
      expect(peak(3)).toBeGreaterThan(peak(2));
      for (let n = 0; n < meter.beats * 3; n++) expect(peak(n)).toBeGreaterThan(0.09);
      expect(result.slice(300, 1250).every((n) => n === 0)).toBe(true);
      expect(clickBuffer({ ...c, volume: 0 }, rate).every((n) => n === 0)).toBe(true);
      expect(() => clickBuffer({ ...c, bpm: 241 }, rate)).toThrow();
      expect(() => clickBuffer({ ...c, parts: 5 }, rate)).toThrow();
      expect(() => clickBuffer({ ...c, accents: [] }, rate)).toThrow();
    }
  });
});
