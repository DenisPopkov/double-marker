import type { Figure } from '../../academy/model';
export type Prompt = {
  ask: string;
  choices?: string[];
  audio?: string;
  examples?: string[];
  figure?: Figure;
  context?: string;
};
export type Solution = {
  correct: string;
  why: string;
  practice: string[];
  criteria: string[];
  figure?: Figure;
  examples?: string[];
};
export type RecallCard = Prompt & { solution: Solution };
