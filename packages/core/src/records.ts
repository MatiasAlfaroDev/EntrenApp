// Personal records across any metric type.

import { e1rm } from './strength';

export interface LoggedSet {
  id: string;
  exercise_id: string;
  kind?: 'warmup' | 'work' | 'drop' | 'failure';
  load_kg?: number | null; reps?: number | null; rir?: number | null; rpe?: number | null;
  duration_s?: number | null; distance_m?: number | null; height_cm?: number | null;
  completed_at: string | null;
}

export type RecordKind = 'e1rm' | 'max_load' | 'max_reps' | 'max_volume' | 'max_height' | 'fastest' | 'longest';

export interface PR { kind: RecordKind; value: number; set_id: string; distance_m?: number }

const counts = (s: LoggedSet) => s.completed_at != null && s.kind !== 'warmup';

/** Values a set scores for each record kind. "fastest" is per exact distance (time over 400 m). */
function scores(s: LoggedSet): [RecordKind, number, number?][] {
  const out: [RecordKind, number, number?][] = [];
  const load = s.load_kg ?? 0, reps = s.reps ?? 0;
  if (load > 0 && reps > 0) {
    out.push(['e1rm', e1rm({ load, reps, rir: s.rir, rpe: s.rpe })], ['max_load', load], ['max_volume', load * reps]);
  }
  if (reps > 0 && !(load > 0)) out.push(['max_reps', reps]);
  if ((s.height_cm ?? 0) > 0) out.push(['max_height', s.height_cm!]);
  if ((s.distance_m ?? 0) > 0 && (s.duration_s ?? 0) > 0) out.push(['fastest', s.duration_s!, s.distance_m!]);
  else if ((s.duration_s ?? 0) > 0 && !(s.distance_m ?? 0)) out.push(['longest', s.duration_s!]);
  return out;
}

const keyOf = (k: RecordKind, d?: number) => (k === 'fastest' ? `fastest:${d}` : k);
const better = (k: RecordKind, a: number, b: number) => (k === 'fastest' ? a < b - 1e-6 : a > b + 1e-6);

/** Best of each record kind for one exercise. */
export function bestRecords(sets: LoggedSet[]): Map<string, PR> {
  const best = new Map<string, PR>();
  for (const s of sets) {
    if (!counts(s)) continue;
    for (const [k, v, d] of scores(s)) {
      const key = keyOf(k, d), cur = best.get(key);
      if (!cur || better(k, v, cur.value)) best.set(key, { kind: k, value: v, set_id: s.id, ...(d ? { distance_m: d } : {}) });
    }
  }
  return best;
}

/**
 * Which new sets beat the previous history. Sets are compared in order, so two PRs in the same
 * session both count, as in the original app. A first-ever set is not a PR.
 */
export function newRecords(history: LoggedSet[], fresh: LoggedSet[]): Map<string, RecordKind[]> {
  const best = bestRecords(history);
  const out = new Map<string, RecordKind[]>();
  for (const s of fresh) {
    if (!counts(s)) continue;
    for (const [k, v, d] of scores(s)) {
      const key = keyOf(k, d), cur = best.get(key);
      if (cur && better(k, v, cur.value)) out.set(s.id, [...(out.get(s.id) ?? []), k]);
      if (!cur || better(k, v, cur.value)) best.set(key, { kind: k, value: v, set_id: s.id });
    }
  }
  return out;
}

// ── Progress over time: one point per day for the measure that matters for this exercise ──

export type DatedSet = LoggedSet & { day: string /* YYYY-MM-DD */ };
export type Progress = {
  kind: 'e1rm' | 'fastest' | 'max_height' | 'longest' | 'max_reps';
  distance_m?: number;
  points: { day: string; value: number; set_id: string }[];
};

export function progressPoints(sets: DatedSet[]): Progress | null {
  const done = sets.filter(counts);
  const pick = (kind: Progress['kind'], value: (s: DatedSet) => number | null, lower = false, distance_m?: number): Progress => {
    const best = new Map<string, { value: number; set_id: string }>();
    for (const s of done) {
      const v = value(s);
      if (v == null || !(v > 0)) continue;
      const cur = best.get(s.day);
      if (!cur || (lower ? v < cur.value : v > cur.value)) best.set(s.day, { value: v, set_id: s.id });
    }
    const points = [...best].map(([day, b]) => ({ day, ...b })).sort((a, b) => a.day.localeCompare(b.day));
    return { kind, ...(distance_m ? { distance_m } : {}), points };
  };

  if (done.some(s => (s.load_kg ?? 0) > 0 && (s.reps ?? 0) > 0))
    return pick('e1rm', s => (s.load_kg && s.reps ? e1rm({ load: s.load_kg, reps: s.reps, rir: s.rir, rpe: s.rpe }) : null));
  const timed = done.filter(s => (s.distance_m ?? 0) > 0 && (s.duration_s ?? 0) > 0);
  if (timed.length) {
    const freq = new Map<number, number>();
    for (const s of timed) freq.set(s.distance_m!, (freq.get(s.distance_m!) ?? 0) + 1);
    const d = [...freq].sort((a, b) => b[1] - a[1])[0]![0];
    return pick('fastest', s => (s.distance_m === d ? s.duration_s ?? null : null), true, d);
  }
  if (done.some(s => (s.height_cm ?? 0) > 0)) return pick('max_height', s => s.height_cm ?? null);
  if (done.some(s => (s.duration_s ?? 0) > 0)) return pick('longest', s => s.duration_s ?? null);
  if (done.some(s => (s.reps ?? 0) > 0)) return pick('max_reps', s => s.reps ?? null);
  return null;
}
