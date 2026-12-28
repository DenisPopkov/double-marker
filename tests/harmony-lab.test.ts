import { describe, it, expect } from 'vitest';
import { strict as assert } from 'node:assert';
import { noteAt } from '../src/music/guitar';
import {
  barOf,
  capoChoices,
  chordInfo,
  defaultDraft,
  describeLink,
  exportProgression,
  fileLimit,
  maxBars,
  modes,
  nearerBass,
  readDraft,
  roleOf,
  tones,
  transpose,
  writeDraft,
  type Mode,
  type HarmonyDraft,
} from '../src/school/harmony/model';
import { editBar, reducer, startEditor, studies } from '../src/school/harmony/editor';
import { score } from '../src/school/harmony/playback';

const draft = defaultDraft();
const modeList = Object.keys(modes) as Mode[];
const seven = Array.from({ length: 7 }, (_, i) => i + 1);

describe('Мастерская гармонии · теория и звук', () => {
  it('собирает терции из ступеней с правильным буквенным написанием', () => {
    const names = (tonic: number, mode: Mode, seventh: boolean) =>
      seven.map((i) => chordInfo({ ...draft, tonic, mode }, barOf(i, seventh)).name);
    expect(names(0, 'major', false)).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim']);
    expect(names(9, 'minor', true)).toEqual(['Am7', 'Bm7♭5', 'Cmaj7', 'Dm7', 'Em7', 'Fmaj7', 'G7']);
    expect(names(9, 'harmonicMinor', true)).toEqual([
      'AmMaj7',
      'Bm7♭5',
      'Cmaj7♯5',
      'Dm7',
      'E7',
      'Fmaj7',
      'G♯dim7',
    ]);
    expect(tones(6, 'major').map((t) => t.note)).toEqual(['F♯', 'G♯', 'A♯', 'B', 'C♯', 'D♯', 'E♯']);
    expect(tones(1, 'major').map((t) => t.note)).toEqual(['D♭', 'E♭', 'F', 'G♭', 'A♭', 'B♭', 'C']);
    expect(tones(8, 'harmonicMinor')[6].note).toBe('F♯♯');
    const augmented = chordInfo({ ...draft, mode: 'harmonicMinor', tonic: 9 }, barOf(3, true, 3));
    expect(augmented.name).toBe('Cmaj7♯5/B');
    expect(augmented.roman).toBe('III+maj7');
  });

  it('объясняет, чем минорная V отличается от V и V7 с вводным тоном', () => {
    for (const mode of modeList) {
      const p = exportProgression({ ...draft, mode, bars: [barOf(5, true), barOf(1)] });
      const relation = describeLink(p.bars[0], p.bars[1], mode);
      expect(relation.cue).toContain(mode === 'minor' ? 'целый тон' : 'на полутон');
      expect(roleOf(mode, p.bars[0])[0]).toBe(mode === 'minor' ? 'Минорная доминанта' : 'Доминанта');
      for (const degree of seven) {
        const [role, hint] = roleOf(mode, barOf(degree));
        expect(role).toBeTruthy();
        expect(hint.length).toBeGreaterThan(42);
      }
    }
    const original = exportProgression(draft);
    expect(describeLink(original.bars[0], original.bars[1], 'major').shared).toEqual([]);
    expect(describeLink(original.bars[2], original.bars[3], 'major').shared).toEqual(['G']);
    expect(describeLink(original.bars[2], original.bars[3], 'major').cue).toContain('Септима F');
  });

  it('для всех 12 центров, 3 ладов, 7 ступеней и обращений выдаёт три полные формы без перекрещенных голосов', () => {
    let checks = 0;
    for (const mode of modeList)
      for (let tonic = 0; tonic < 12; tonic++)
        for (const degree of seven)
          for (const seventh of [false, true])
            for (let inversion = 0; inversion < (seventh ? 4 : 3); inversion++)
              for (const capo of [0, 1, 7, 12]) {
                const info = chordInfo({ ...draft, tonic, mode, capo }, barOf(degree, seventh, inversion));
                assert.equal(new Set(info.options.map((o) => JSON.stringify(o.frets))).size, 3);
                const wanted = new Set(info.chord.map((t) => t.pc));
                for (const option of info.options) {
                  const played = option.frets.flatMap((f, i) => (f === null ? [] : [noteAt(6 - i, f + capo)]));
                  const low = played[0];
                  assert.equal(low.pitchClass, info.chord[inversion].pc);
                  assert.deepEqual(new Set(played.map((p) => p.pitchClass)), wanted);
                  assert.ok(
                    played.every(
                      (p, i) => !i || (p.midi > played[i - 1].midi && p.string === played[i - 1].string - 1),
                    ),
                  );
                  assert.ok(
                    option.frets.every((x, i) =>
                      x === null || x === 0
                        ? x === option.fingers[i]
                        : x >= option.first &&
                          x < option.first + 4 &&
                          Number(option.fingers[i]) >= 1 &&
                          Number(option.fingers[i]) <= 4,
                    ),
                  );
                  for (let k = 1; k <= 4; k++) {
                    const l = option.fingers.indexOf(k),
                      r = option.fingers.lastIndexOf(k);
                    if (l === r) continue;
                    assert.equal(option.frets[l], option.frets[r]);
                    assert.ok(option.frets.slice(l, r + 1).every((f) => (f ?? 0) >= option.frets[l]!));
                  }
                  checks++;
                }
              }
    expect(checks).toBe(3 * 12 * 7 * 7 * 4 * 3);
  });

  it('разделяет перенос звучащей тональности и перестановку каподастра', () => {
    const plain = exportProgression(draft);
    const transposed = transpose(draft, 2);
    const noCapo = exportProgression(transposed);
    const raised = exportProgression({ ...transposed, capo: 2 });
    expect(raised.bars.map((b) => b.name)).toEqual(['D', 'Em/G', 'A7', 'D']);
    expect(raised.bars.map((b) => b.form)).toEqual(plain.bars.map((b) => b.name));
    for (const [i, b] of raised.bars.entries()) {
      expect(b.frets).toEqual(plain.bars[i].frets);
      expect(b.midi).toEqual(plain.bars[i].midi.map((n) => n + 2));
      expect(b.notes).toEqual(noCapo.bars[i].notes);
      expect(b.bass).toBe(b.midi[0] % 12);
    }
    expect(transpose(draft, -1).tonic).toBe(11);
    expect(transpose(transposed, -2)).toEqual(draft);
    const options = capoChoices(transposed);
    expect(new Set(options.map((v) => v.capo)).size).toBe(13);
    expect(options.every((v, i) => !i || options[i - 1].difficulty <= v.difficulty)).toBe(true);
    expect(plain.bars[0].frets).toEqual([null, 3, 2, 0, 1, 0]);
  });

  it('выгружает независимые данные с реальной высотой обращения и выбранной формой', () => {
    const d: HarmonyDraft = { ...draft, bars: [barOf(1, false, 1, 2), barOf(5, true, 3, 1)], capo: 3 };
    const output = exportProgression(d);
    expect(output.bars[0].name).toBe('C/E');
    expect(output.bars[1].name).toBe('G7/F');
    expect(output.bars[1].bass).toBe(5);
    output.bars[0].frets[0] = 22;
    expect(exportProgression(d).bars[0].frets[0]).not.toBe(22);
    expect(output.bars[0].shape).toBe(2);
  });

  it('подбирает более близкий бас без смены аккорда и делает только действительно более короткий ход', () => {
    const choice = nearerBass(draft, 0)!;
    expect(choice.bar.degree).toBe(1);
    expect(choice.bar.seventh).toBe(false);
    expect(choice.distance).toBeLessThan(7);
    const result = editBar(startEditor(draft), choice.bar);
    const bass = exportProgression(result.draft).bars.map((b) => b.midi[0]);
    expect(Math.abs(bass[0] - bass[1])).toBe(choice.distance);
    expect(nearerBass(result.draft, 0)).toBeUndefined();
    expect(nearerBass({ ...draft, bars: [barOf(1)] }, 0)).toBeUndefined();
  });

  it('держит длительность 4/4, 3/4 и 6/8 при любом штрихе, клик в 6/8 группирует тройки', () => {
    for (const meter of ['4/4', '3/4', '6/8'] as const) {
      const p = exportProgression({ ...draft, meter, bpm: 60 });
      const beats = meter === '4/4' ? 4 : meter === '3/4' ? 3 : 2;
      for (const pattern of ['strum', 'picked', 'beats', 'bass'] as const) {
        const plan = score(p, pattern, true);
        expect(plan.duration).toBe((meter === '4/4' ? 4 : 3) * p.bars.length);
        expect(plan.events.filter((e) => e.click)).toHaveLength(beats * p.bars.length);
        const audible = plan.events.filter((e) => !e.click);
        expect(
          audible.every(
            (e, i) =>
              e.time >= 0 &&
              e.time + e.duration <= plan.duration &&
              e.voices.length > 0 &&
              (!i || e.time > audible[i - 1].time),
          ),
        ).toBe(true);
        if (pattern === 'picked') expect(audible).toHaveLength((meter === '4/4' ? 8 : 6) * p.bars.length);
        if (pattern === 'bass') expect(audible.map((e) => e.voices[0])).toEqual(p.bars.map((b) => b.midi[0]));
        if (pattern === 'beats' && meter === '6/8')
          expect(audible.slice(0, 3).map((e) => e.time)).toEqual([0, 1.5, 3]);
      }
    }
  });
});

