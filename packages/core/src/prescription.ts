// Prescriptions are what a coach writes into block_items.sets. Every metric target is fixed, a
// range, or relative to the athlete's own test results, so one template fits every athlete.

import { fmtNum, parseDuration, parseNum, type Metric } from './metrics';
import { roundTo } from './strength';

export type TestKind = '1rm' | 'tm' | '5k' | 'mas' | 'max_hr' | 'vo2max' | 'yoyo' | 'custom';

export type Target =
  | number                                             // 5 reps, 400 m, 80 kg
  | string                                             // free text ("AMRAP", "a tope", "max")
  | { min: number; max: number }                       // 8–10 reps, 150–160 bpm
  | { pct: number; of: TestKind; exercise_id?: string; round?: number } // 75 % 1RM, 105 % of 5 km pace, 90 % MAS
  | { delta: number; from: 'last' };                   // +2,5 kg over last time

export type SetPrescription = Partial<Record<Metric, Target>> & { kind?: 'warmup' | 'work' | 'drop' | 'failure' };

export interface TestResult { kind: TestKind; exercise_id: string | null; value: number; tested_on: string }

export type Resolved = number | string | { min: number; max: number } | null;

/** Latest test of a kind (for 1RM/TM it must match the exercise) */
export function latestTest(tests: TestResult[], kind: TestKind, exerciseId?: string | null): TestResult | null {
  let best: TestResult | null = null;
  for (const t of tests) {
    if (t.kind !== kind) continue;
    if ((kind === '1rm' || kind === 'tm') && t.exercise_id !== (exerciseId ?? null)) continue;
    if (!best || t.tested_on > best.tested_on) best = t;
  }
  return best;
}

export interface ResolveCtx {
  metric: Metric;
  exerciseId: string;
  tests: TestResult[];
  /** value of this metric from the athlete's last matching set, for `delta` targets */
  last?: number | null;
}

/**
 * Turns one target into a concrete value for this athlete.
 * - load as % of 1RM/TM → kg rounded to 2,5 (or `round`)
 * - duration as % of 5k → seconds for the prescribed distance at that % of 5 km pace
 *   (handled by resolveSet because it needs the distance)
 * - speed as % of MAS → m/s
 * Returns null when the test it depends on is missing; the UI shows the raw target instead.
 */
export function resolveTarget(t: Target | undefined, ctx: ResolveCtx): Resolved {
  if (t == null) return null;
  if (typeof t === 'number' || typeof t === 'string') return t;
  if ('min' in t) return t;
  if ('delta' in t) return ctx.last != null ? ctx.last + t.delta : null;
  const test = latestTest(ctx.tests, t.of, t.exercise_id ?? ctx.exerciseId);
  if (!test) return null;
  const raw = test.value * t.pct;
  const step = t.round ?? (ctx.metric === 'load' ? 2.5 : 0);
  return step ? roundTo(raw, step) : Math.round(raw * 100) / 100;
}

/** Resolves every metric in one set. Duration relative to a 5 km test is scaled by distance. */
export function resolveSet(p: SetPrescription, exerciseId: string, tests: TestResult[], last: Partial<Record<Metric, number>> = {}) {
  const out: Partial<Record<Metric, Resolved>> = {};
  for (const [k, t] of Object.entries(p) as [Metric | 'kind', Target][]) {
    if (k === 'kind') continue;
    if (k === 'duration' && typeof t === 'object' && 'pct' in t && t.of === '5k' && typeof p.distance === 'number') {
      const test = latestTest(tests, '5k');
      out.duration = test ? Math.round((test.value / 5000) * p.distance * t.pct * 10) / 10 : null;
      continue;
    }
    out[k] = resolveTarget(t, { metric: k, exerciseId, tests, last: last[k] ?? null });
  }
  return out;
}

// ── What a coach types ↔ Target ──
// "100", "82,5", "75%", "72,5% tm", "+2,5", "8-10", "AMRAP", "1:25", "95% 5k", "110%" (MAS), "85%" (max HR)

/** Test a bare "%" refers to, per metric */
const DEFAULT_OF: Partial<Record<Metric, TestKind>> = { duration: '5k', speed: 'mas', heart_rate: 'max_hr' };
const OF_ALIAS: Record<string, TestKind> = {
  '1rm': '1rm', rm: '1rm', tm: 'tm', '5k': '5k', '5km': '5k', mas: 'mas', vam: 'mas', fc: 'max_hr', fcmax: 'max_hr', hr: 'max_hr',
};
const OF_LABEL: Partial<Record<TestKind, string>> = { tm: 'tm', '5k': '5k', mas: 'mas', max_hr: 'fc', vo2max: 'vo2max', yoyo: 'yoyo' };
export function parseTarget(m: Metric, raw: string): Target | undefined {
  const s = raw.trim();
  if (!s) return undefined;
  let x: RegExpMatchArray | null;
  if ((x = s.match(/^\+\s*(\d+(?:[.,]\d+)?)$/))) return { delta: parseNum(x[1])!, from: 'last' };
  if ((x = s.match(/^(\d+(?:[.,]\d+)?)\s*%\s*([a-z0-9]+)?$/i))) {
    const of = (x[2] && OF_ALIAS[x[2].toLowerCase()]) || DEFAULT_OF[m] || '1rm';
    return { pct: Math.round(parseNum(x[1])! * 100) / 10000, of };
  }
  if ((x = s.match(/^(\d+(?:[.,]\d+)?)\s*-\s*(\d+(?:[.,]\d+)?)$/))) return { min: parseNum(x[1])!, max: parseNum(x[2])! };
  if (m === 'duration' && /^[\d:.,]+$/.test(s)) return parseDuration(s) ?? s;
  if (/^\d+(?:[.,]\d+)?$/.test(s)) return parseNum(s)!;
  return s;
}

export function fmtTarget(m: Metric, t: Target | undefined): string {
  if (t == null) return '';
  if (typeof t === 'string') return t;
  if (typeof t === 'number') return m === 'duration' ? `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}` : fmtNum(t);
  if ('min' in t) return `${fmtNum(t.min)}-${fmtNum(t.max)}`;
  if ('delta' in t) return (t.delta >= 0 ? '+' : '') + fmtNum(t.delta);
  const label = t.of === '1rm' ? '' : ' ' + (OF_LABEL[t.of] ?? t.of);
  return `${fmtNum(t.pct * 100, 1)}%${label}`;
}
