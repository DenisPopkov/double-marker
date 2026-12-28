import type { Level } from '../lessons/schema';
export interface StudyText {
  level: Level;
  minutes: number;
  title: string;
  lead: string;
  body: string;
  steps: [string, string];
  mistake: string;
  question: string;
  correct: string;
  other: [string, string];
  because: string;
}
