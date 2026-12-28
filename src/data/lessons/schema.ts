export type Level = 0 | 1 | 2 | 3;
export interface LessonDraft {
  title: string;
  lead: string;
  minutes: number;
  level: Level;
  body: string[];
  steps: string[];
  mistake: string;
  question: string;
  answer: string;
}
