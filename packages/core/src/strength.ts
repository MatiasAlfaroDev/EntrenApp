// Barbell math ported from the original single-file app (index.html).

// Bromley coefficients for 1–10 reps. Epley (1 + r/30) above 10; the two agree at 10.
const BROMLEY = [1, 1.07, 1.12, 1.15, 1.18, 1.21, 1.23, 1.27, 1.3, 1.33] as const;

export function repCoef(reps: number): number {
  const r = Math.max(1, Math.round(reps));
  return r <= 10 ? BROMLEY[r - 1]! : 1 + r / 30;
}

export interface LoadSet { load: number | null; reps: number | null; rir?: number | null; rpe?: number | null }

/** Reps in reserve: explicit RIR, else derived from RPE (RPE 8 = 2 RIR), else 0 */
export function rirOf(s: LoadSet): number {
  if (s.rir != null) return s.rir;
  if (s.rpe != null) return Math.max(0, 10 - s.rpe);
  return 0;
}

/** Estimated 1RM: kg × coef(reps + RIR). 0 when not a loaded set. */
export function e1rm(s: LoadSet): number {
  return s.load && s.load > 0 && s.reps && s.reps > 0 ? s.load * repCoef(s.reps + rirOf(s)) : 0;
}

export const roundTo = (x: number, step: number) => Math.round(x / step) * step;

/**
 * Suggested load for a target (reps + RIR), from a reference set already done.
 * Keeps the reference load when the change would be smaller than one step.
 */
export function suggestLoad(ref: LoadSet, targetReps: number, targetRir = 0, step = 2.5, floor = 0): number | null {
  const est = e1rm(ref);
  if (!est || !ref.load) return null;
  let kg = roundTo(est / repCoef(targetReps + targetRir), step);
  if (Math.abs(kg - ref.load) < step) kg = ref.load;
  return Math.max(kg, floor);
}

/** Warm-up ramp: empty bar, 40, 60, 75 and 85 % of the working load */
export function warmups(workKg: number, bar = 20): { load: number; reps: number }[] {
  if (!(workKg >= 40)) return [];
  const out: { load: number; reps: number }[] = [];
  for (const [pct, reps] of [[0, 8], [0.4, 5], [0.6, 3], [0.75, 2], [0.85, 1]] as const) {
    const kg = pct ? Math.max(bar, roundTo(workKg * pct, 5)) : bar;
    if (kg <= workKg - 5 && !out.some(x => x.load === kg)) out.push({ load: kg, reps });
  }
  return out;
}

export interface PlateConfig { bar: number; plates: number[]; collarKg: number }
export const DEFAULT_PLATES: PlateConfig = { bar: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25], collarKg: 0 };

/** Plates per side, heaviest first. `missing` is the total kg that can't be loaded with these plates. */
export function platesFor(totalKg: number, cfg: PlateConfig = DEFAULT_PLATES): { perSide: number[]; missing: number } | null {
  if (!(totalKg >= cfg.bar)) return null;
  let side = (totalKg - cfg.bar - cfg.collarKg) / 2;
  if (side < 0) return null;
  const perSide: number[] = [];
  for (const p of [...cfg.plates].sort((a, b) => b - a)) {
    while (side >= p - 1e-9) { side -= p; perSide.push(p); }
  }
  return { perSide, missing: side > 0.01 ? Math.round(side * 2 * 100) / 100 : 0 };
}

/** Upper end of a reps target: "8-10" → 10, "5" → 5, "AMRAP" → 0 */
export function targetReps(r: string | number): number {
  const m = String(r).match(/(\d+)(?:\s*-\s*(\d+))?/);
  return m ? Number(m[2] ?? m[1]) : 0;
}
