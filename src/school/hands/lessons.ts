import { sessions, shotFor } from './scenes';
import { linkFor } from './timeline';

// The linked lessons and the two classroom frames have different authors.
// Never assume two independent recordings have a common clock.
function pair(lesson: string, view: string, cue: number, other: string, point: number) {
  const session = sessions.find((s) => s.id === lesson);
  if (!session || !session.views.includes(view) || !session.views.includes(other) || view === other)
    throw Error('Недопустимая пара ракурсов');
  const frame = (id: string, i: number) => {
    const shot = shotFor(id);
    return { shot, frame: shot.cues[i].frame };
  };
  return linkFor({ session, ...frame(view, cue), still: frame(other, point) }) + '#frames';
}
export const techniqueLessons = [
  {
    id: 'seat',
    title: 'Опора гитары',
    topic: 'Посадка',
    url: 'https://www.thisisclassicalguitar.com/basic-posture-and-sitting-position-guitar/',
    observe:
      'На общем плане найдите места опоры корпуса. При смене ракурса следите за наклоном верхней деки относительно туловища.',
    try: 'Сядьте с гитарой. Оставьте предплечье у края корпуса. Уберите нажим пальцев на гриф и снова коснитесь струн. Повторите три раза.',
    check: 'Остаётся ли головка на одной высоте, когда рука на грифе свободна?',
    detail: 'Следите за плечом и верхним порожком.',
    frames: pair('posture', 'angle', 0, 'seat', 1),
  },
  {
    id: 'fret',
    title: 'Кончики пальцев',
    topic: 'Рука на грифе',
    url: 'https://www.thisisclassicalguitar.com/left-hand-technique-tips-guitar/',
    observe:
      'С одного ракурса проследите за расстоянием от ладони до грифа. С другого посмотрите, какой частью пальца музыкант касается струны.',
    try: 'Прижмите вторую струну на первом ладу указательным. Сыграйте её, затем открытую первую, сохранив прижим. Если первая глохнет, чуть измените наклон пальца.',
    check: 'Получилось ли услышать до и ми вместе три раза подряд?',
    detail: 'Сравните сгиб пальцев у корпуса и у порожка.',
    frames: pair('shift', 'barre', 1, 'travel', 0),
  },
  {
    id: 'pluck',
    title: 'Путь после щипка',
    topic: 'Рука у розетки',
    url: 'https://www.thisisclassicalguitar.com/basic-right-hand-technique-for-classical-guitar/',
    observe:
      'Сначала проследите за кистью. Когда камера покажет струны глазами исполнителя, найдите точку, где палец сходит со струны.',
    try: 'Сыграйте открытую третью струну указательным пальцем, вторую — средним. Сделайте паузу. Проследите, как каждый палец движется к ладони.',
    check: 'Слышны ли соль и си? Получается ли повторить пару без широкого взмаха кистью?',
    detail: 'Найдите просвет между пальцами и струнами.',
    frames: pair('fingerstyle', 'bridge', 1, 'pluck', 1),
  },
];
