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
