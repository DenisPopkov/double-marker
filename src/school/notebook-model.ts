import type { FinalExam, Checkpoint } from './exam-model';
export type StudyProject = {
  score?: import('../score/model').Chart;
  cycle?: import('../score/model').Chart;
  hands?: import('./HandView').PictureSet;
  demo?: import('../../server/school/demos').Demo;
  sources?: [string, string][];
  terms: Term[];
  assignment: string;
  repeat: string;
  check?: Checkpoint;
  exam?: FinalExam;
  next?: { title: string; href: string; about: string };
};
export type Note = {
  body: string;
  saved: boolean;
  homework: boolean;
  pass: boolean;
  checked: number[];
  highlights: Record<string, import('./reader/ink').RangeMark[]>;
  updated: string;
};
export type Term = {
  words: string[];
  name: string;
  brief: string;
  listen: string;
  notes: number[];
  tone?: import('../music/strings').Colour;
};