describe('Редактор и перенос файла', () => {
  it('читает только собственную схему без чужих полей, недействительных обращений и управляющих знаков', () => {
    const full = { ...draft, bars: Array.from({ length: maxBars }, () => barOf(3, true, 3, 2)) };
    for (const d of [...studies, full]) {
      const text = writeDraft(d);
      expect(readDraft(text)).toEqual(d);
      expect(new TextEncoder().encode(text).length).toBeLessThan(fileLimit);
    }
    const body = JSON.parse(writeDraft(draft));
    for (const fields of [
      { bpm: 39 },
      { bpm: 180.5 },
      { mode: 'toString' },
      { mode: 'minor7' },
      { tonic: 12 },
      { tonic: -1 },
      { capo: 13 },
      { meter: '2/4' },
      { title: ' ' },
      { title: '<b>' },
      { title: '\u202EABC' },
      { title: 'x'.repeat(65) },
      { bars: [] },
      { bars: [...full.bars, barOf(2)] },
      { url: 'https://example.test' },
    ]) {
      expect(() => readDraft(JSON.stringify({ ...body, project: { ...draft, ...fields } }))).toThrow();
    }
    for (const entry of [
      null,
      barOf(8),
      barOf(2, false, 3),
      barOf(1, true, 4),
      barOf(2, true, 0, 3),
      { ...barOf(1), seventh: 1 },
      { ...barOf(1), audio: 'data:' },
    ]) {
      expect(() => readDraft(JSON.stringify({ ...body, project: { ...draft, bars: [entry] } }))).toThrow();
    }
    for (const raw of [
      '{}',
      'not JSON',
      ' '.repeat(fileLimit + 1),
      JSON.stringify({ ...body, format: 'wrong' }),
      writeDraft(draft).replace('"project":', '"__proto__":{},"project":'),
    ]) {
      expect(() => readDraft(raw)).toThrow();
    }
  });

  it('не портит исходный такт при копировании и перестановке, поддерживает границы и историю', () => {
    const start = startEditor(draft);
    const copy = editBar(start, 'copy');
    expect(copy.index).toBe(1);
    expect(copy.draft.bars).toHaveLength(5);
    expect(copy.draft.bars[0]).not.toBe(copy.draft.bars[1]);
    const changed = editBar(copy, barOf(7, true, 2));
    const next = editBar(changed, 'after');
    expect(next.draft.bars.map((b) => b.degree)).toEqual([1, 2, 7, 5, 1]);
    expect(editBar(next, 'remove').draft).toEqual(draft);
    expect(editBar(start, 'before')).toBe(start);
    const single = startEditor({ ...draft, bars: [barOf(5)] });
    expect(editBar(single, 'remove')).toBe(single);
    let editor = reducer(start, { type: 'update', ...next });
    expect(reducer(editor, { type: 'undo' }).draft).toEqual(draft);
    expect(reducer(reducer(editor, { type: 'undo' }), { type: 'redo' }).draft).toEqual(next.draft);
    for (const bpm of [84, 90, 96])
      editor = reducer(editor, { type: 'update', draft: { ...next.draft, bpm }, batch: 'bpm' });
    expect(reducer(editor, { type: 'undo' }).draft.bpm).toBe(draft.bpm);
    for (let n = 0; n <= maxBars; n++) editor = reducer(editor, { type: 'update', ...editBar(editor, 'add') });
    expect(editor.draft.bars).toHaveLength(maxBars);
    expect(editBar(editor, 'copy')).toBe(editor);
    expect(draft.bars).toHaveLength(4);
  });
});
