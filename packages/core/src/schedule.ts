// Which week and day of a program a calendar date falls on. Dates are YYYY-MM-DD in the athlete's
// own calendar; parsing them as UTC midnights keeps daylight saving changes out of the count.

const dayNum = (d: string) => Math.floor(Date.parse(d + 'T00:00:00Z') / 864e5);

export function programDay(startDate: string, today: string): { week: number; day: number } | null {
  const n = dayNum(today) - dayNum(startDate);
  return n < 0 ? null : { week: Math.floor(n / 7) + 1, day: (n % 7) + 1 };
}

/** Today's date in the device's own calendar, as YYYY-MM-DD */
export const localISODate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Where an interval block is after `elapsed` seconds: rounds of work then rest, no rest after the last */
export function intervalPhase(elapsed: number, work: number, rest: number, rounds: number):
  { round: number; phase: 'work' | 'rest' | 'done'; left: number } {
  const cycle = work + rest, total = rounds * work + (rounds - 1) * rest;
  if (elapsed >= total) return { round: rounds, phase: 'done', left: 0 };
  const round = Math.floor(elapsed / cycle) + 1, t = elapsed % cycle;
  return t < work ? { round, phase: 'work', left: work - t } : { round, phase: 'rest', left: cycle - t };
}
