import { instruments, readLocal, storeLocal } from './local';
export const schoolInstruments = { none: 'Без гитары', ...instruments, bass: 'Бас-гитара' };
export const goals = {
  start: 'Освоить первые движения',
  rhythm: 'Играть в ритме',
  chords: 'Менять аккорды',
  ear: 'Подбирать на слух',
  solo: 'Сыграть соло',
  sound: 'Настроить звук',
  writing: 'Написать музыку',
  stage: 'Играть в группе',
};
export const skills = {
  technique: 'Техника',
  rhythm: 'Ритм',
  ear: 'Слух',
  theory: 'Теория',
  sound: 'Звук',
  improv: 'Импровизация',
};
export const goalSkills: Record<keyof typeof goals, keyof typeof skills> = {
  start: 'technique',
  rhythm: 'rhythm',
  chords: 'theory',
  ear: 'ear',
  solo: 'improv',
  sound: 'sound',
  writing: 'theory',
  stage: 'rhythm',
};
export const profileKey = 'dm.school.profile.v1',
  logKey = 'dm.school.log.v1',
  savedKey = 'dm.school.saved.v1';
export type Profile = {
  minutes: 5 | 15 | 30 | 60;
  goal: keyof typeof goals;
  hand: 'left' | 'right';
  instrument: keyof typeof schoolInstruments;
  level: 0 | 1 | 2 | 3;
};
export type PracticeLog = {
  date: string;
  minutes: number;
  skill: keyof typeof skills;
  source: string;
  quality: 1 | 2 | 3;
};
export const defaults: Profile = { minutes: 15, goal: 'start', hand: 'right', instrument: 'none', level: 0 };
export function profile(): Profile {
  const p = readLocal<Partial<Profile>>(profileKey, {}),
    intro = readLocal<{ instrument?: Profile['instrument']; left?: boolean }>('dm.intro.v1', {});
  const hand = transient ?? p.hand ?? (intro.left ? 'left' : 'right'),
    instrument =
      p.instrument ??
      (intro.instrument === 'electric' || intro.instrument === 'acoustic' ? intro.instrument : 'none');
  return {
    minutes: p.minutes && [5, 15, 30, 60].includes(p.minutes) ? p.minutes : 15,
    goal: p.goal && Object.hasOwn(goals, p.goal) ? p.goal : 'start',
    hand: hand === 'left' ? 'left' : 'right',
    instrument:
      typeof instrument === 'string' && Object.hasOwn(schoolInstruments, instrument) ? instrument : 'none',
    level: p.level && [1, 2, 3].includes(p.level) ? p.level : 0,
  };
}
export function practiceLog(): PracticeLog[] {
  const rows = readLocal<PracticeLog[]>(logKey, []);
  return Array.isArray(rows)
    ? rows
        .filter(
          (row) =>
            row &&
            typeof row.date === 'string' &&
            /^\d{4}-\d\d-\d\d$/.test(row.date) &&
            Number.isInteger(row.minutes) &&
            row.minutes > 0 &&
            row.minutes <= 240 &&
            Object.hasOwn(skills, row.skill) &&
            [1, 2, 3].includes(row.quality) &&
            typeof row.source === 'string' &&
            /^[a-z0-9-]{1,40}$/.test(row.source),
        )
        .slice(-360)
    : [];
}
export function favorites() {
  const items = readLocal<string[]>(savedKey, []);
  return Array.isArray(items)
    ? [
        ...new Set(
          items.filter(
            (k) => typeof k === 'string' && /^(?:p(?:0[1-9]|[1-9]\d|100)\.\d{1,2}\.q?\d{1,3}|[a-z0-9-]{1,40})$/.test(k),
          ),
        ),
      ].slice(-500)
    : [];
}
let transient: Profile['hand'] | undefined;
function announce(hand:Profile['hand']){
  if (document.documentElement.dataset.dmHand === hand) return;
  document.documentElement.dataset.dmHand = hand;
  window.dispatchEvent(new Event('dm:hand'));
}
export function setHand(left: boolean) {
  const hand = left ? 'left' : 'right';
  transient = undefined;
  const saved=storeLocal(profileKey, { ...profile(), hand });
  if(!saved) transient=hand;
  const intro=readLocal<{left?:boolean}|null>('dm.intro.v1',null);
  if(intro && typeof intro==='object' && !Array.isArray(intro) && intro.left!==left)
    storeLocal('dm.intro.v1',{...intro,left});
  announce(hand);
  return saved;
}
export function observeHand() {
  const load = () => announce(profile().hand);
  const restore = () => {transient=undefined; load()};
  load();
  window.addEventListener('pageshow', load);
  window.addEventListener('dm:learn', (e) => {
    const key = (e as CustomEvent).detail?.key;
    if(!key||key===profileKey) restore();
    else if(key==='dm.intro.v1')load();
  });
  window.addEventListener('dm:sync', restore);
  window.addEventListener('storage', (event)=>{ if(!event.key||event.key===profileKey||event.key==='dm.intro.v1')restore()});
  window.addEventListener('dm:intro', (e) => {
    const v = (e as CustomEvent).detail;
    if (typeof v?.left === 'boolean' && profile().hand !== (v.left ? 'left' : 'right')) setHand(v.left);
    else load();
  });
}
