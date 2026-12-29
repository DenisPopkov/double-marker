import { lessonItem } from '../../src/data/studies';
import { skills } from '../../src/pathway/course';
import { checks } from '../../src/pathway/checks';
import { possibleStages } from '../../src/school/stages';
import { validRef, type Round } from '../../src/school/recall/clock';
import type { RecallCard } from '../../src/school/recall/model';
import { missing } from '../common';
import { workById } from '../press';
import { studyFor } from '../workshops';
import { month } from './month';
import { programFor } from './programs';

function fromChapter(id: string, chapter: number, round: Round): RecallCard {
  const unit = workById(id)?.units[chapter - 1];
  if (!unit) throw missing();
  const n = round === 'week' ? 1 : 2;
  const q = unit.tasks[n - 1];
  const sound = '/api/editions/' + id + '/chapters/' + chapter + '/audio/';
  const clip = (i: number) => sound + i + '.wav';
  const { figure } = unit;
  return {
    ask: q.ask,
    choices: [...q.choices].sort((a, b) => a.localeCompare(b, 'ru')),
    audio: q.ear ? sound + 'q' + n + '.wav' : undefined,
    figure: !q.ear ? figure : undefined,
    examples: !q.ear ? unit.audio.map((_, i) => clip(i + 1)) : undefined,
    solution: {
      correct: q.correct,
      why: q.why,
      practice: [unit.tryIt],
      criteria: [
        round === 'week'
          ? 'Я могу объяснить результат и ещё раз получить его без подсказки.'
          : 'Я повторил задание по памяти и объяснил, что изменится, если поменять один параметр примера.',
      ],
      examples: unit.audio.map((_, i) => clip(i + 1)),
      figure,
    },
  };
}
export function recallCard(ref: string, round: Round): RecallCard {
  if (!validRef(ref)) throw missing();
  const later = round === 'month';
  const n = Number(ref.split('-').at(-1));
  if (ref.startsWith('month-')) {
    const day = month[n - 1];
    return {
      ask: later
        ? 'Вы хотите выполнить задание. По чему поймёте, что получилось?'
        : 'Что вы попробуете изменить в первую очередь?',
      context: later ? day.goal : day.mistake,
      solution: {
        correct: later ? day.check : day.fix,
        why: '',
        practice: day.steps.map((s) => s.text),
        criteria: [day.check],
      },
    };
  }
  if (ref.startsWith('skill-')) {
    const skill = skills[n];
    return {
      ask: later
        ? 'Опишите последовательность действий для этого навыка.'
        : 'По каким признакам вы оцените результат?',
      context: skill.name,
      solution: {
        correct: later ? skill.task : skill.check,
        why: '',
        practice: [skill.task],
        criteria: [skill.check],
      },
    };
  }
  if (ref.startsWith('exam-')) {
    const [project, brief, criteria, items] = checks[n];
    const [ask, choices, key, why] = items[later ? 1 : 0];
    return {
      ask,
      choices,
      context: project + ' · ' + brief,
      solution: { correct: choices[key], why, practice: [brief], criteria },
    };
  }
  const [id, part] = ref.split('.');
  if (possibleStages.has(ref)) {
    const stage = programFor(id).stages[Number(part) - 1];
    const card = fromChapter(stage.id, stage.chapter, round);
    card.context = stage.book + ' · ' + stage.unit;
    card.solution.practice = [stage.work.task];
    card.solution.criteria = [stage.work.pass];
    return card;
  }
  if (part) return fromChapter(id, Number(part), round);
  const lesson = lessonItem(id);
  if (!lesson) throw missing();
  if ('answerIndex' in lesson) {
    if (later) {
      const card = fromChapter(lesson.topic.id, lesson.chapter, 'month');
      card.context = 'Связанная глава · ' + lesson.topic.title;
      card.solution.practice = lesson.steps;
      card.solution.criteria = ['Я исполнил оба такта подряд и проверил, что получилось.', lesson.mistake];
      return card;
    }
    return {
      ask: lesson.question,
      choices: lesson.choices,
      solution: {
        correct: lesson.correct,
        why: lesson.because,
        practice: lesson.steps,
        criteria: [lesson.mistake],
      },
    };
  }
  const field = studyFor(id, true);
  return later
    ? {
        ask: lesson.question,
        solution: {
          correct: lesson.answer,
          why: '',
          practice: [...lesson.steps, field.follow],
          criteria: [lesson.mistake],
        },
      }
    : {
        ask: field.ask,
        choices: field.options,
        context: field.premise,
        solution: {
          correct: field.options[field.key],
          why: field.why,
          practice: [field.setup, ...field.actions],
          criteria: [field.point],
        },
      };
}
