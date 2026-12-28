export type MonthCard = {
  day: number;
  week: number;
  title: string;
  minutes: number;
  goal: string;
  /** Source book or workbook lesson. */
  source: string;
};

export type MonthInstrument = 'acoustic' | 'classical' | 'electric';

export type MonthDay = MonthCard & {
  intro: string;
  steps: { minutes: number; text: string }[];
  variants: Record<MonthInstrument, string>;
  manuals?: Partial<Record<MonthInstrument, { title: string; href: string }>>;
  mistake: string;
  fix: string;
  check: string;
  fallback: string;
  score?: { title: string; bars: string[]; legend: string };
};
