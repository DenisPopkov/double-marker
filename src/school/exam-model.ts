// Chapter numbers start at one, like the reader and the printed table of contents.
export type Checkpoint = { chapter: number; task: string; pass: string };
export type FinalExam = {
  title: string;
  setup: string;
  checkpoints: [Checkpoint, Checkpoint];
  task: string;
  steps: string[];
  criteria: string[];
  errors: { symptom: string; fix: string }[];
  transfer: string;
  related: { id: string; chapter: number; why: string };
};
