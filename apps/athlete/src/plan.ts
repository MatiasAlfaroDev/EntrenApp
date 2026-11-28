// Today's workout from the program a coach assigned, resolved to this athlete's numbers.

import { fmtTarget, localISODate, programDay, resolveSet, type Metric, type SetPrescription, type Target, type TestResult } from '@entrenapp/core';
import { db } from './db';

export type PlannedItem = {
  block_item_id: string; exercise_id: string; name: string; rest_s: number | null; targets: Partial<Record<Metric, string>>[];
  interval?: { rounds: number; rest_s: number };
};
export type PlannedBlock = { type: string; notes: string | null; rounds: number | null; items: PlannedItem[] };
export type Planned = {
  program: { id: string; name: string }; week: number; day: number; done: boolean;
  workout: { id: string; name: string; blocks: PlannedBlock[] } | null;   // null: rest day
};

type Raw = {
  id: string; name: string;
  blocks: { position: number; type: string; notes: string | null; rounds: number | null; rest_s: number | null;
    block_items: { id: string; position: number; exercise_id: string; sets: SetPrescription[]; rest_s: number | null; exercises: { name: string } | null }[] }[];
};

const KEY = (uid: string) => `entreno:plan:${uid}`;
export function cachedPlan(uid: string): Planned | null {
  try { const p = JSON.parse(localStorage.getItem(KEY(uid)) ?? 'null'); return p?.date === localISODate() ? p.plan : null; } catch { return null; }
}

/** undefined: no active assigned program */
export async function loadToday(uid: string): Promise<Planned | undefined> {
  const today = localISODate();
  const { data: prog, error } = await db.from('programs').select('id,name,start_date').eq('athlete_id', uid).not('org_id', 'is', null)
    .eq('status', 'active').lte('start_date', today).order('start_date', { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;                      // offline: keep the cached plan
  if (!prog?.start_date) return undefined;
  const at = programDay(prog.start_date, today)!;

  const [{ data: ws }, { data: tests }] = await Promise.all([
    db.from('workouts')
      .select('id,name,blocks(position,type,notes,rounds,rest_s,block_items(id,position,exercise_id,sets,rest_s,exercises(name)))')
      .eq('program_id', prog.id).eq('week', at.week).eq('day', at.day).order('position').limit(1),
    db.from('athlete_tests').select('kind,exercise_id,value,tested_on').eq('athlete_id', uid),
  ]);
  const w = (ws?.[0] ?? null) as Raw | null;
  const { count } = w ? await db.from('sessions').select('id', { count: 'exact', head: true })
    .eq('athlete_id', uid).eq('workout_id', w.id).eq('status', 'done') : { count: 0 };
  const results = (tests ?? []) as TestResult[];

  const plan: Planned = {
    program: { id: prog.id, name: prog.name }, ...at, done: (count ?? 0) > 0,
    workout: w && {
      id: w.id, name: w.name,
      blocks: [...w.blocks].sort((a, b) => a.position - b.position).map(b => ({
        type: b.type, notes: b.notes, rounds: b.rounds,
        items: [...b.block_items].sort((a, c) => a.position - c.position).map(i => ({
          block_item_id: i.id, exercise_id: i.exercise_id, name: i.exercises?.name ?? 'Ejercicio', rest_s: i.rest_s ?? b.rest_s,
          ...(b.type === 'interval' ? { interval: { rounds: b.rounds ?? 6, rest_s: b.rest_s ?? 60 } } : {}),
          targets: (i.sets.length ? i.sets : [{}]).map(p => {
            const r = resolveSet(p, i.exercise_id, results);
            // A target whose test is missing falls back to what the coach wrote ("75%")
            return Object.fromEntries(Object.entries(r).map(([m, v]) =>
              [m, fmtTarget(m as Metric, (v ?? p[m as Metric]) as Target)])) as Partial<Record<Metric, string>>;
          }),
        })),
      })),
    },
  };
  try { localStorage.setItem(KEY(uid), JSON.stringify({ date: today, plan })); } catch { /* full */ }
  return plan;
}

/** "3 × 5, 112,5 kg" style summary of an item's targets */
export function summary(it: PlannedItem): string {
  const t = it.targets[0] ?? {};
  const same = it.targets.every(x => JSON.stringify(x) === JSON.stringify(t));
  const parts = [t.reps && `${it.targets.length} × ${t.reps}`, t.load && (/^\d/.test(t.load) && !t.load.includes('%') ? `${t.load} kg` : t.load),
    t.distance && `${it.targets.length} × ${t.distance} m`, t.duration, t.rir && `RIR ${t.rir}`, t.rpe && `RPE ${t.rpe}`].filter(Boolean);
  return (parts.length ? parts.join(', ') : `${it.targets.length} series`) + (same ? '' : ', variable');
}
