import { possibleStages } from './stages';
import { readLocal } from './local';
export type StageCard = {
  period: string;
  id: string;
  chapter: number;
  book: string;
  unit: string;
  url: string;
  work: { task: string; pass: string };
};
export type ProgramCard = { id: string; forWhom: string; result: string; weeks: number; stages: StageCard[] };
export const programKey = 'dm.school.programs.v1';
export const stageRef = (id: string, i: number) => id + '.' + (i + 1);
export function completedStages() {
  const hits = readLocal<unknown>(programKey, []);
  return new Set(
    Array.isArray(hits) ? hits.filter((v): v is string => typeof v === 'string' && possibleStages.has(v)) : [],
  );
}
