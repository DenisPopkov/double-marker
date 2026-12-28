// Aggregates from an actual performance. No audio, filenames or individual notes.
export type Execution = {
  ref: string;
  tolerance: number;
  count: number;
  pulse: number;
  judged: number;
  inTune: number;
  missed: number;
  extra: number;
  uncertain: boolean;
};
export function validExecution(data: unknown): data is Execution {
  if (!data || typeof data !== 'object') return false;
  const r = data as Execution;
  return (
    typeof r.ref === 'string' &&
    /^[a-z0-9-]{1,42}$/.test(r.ref) &&
    typeof r.uncertain === 'boolean' &&
    [r.count, r.pulse, r.judged, r.inTune, r.missed, r.extra, r.tolerance].every(
      (n) => Number.isSafeInteger(n) && n >= 0 && n <= 20000,
    ) &&
    r.count > 0 &&
    r.pulse + r.missed <= r.count &&
    r.inTune <= r.judged &&
    r.inTune + r.missed <= r.count &&
    r.judged <= r.count &&
    r.tolerance >= 1 &&
    r.tolerance <= 500
  );
}
