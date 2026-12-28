import type { LessonDraft } from './lessons/schema';
import { topics, type Topic, two } from './topics';
import { sound } from './lessons/sound';
import { guitars } from './lessons/guitars';
import { hands } from './lessons/hands';
import { rhythm } from './lessons/rhythm';
import { notes } from './lessons/notes';
import { harmony } from './lessons/harmony';
import { cables } from './lessons/cables';
import { amps } from './lessons/amps';
import { pedals } from './lessons/pedals';
import { processors } from './lessons/processors';

export interface Lesson extends LessonDraft {
  id: string;
  topic: Topic;
  position: number;
  href: string;
}
const manuscripts = { sound, guitars, hands, rhythm, notes, harmony, cables, amps, pedals, processors };
export const lessons: Lesson[] = topics.flatMap((topic) =>
  manuscripts[topic.id].map((draft, i) => {
    const id = topic.id + '-' + two(i + 1);
    return { ...draft, topic, id, position: i + 1, href: '/lessons/' + id + '/' };
  }),
);
export const forTopic = (topic: Topic) => lessons.filter((l) => l.topic.id === topic.id);
export function lessonById(id: string) {
  const lesson = lessons.find((l) => l.id === id);
  if (!lesson) throw new Error('Нет урока ' + id);
  return lesson;
}
export const totalMinutes = (items: { minutes: number }[]) => items.reduce((sum, l) => sum + l.minutes, 0);
export const firstSteps = ['sound-01', 'guitars-01', 'hands-02', 'hands-05', 'hands-08'].map(lessonById);
