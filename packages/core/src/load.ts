// Training load for the coach dashboard (football and any session-RPE sport).

export interface SessionLoadInput { rpe: number | null; duration_s: number | null; day: string /* YYYY-MM-DD */ }

/** Foster session load in arbitrary units: RPE × minutes */
export const sessionLoad = (s: SessionLoadInput) =>
  s.rpe != null && s.duration_s != null ? s.rpe * (s.duration_s / 60) : 0;

const DAY = 864e5;
const dayNum = (d: string) => Math.floor(Date.parse(d + 'T00:00:00Z') / DAY);

/**
 * Acute:chronic workload ratio on `today`: last 7 days ÷ weekly average of the last 28 days.
 * Returns null without 28 days of history or zero chronic load.
 * Sweet spot is usually 0,8–1,3, and above 1,5 is an injury-risk flag.
 */
export function acwr(sessions: SessionLoadInput[], today: string): number | null {
  const t = dayNum(today);
  const first = Math.min(...sessions.map(s => dayNum(s.day)));
  if (!sessions.length || t - first < 27) return null;
  let acute = 0, chronic = 0;
  for (const s of sessions) {
    const age = t - dayNum(s.day);
    if (age < 0 || age >= 28) continue;
    const l = sessionLoad(s);
    chronic += l;
    if (age < 7) acute += l;
  }
  const weekly = chronic / 4;
  return weekly > 0 ? Math.round((acute / weekly) * 100) / 100 : null;
}
