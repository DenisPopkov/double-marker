import { readProgress } from '../../lib/progress';
import { mapState, initialMap, type MapState, toMap } from '../../pathway/state';
import { skills } from '../../pathway/course';
import { readLocal, monthState, today } from '../local';
import { checked, comparableId, reports, type Report } from '../tool-report';
import { stageRef, completedStages } from '../program-model';
import { stageCounts } from '../stages';
import { type Goal, type Marks, marksOf, validDay, awardKey } from './marks';

export type Program = { id: keyof typeof stageCounts; title: string; level: string };
export type Results = {
  marks: Marks;
  skills: MapState;
  lessons: Set<string>;
  days: number;
  records: Report[];
  band: Set<string>;
  stages: Set<string>;
};
export const initial: Results = {
  marks: {},
  skills: initialMap,
  lessons: new Set(),
  days: 0,
  records: [],
  band: new Set(),
  stages: new Set(),
};
export function results(): Results {
  const band = readLocal<{ done?: unknown }>('dm.band.marks.v1', {}).done;
  const songs = Array.isArray(band)
    ? band.filter((x) => typeof x === 'string' && /^[a-z-]{1,50}\.[0-3]$/.test(x)).map((x) => x.split('.')[0])
    : [];
  const rawMap = mapState();
  const sane = (values: Record<number, string>) =>
    Object.fromEntries(Object.entries(values).filter(([, v]) => validDay(v) && v <= today()));
  return {
    marks: marksOf(readLocal(awardKey, {})),
    skills: { ...rawMap, done: sane(rawMap.done), exams: sane(rawMap.exams) },
    lessons: readProgress(),
    days: Object.values(monthState().done).filter((v) => validDay(v) && v <= today()).length,
    records: reports().filter((r) => r.at <= Date.now()),
    band: new Set(songs),
    stages: completedStages(),
  };
}
export function programStatus(plan: Program, stages: Set<string>) {
  const n = stageCounts[plan.id],
    all = Array.from({ length: n }, (_, i) => stages.has(stageRef(plan.id, i)));
  const left = all.indexOf(false);
  return {
    ...plan,
    n,
    done: all.filter(Boolean).length,
    complete: left === -1,
    next: left,
    href: '/programs/' + plan.id + '/#program',
  };
}
type Link = { href: string; label: string; done: boolean };
const task = (id: number, progress: Results): Link => ({
  href: toMap(id),
  label: skills[id].name,
  done: !!progress.skills.done[id],
});
const link = (href: string, label: string, done = false): Link => ({ href, label, done });
function lesson(r: Results, id: string, label: string): Link {
  return link('/lessons/' + id + '/', label, r.lessons.has(id));
}
function countAtTempo(rows: Report[], multiple: boolean) {
  const matched = new Map<string, Set<number>>();
  for (const r of rows) {
    if (!r.execution || r.execution.ref === 'mine' || !r.bpm || !checked(r) || r.score! < 80) continue;
    const id = comparableId(r) + (multiple ? '' : ':' + r.bpm);
    const seen = matched.get(id) ?? new Set<number>();
    seen.add(multiple ? r.bpm : r.at);
    matched.set(id, seen);
  }
  return Math.max(0, ...[...matched.values()].map((s) => s.size));
}
export const themes = ['Знакомство', 'Практика', 'Своя музыка'];
export function challenges(r: Results) {
  const graded = r.records.filter(checked);
  const has = (t: Report['tool']) => r.records.some((x) => x.tool === t);
  const at = (kind: Report['tool'], score: number) =>
    new Set(graded.filter((x) => x.tool === kind && x.score! >= score).map((x) => x.at)).size;
  function goal(
    id: Goal,
    section: number,
    branch: number,
    title: string,
    text: string,
    links: Link[],
    n = links.length,
    done = links.filter((x) => x.done).length,
  ) {
    const mark = r.marks[id];
    const earned = validDay(mark) ? mark : undefined;
    return {
      id,
      section,
      branch,
      title,
      text,
      links,
      n,
      count: earned ? n : Math.min(done, n),
      active: mark === 'active',
      earned,
      ready: done >= n,
    };
  }
  return [
    goal(
      'sound',
      0,
      0,
      'Первый щипок',
      'Пройдите три урока. Устройтесь с гитарой, извлеките звук и удержите пульс.',
      [
        lesson(r, 'hands-02', 'Посадка'),
        lesson(r, 'sound-01', 'Рождение звука'),
        lesson(r, 'rhythm-01', 'Пульс'),
      ],
    ),
    goal(
      'parts',
      0,
      2,
      'Услышать разницу',
      'Выполните и отметьте на карте два задания. Сначала сравните высоту, затем окраску одного звука.',
      [task(2, r), task(4, r)],
    ),
    goal(
      'pulse',
      0,
      1,
      'Ровный шаг',
      'Наберите 75% или больше в двух ритмических попытках. Начните с хлопков, гитару пока можно отложить.',
      [link('/school/drills/?mode=tap', 'Простукивание')],
      2,
      at('rhythm', 75),
    ),
    goal(
      'month',
      0,
      5,
      'Пять встреч',
      'Пройдите любые пять занятий первого месяца. Между ними может пройти сколько угодно времени.',
      [link('/school/month/', 'Первый месяц')],
      5,
      r.days,
    ),
    goal(
      'chain',
      0,
      6,
      'Весь путь сигнала',
      'Пройдите четыре урока об оборудовании. Объясните своими словами, чем тюнер отличается от усилителя.',
      [
        lesson(r, 'cables-01', 'Подключение'),
        lesson(r, 'amps-01', 'Комбик'),
        lesson(r, 'pedals-01', 'Тюнер'),
        lesson(r, 'processors-01', 'Процессор'),
      ],
    ),
    goal(
      'ear',
      1,
      2,
      'Без подсказки',
      'Наберите от 80% в трёх слуховых заданиях. Пропойте ответ перед тем, как проверить себя.',
      [link('/school/ear/', 'Слуховой практикум')],
      3,
      at('ear', 80),
    ),
    goal(
      'repeat',
      1,
      0,
      'Повторить чисто',
      'Запишите в журнал три разбора одной учебной фразы с оценкой от 80%. Оставьте прежние темп и допуск.',
      [link('/school/listener/?exercise=single&tempo=60', 'Одна струна')],
      3,
      countAtTempo(graded, false),
    ),
    goal(
      'read',
      1,
      3,
      'По следам нот',
      'Пройдите два урока и отметьте на карте навык «Тон и полутон». Назовите ноты на грифе без подсказки.',
      [lesson(r, 'guitars-01', 'Гриф и корпус'), lesson(r, 'notes-01', 'Открытые струны'), task(17, r)],
    ),
    goal(
      'tempo',
      1,
      1,
      'Две скорости',
      'Запишите в журнал два исполнения одной фразы при разных темпах с оценкой от 80%. Оставьте один и тот же допуск.',
      [link('/school/listener/?exercise=single&tempo=60', 'Разбор игры')],
      2,
      countAtTempo(graded, true),
    ),
    goal(
      'band',
      1,
      4,
      'Вместе с группой',
      'Сыграйте три разные пьесы. После самопроверки отметьте любой уровень в каждой из них.',
      [link('/school/band/', 'Выбрать пьесу')],
      3,
      r.band.size,
    ),
    goal(
      'writer',
      2,
      5,
      'Первая форма',
      'На карте соберите четыре такта, придумайте ответ на короткую фразу и разверните её в форму AABA.',
      [task(12, r), task(18, r), task(19, r)],
    ),
    goal(
      'studio',
      2,
      6,
      'Из идеи в демо',
      'Сохраните в браузере аккордовую последовательность и версию студийного проекта. Проверьте обе записи в журнале.',
      [link('/school/harmony/', 'Аккорды', has('harmony')), link('/school/studio/', 'Студия', has('studio'))],
    ),
    goal(
      'combine',
      2,
      3,
      'Семь граней',
      'На карте отметьте хотя бы один навык в каждой из семи ветвей. Уровень выбираете сами.',
      [link('/academy/', 'Карта навыков')],
      7,
      new Set(skills.filter((x) => r.skills.done[x.id]).map((x) => x.branch)).size,
    ),
    goal(
      'tour',
      2,
      4,
      'На одной сцене',
      'Отработайте переход между частями, подхват и карту репетиции. Сыграйте для себя короткую концертную версию.',
      [task(36, r), task(46, r), task(47, r)],
    ),
  ];
}
export type Challenge = ReturnType<typeof challenges>[number];
export function applyMark(
  r: Results,
  id: Goal,
  action: 'join' | 'leave' | 'claim',
  day = today(),
): Marks | undefined {
  const marks = { ...r.marks };
  const c = challenges(r).find((x) => x.id === id);
  if (!c || c.earned) return;
  if (action === 'join' && !c.active) marks[id] = 'active';
  else if (action === 'leave' && c.active) delete marks[id];
  else if (action === 'claim' && c.ready && c.active && validDay(day)) marks[id] = day;
  else return;
  return marks;
}
