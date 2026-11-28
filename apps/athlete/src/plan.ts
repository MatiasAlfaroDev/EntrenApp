// This week of the program a coach assigned, resolved to this athlete's numbers.

import { fmtTarget, localISODate, programDay, resolveSet, type Metric, type SetPrescription, type Target, type TestResult } from '@entrenapp/core';
import { db } from './db';

export type PlannedItem = {
  block_item_id: string; exercise_id: string; name: string; rest_s: number | null; targets: Partial<Record<Metric, string>>[];
  interval?: { rounds: number; rest_s: number };
};
export type PlannedBlock = { type: string; notes: string | null; rounds: number | null; items: PlannedItem[] };
export type PlannedWorkout = { id: string; name: string; blocks: PlannedBlock[] };
export type PlannedDay = { day: number; date: string; workout: PlannedWorkout | null; doneSession: string | null };
export type Planned = { program: { id: string; name: string; weeks: number }; week: number; today: number; days: PlannedDay[] };

type Raw = {
  id: string; name: string; day: number; position: number;
  blocks: { position: number; type: string; notes: string | null; rounds: number | null; rest_s: number | null;
    block_items: { id: string; position: number; exercise_id: string; sets: SetPrescription[]; rest_s: number | null; exercises: { name: string } | null }[] }[];
};

const KEY = (uid: string) => `entreno:plan:${uid}`;
export function cachedPlan(uid: string): Planned | null {
  try { const p = JSON.parse(localStorage.getItem(KEY(uid)) ?? 'null'); return p?.date === localISODate() && p.plan?.days ? p.plan : null; } catch { return null; }
}
const addDays = (iso: string, n: number) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return localISODate(d); };

/** undefined: no active assigned program. Throws when offline so the cached week stays. */
export async function loadWeek(uid: string): Promise<Planned | undefined> {
  const today = localISODate();
  const { data: prog, error } = await db.from('programs').select('id,name,start_date,weeks').eq('athlete_id', uid).not('org_id', 'is', null)
    .eq('status', 'active').lte('start_date', today).order('start_date', { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  if (!prog?.start_date) return undefined;
  const at = programDay(prog.start_date, today)!;

  const [ws, tests] = await Promise.all([
    db.from('workouts')
      .select('id,name,day,position,blocks(position,type,notes,rounds,rest_s,block_items(id,position,exercise_id,sets,rest_s,exercises(name)))')
      .eq('program_id', prog.id).eq('week', at.week).order('day').order('position'),
    db.from('athlete_tests').select('kind,exercise_id,value,tested_on').eq('athlete_id', uid),
  ]);
  if (ws.error) throw ws.error;
  const raws = (ws.data ?? []) as unknown as Raw[];
  const results = (tests.data ?? []) as TestResult[];
  const { data: done } = raws.length
    ? await db.from('sessions').select('id,workout_id').eq('athlete_id', uid).eq('status', 'done').in('workout_id', raws.map(w => w.id))
    : { data: [] };

  const resolve = (w: Raw): PlannedWorkout => ({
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
  });

  const weekStart = addDays(today, -(at.day - 1));
  const plan: Planned = {
    program: { id: prog.id, name: prog.name, weeks: prog.weeks }, week: at.week, today: at.day,
    days: [1, 2, 3, 4, 5, 6, 7].map(day => {
      const w = raws.find(x => x.day === day);
      return { day, date: addDays(weekStart, day - 1), workout: w ? resolve(w) : null, doneSession: done?.find(s => s.workout_id === w?.id)?.id ?? null };
    }),
  };
  try { localStorage.setItem(KEY(uid), JSON.stringify({ date: today, plan })); } catch { /* full */ }
  return plan;
}

/** What one exercise asks for, in words: "3 × 5 con 112,5 kg", "6 × 400 m en 1:36", "3 × 0:30" */
export function summary(it: PlannedItem): string {
  const n = it.targets.length, t = it.targets[0] ?? {};
  const all = (m: Metric) => it.targets.every(x => x[m] === t[m]) ? t[m] : undefined;
  const reps = all('reps'), load = all('load'), dist = all('distance'), dur = all('duration');
  const kg = load && (/%|^\+/.test(load) ? load : `${load} kg`);
  if (dist) return `${n} × ${dist} m${dur ? ` en ${dur}` : ''}`;
  if (reps) return `${n} × ${reps}${kg ? ` con ${kg}` : ''}`;
  if (dur) return `${n > 1 ? `${n} × ` : ''}${dur}`;
  return `${n} ${n === 1 ? 'serie' : 'series'}${kg ? ` con ${kg}` : ''}`;
}
