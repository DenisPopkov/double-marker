import '../../src/styles/global.css';
import '../../src/school/orientation/mirror.css';
import '../../src/school/access/access.css';
import '../../src/school/school.css';
import { createRoot } from 'react-dom/client';
import { Reader } from '../../src/academy/Reader';
import { references } from './reference';
import { Journey } from '../../src/pathway/Journey';
import { Month } from '../../src/school/Month';
import { Doctor } from '../../src/school/Doctor';
import { Practice } from '../../src/school/practice/Practice';
import { Listener } from '../../src/performance/Listener';
import { Ear } from '../../src/performance/Ear';
import { Drills } from '../../src/school/drills/Drills';
import { Tuner } from '../../src/school/tuner/Tuner';
import { Groove } from '../../src/performance/Groove';
import { Generator } from '../../src/score/Generator';
import { Atlas } from '../../src/score/Atlas';
import { Composer } from '../../src/score/Composer';
import { Harmony } from '../../src/school/harmony/Harmony';
import { Band } from '../../src/school/band/Band';
import { Studio } from '../../src/school/studio/Studio';
import { Anatomy } from '../../src/school/anatomy/Anatomy';
import { StringLab } from '../../src/school/StringLab';
import { SoundCourse } from '../../src/school/SoundCourse';
import { SetupBench } from '../../src/school/bench/Bench';
import { Planner } from '../../src/school/setup/Planner';
import { Library } from '../../src/school/tones/Library';
import { RigLab } from '../../src/school/RigLab';
import { Coach } from '../../src/school/coach/Coach';
import { Progress } from '../../src/school/progress/Progress';
import { Achievements } from '../../src/school/achievements/Achievements';
import { Annotations } from '../../src/school/reader/Annotations';
import { observeHand } from '../../src/school/profile';
import { Frame, Heading, Home, ShortLesson } from './shell';
import { kit, current, siteUrl } from './host';
import type { KitTool } from './manifest';
import './course.css';

const labs: Record<KitTool, React.ComponentType> = {
  ...references,
  academy: () => <Journey links={kit.map} />,
  month: () => <Month diary="/read/90-dney/" intro="/read/odna-nota/?chapter=1&intro=1" />,
  doctor: Doctor,
  practice: Practice,
  listener: Listener,
  ear: Ear,
  drills: Drills,
  tuner: Tuner,
  race: Groove,
  generator: Generator,
  score: Composer,
  chords: () => <Atlas total={kit.totalChords} />,
  harmony: Harmony,
  band: Band,
  studio: Studio,
  parts: Anatomy,
  strings: StringLab,
  sound: SoundCourse,
  setup: SetupBench,
  chain: Planner,
  compare: Library,
  rig: RigLab,
  coach: Coach,
  progress: Progress,
  achievements: () => <Achievements programs={[kit.plan]} />,
  notes: () => (
    <Annotations
      books={kit.books.map((b) => ({
        id: b.id,
        title: b.title,
        url: '/read/' + b.slug + '/',
        chapters: b.contents,
      }))}
    />
  ),
};
function Course() {
  const book = kit.books.find((b) => b.id === current);
  if (book) {
    const next = kit.books[(kit.books.indexOf(book) + 1) % kit.books.length];
    return (
      <article className="reading">
        <Heading book={book} />
        <div className="wrap">
          <Reader
            book={book}
            next={{
              id: next.id,
              title: next.title,
              chapters: next.contents.length,
              read: next === book ? 'index.html' : next.id + '.html',
            }}
          />
        </div>
      </article>
    );
  }
  const lesson = kit.lessons.find((l) => l.id === current);
  if (lesson) return <ShortLesson lesson={lesson} />;
  if (Object.hasOwn(labs, current)) {
    const Tool = labs[current as KitTool];
    return <Tool />;
  }
  return <Home />;
}
observeHand();
document.addEventListener('click', (e) => {
  const anchor = (e.target as HTMLElement)?.closest('a');
  if (anchor?.getAttribute('href')?.startsWith('/'))
    anchor.setAttribute('href', siteUrl(anchor.getAttribute('href')!));
});
createRoot(document.querySelector('#kit')!).render(
  <Frame>
    <Course />
  </Frame>,
);
