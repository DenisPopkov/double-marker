import { describe, it, expect } from 'vitest';
import { directory, englishCourse, studySources } from '../server/school/english';
import { filmEvents, materials, sightReading } from '../server/school/english/files';
import { programFor } from '../server/school/programs';
import { workById } from '../server/press';
import { categories, englishPrograms } from '../src/data/english-programs';
import { possibleStages } from '../src/school/stages';
import { stageRef } from '../src/school/program-model';

const courses = directory.map(({ id }) => englishCourse(id));
const steps = courses.flatMap((p) => p.steps);
describe('Программы на английском', () => {
  it('Все 30 маршрутов совпадают с книгами и сохраняют те же ключи прогресса', () => {
    expect(new Set(courses.map((c) => c.id))).toEqual(new Set(Object.keys(englishPrograms)));
    expect(new Set(courses.map((c) => c.title))).toHaveLength(30);
    expect(new Set(courses.map((c) => c.category))).toEqual(new Set(categories));
    expect(steps).toHaveLength(201);
    for (const key of ['name', 'task', 'check', 'listen'] as const) {
      expect(new Set(steps.map((s) => s[key]))).toHaveLength(201);
    }
    for (const course of courses) {
      expect(JSON.stringify(englishPrograms[course.id])).not.toMatch(/[а-яё]/i);
      expect(course.href).toBe('/en' + course.ru);
      const ru = programFor(course.id);
      expect(course.weeks).toBe(ru.weeks);
      expect(course.steps).toHaveLength(ru.stages.length);
      for (const [i, s] of course.steps.entries()) {
        expect(s.number).toBe(i + 1);
        expect(possibleStages.has(stageRef(course.id, i))).toBe(true);
        expect(s.ru).toBe(ru.stages[i].url);
        expect(s.ref).toBe(ru.stages[i].id + '.' + ru.stages[i].chapter);
        expect(s.period).toMatch(/^Weeks? \d+/);
        expect(s.task.length).toBeGreaterThan(110);
        expect(s.check.length).toBeGreaterThan(48);
        expect(s.listen.length).toBeGreaterThan(36);
      }
    }
    expect(new Set(steps.flatMap((s) => (s.source ? [new URL(s.source[1]).href] : [])))).toEqual(studySources);
    expect(studySources.size).toBe(6);
  });
  it('Тексты примеров передают все длительности, голоса и акценты оригинала', () => {
    for (const s of steps) {
      const clip = workById(s.book.toLowerCase())!.units[Number(s.chapter) - 1].audio[0];
      expect(s.bpm).toBe(clip.bpm);
      expect(s.lines).toHaveLength(clip.second ? 2 : 1);
      for (const [i, line] of s.lines.entries()) {
        expect(line.map((n) => [n.length, n.accented])).toEqual(
          (i ? clip.second! : clip.events).map(([, n, v = 1]) => [n / 2, v > 1.05]),
        );
        expect(line.every((n) => n.event.length && n.length > 0)).toBe(true);
      }
      expect(JSON.stringify([s.lines, s.groups])).not.toMatch(/[а-яё]/i);
      expect(s.groups[0].tracks[0].url).toBe(
        '/api/editions/' + s.book.toLowerCase() + '/chapters/' + s.chapter + '/audio/1.wav',
      );
    }
    const tracks = steps.flatMap((s) => s.groups.flatMap((g) => g.tracks));
    expect(tracks).toHaveLength(713);
    const links = new Map(tracks.map((t) => [t.file, t.url]));
    expect(links.size).toBe(697);
    expect(new Set(links.values())).toHaveLength(697);
    expect(tracks.filter((t) => t.url.endsWith('?part=second'))).toHaveLength(16);
    for (const t of tracks) expect(links.get(t.file)).toBe(t.url);
  });
  it('Партитуры, отдельные партии и дорожки имеют заявленные параметры', async () => {
    const { files, byCourse } = materials();
    expect(files.size).toBe(52);
    expect(byCourse.size).toBe(15);
    const all = Array.from(byCourse.values()).flat();
    expect(all.filter((a) => a.kind === 'video').map((a) => a.file)).toEqual(['signal.mp4']);
    expect(new Set(all.filter((a) => a.kind !== 'video').map((a) => a.file))).toEqual(new Set(files.keys()));
    expect(all.filter((a) => a.kind === 'score')).toHaveLength(20);
    expect(all.filter((a) => a.kind === 'listen')).toHaveLength(30);
    expect(sightReading.map((a) => a.bars.length)).toEqual([4, 4, 4]);
    expect(filmEvents).toHaveLength(12);
    for (const [name, blob] of files) {
      const data = Buffer.from(await blob.arrayBuffer());
      if (name.endsWith('.musicxml')) {
        expect(data.toString()).toMatch(/<score-partwise version=/);
        expect(data.toString()).not.toMatch(/[а-яё]/i);
        expect(data.toString()).toContain('</score-partwise>');
        continue;
      }
      expect(data.subarray(0, 4).toString()).toBe('RIFF');
      expect(data.readUInt32LE(4) + 8).toBe(data.length);
      expect(data.readUInt16LE(34)).toBe(name.startsWith('Rain') ? 24 : 16);
      expect(data.readUInt32LE(24)).toBe(/^(Filter|Rain)/.test(name) ? 48000 : 24000);
      const duration = (data.length - 44) / data.readUInt32LE(28);
      const seconds = name.startsWith('Signal')
        ? 24
        : name.startsWith('Rain')
          ? 25
          : name.startsWith('Reading')
            ? 18.75
            : name.startsWith('Filter')
              ? 0.2
              : name.startsWith('Bass')
                ? 4.8
                : name.startsWith('Study-100')
                  ? 19.2
                  : name.startsWith('Study-94')
                    ? (32 * 60) / 84
                    : 20;
      expect(duration, name).toBeCloseTo(seconds, 4);
      expect(data.subarray(44).some((n) => n !== 0)).toBe(true);
    }
  }, 30000);
});
