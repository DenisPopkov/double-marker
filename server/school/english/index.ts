import { academySets, type AcademySet, setLink } from '../../../src/data/academy-sets';
import { englishPrograms, type ProgramId } from '../../../src/data/english-programs';
import { note, type Clip, type Tone } from '../../../src/academy/model';
import { programArt } from '../../../src/data/program-art';
import { bodyHit } from '../../../src/music/body';
import { programFor } from '../programs';
import { workById } from '../../press';
import { references } from '../../press/series/sources';
import { labelFor } from './comparisons';

const levels: Record<string, string> = {
  'С нуля': 'Beginner',
  'Первые навыки': 'Basic skills',
  'Уверенная игра': 'Intermediate',
  'Все уровни': 'All levels',
};
export function card({ id, level }: AcademySet) {
  const plan = englishPrograms[id],
    { weeks, stages } = programFor(id);
  if (!levels[level] || plan.steps.length !== stages.length)
    throw Error('Неверное число этапов или уровень ' + id);
  return {
    id,
    level: levels[level],
    weeks,
    count: stages.length,
    href: '/en' + setLink(id),
    ru: setLink(id),
    ...programArt[id],
    ...plan,
  };
}
export const directory = academySets.map(card);
const sources: Record<string, [string, string]> = {
  'p53.3': ['The Met · The guitar', references.P53[0][1]],
  'p53.9': ['University of Iowa · Russian guitar (PDF)', references.P53[7][1]],
  'p54.8': ['Library of Congress · Blues', references.P54.find(([, url]) => url.endsWith('/blues/'))![1]],
  'p53.17': [
    'Fender · Two classic pickup layouts',
    references.P53.find(([, url]) => url.includes('stratocaster-or-telecaster'))![1],
  ],
  'p54.15': [
    'UNESCO · Reggae music of Jamaica',
    references.P54.find(([, url]) => url.includes('reggae-music-of-jamaica'))![1],
  ],
  'p54.21': [
    'Library of Congress · Musical styles',
    references.P54.find(([, url]) => url.includes('western-social-dance'))![1],
  ],
};
export const studySources = new Set(Object.values(sources).map(([, href]) => new URL(href).href));
function line(tones: Tone[], flats: boolean) {
  const sound = (pitch: number) => note(pitch, flats);
  return tones.map(([pitches, length, level = 1, kind, motion]) => {
    const pitch = pitches.map(sound).join(' + ');
    const event = !pitches.length
      ? 'rest'
      : bodyHit(kind)
        ? { K: 'palm hit', T: 'finger tap', R: 'muted click' }[kind]
        : level < 0
          ? 'muted hit'
          : motion?.kind === 'vibrato'
            ? pitch + ' with vibrato'
            : motion?.kind === 'release'
              ? pitch + ' dips to ' + sound(motion.to) + ' and returns'
              : motion
                ? pitch +
                  ' ' +
                  {
                    hammer: 'hammer to',
                    pull: 'pull off to',
                    bend: 'bend to',
                    glide: 'slide to',
                    slide: 'slide to',
                  }[motion.kind] +
                  ' ' +
                  sound(motion.to)
                : kind === 'h2'
                  ? pitch + ' harmonic'
                  : kind === 'muted'
                    ? pitch + ' palm muted'
                    : kind === 'tap'
                      ? pitch + ' tapped'
                      : pitch;
    return { event, length: length / 2, accented: level > 1.05 };
  });
}
export function transcript(ref: string, clip: Clip) {
  const useFlats = ['p53.3', 'p27.11', 'p16.5', 'p94.8', 'p94.10', 'p71.7', 'p99.17'].includes(ref);
  return [line(clip.events, useFlats), ...(clip.second ? [line(clip.second, useFlats)] : [])];
}
export const keyFor = (id: string, n: number) => id + '-' + String(n).padStart(2, '0');
export function englishCourse(id: ProgramId) {
  const overview = directory.find((p) => p.id === id)!;
  const { stages } = programFor(id);
  const steps = overview.steps.map((step, i) => {
    const s = stages[i];
    const [ref, chapter] = step.ref.split('.');
    const unit = workById(ref)?.units[Number(chapter) - 1],
      clip = unit?.audio[0];
    if (ref !== s.id || Number(chapter) !== s.chapter || !unit || !clip)
      throw Error('Неверная глава ' + id + ' ' + step.ref);
    const prefix = keyFor(ref, s.chapter);
    const track = (key: string, title: string, query = '') => ({
      title,
      url: '/api/editions/' + ref + '/chapters/' + chapter + '/audio/' + key + '.wav' + query,
      file: prefix + '-' + key + query.replace('?part=', '-') + '.wav',
    });
    const groups = [{ label: 'Reference', tracks: [track('1', 'Listen')] }];
    if (clip.second)
      groups.push({
        label: 'Hear the parts',
        tracks: [track('1', 'Part 1', '?part=first'), track('1', 'Part 2', '?part=second')],
      });
    if (Number(ref.slice(1)) >= 49) {
      const leaves = unit.sheets.flatMap((s) => s.audio);
      const a = labelFor(unit.audio[1].label),
        b = labelFor(leaves[1].label);
      if (a.topic !== b.topic || a.value === b.value || !leaves[5] || !leaves[6])
        throw Error('Неверная пара ' + step.ref);
      groups.push({ label: a.topic, tracks: [track('2', a.value), track('b2', b.value)] });
      groups.push({
        label: 'Play along',
        tracks: [
          track('b6', ref === 'p97' ? 'Bass and drums' : 'Backing'),
          track('b7', ref === 'p97' ? 'Full trio' : 'Duet'),
        ],
      });
    }
    const period = s.period
      .split(' · ')
      .filter((v) => /^(Недел|дни )/.test(v))
      .join(' · ')
      .replace('Неделя', 'Week')
      .replace('Недели', 'Weeks')
      .replace('дни ', 'days ');
    if (!period || /[а-яё]/i.test(period)) throw Error('Неизвестный срок ' + period);
    return {
      ...step,
      period,
      chapter,
      book: ref.toUpperCase(),
      ru: s.url,
      number: i + 1,
      groups,
      lines: transcript(step.ref, clip),
      bpm: clip.bpm,
      source: sources[step.ref],
    };
  });
  return { ...overview, steps };
}
export type EnglishCourse = ReturnType<typeof englishCourse>;
export type Stage = EnglishCourse['steps'][number];
