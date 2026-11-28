// Exercise library cache and the in-progress session draft (both survive offline and reloads).

import { useEffect, useState } from 'react';
import { METRIC_COLUMN, parseDuration, parseNum, type Metric, type Tables } from '@entrenapp/core';
import { db } from './db';

export type Exercise = Pick<Tables<'exercises'>, 'id' | 'name' | 'category' | 'owner_id' | 'org_id' | 'video_url'> & { metrics: Metric[]; equipment?: string[] };

const load = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const keep = (k: string, v: unknown) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

const EX_KEY = 'entreno:exercises';
let exCache: Exercise[] = load(EX_KEY, []);
const exListeners = new Set<(e: Exercise[]) => void>();
function setExercises(list: Exercise[]) {
  exCache = list.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  keep(EX_KEY, exCache);
  exListeners.forEach(l => l(exCache));
}
export async function refreshExercises() {
  const { data } = await db.from('exercises').select('id,name,category,metrics,owner_id,org_id,video_url,equipment').eq('archived', false);
  if (data) {
    // keep exercises created offline that the server doesn't have yet
    const ids = new Set(data.map(e => e.id));
    setExercises([...(data as Exercise[]), ...exCache.filter(e => !ids.has(e.id) && e.owner_id)]);
  }
}
export function addLocalExercise(e: Exercise) { setExercises([...exCache.filter(x => x.id !== e.id), e]); }
export function useExercises() {
  const [list, setList] = useState(exCache);
  useEffect(() => { exListeners.add(setList); refreshExercises(); return () => { exListeners.delete(setList); }; }, []);
  return list;
}
export const exerciseById = (id: string) => exCache.find(e => e.id === id);

// ── Session draft ──

/** `at` is when the set was completed; null once unchecked; absent if never saved */
export type DraftSet = { id: string; v: Partial<Record<Metric, string>>; done: boolean; at?: string | null };
/** Items from a coach's program carry the prescription they came from and its resolved targets */
export type DraftItem = {
  exercise_id: string; sets: DraftSet[]; block_item_id?: string; targets?: Partial<Record<Metric, string>>[];
  rest_s?: number | null; interval?: { rounds: number; rest_s: number };
};
export type Draft = { id: string; name: string; started_at: string; items: DraftItem[]; program_id?: string; workout_id?: string; notes?: string[] };

const draftKey = (uid: string) => `entreno:draft:${uid}`;
export const loadDraft = (uid: string): Draft | null => load(draftKey(uid), null);
export const saveDraft = (uid: string, d: Draft | null) => keep(draftKey(uid), d);

export const newSet = (): DraftSet => ({ id: crypto.randomUUID(), v: {}, done: false });

/** Draft input strings → set_logs columns for this exercise's metrics */
export function setColumns(metrics: Metric[], v: DraftSet['v']) {
  const out: Record<string, unknown> = { extra: {} };
  for (const m of metrics) {
    const raw = v[m]?.trim() ?? '';
    const col = METRIC_COLUMN[m];
    if (m === 'custom') { if (raw) out.extra = { custom: raw }; continue; }
    if (!col) continue;
    if (m === 'side') out[col] = raw === 'L' || raw === 'R' ? raw : null;
    else if (m === 'duration') out[col] = raw ? parseDuration(raw) : null;
    else {
      const n = parseNum(raw);
      out[col] = n == null ? null : ['reps', 'rir', 'calories', 'rounds', 'heart_rate'].includes(m) ? Math.round(n) : n;
    }
  }
  return out;
}

/** A set is loggable when at least one metric other than effort/side has a value */
export const hasValue = (metrics: Metric[], v: DraftSet['v']) =>
  metrics.some(m => !['rir', 'rpe', 'side'].includes(m) && (v[m]?.trim() ?? '') !== '');
