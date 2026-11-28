// Converts the original single-file app's saved state (public.entreno.data) into platform rows.
// Pure and deterministic: ids are derived from the user and the old keys, so importing twice
// upserts the same rows instead of duplicating them.

import { parseNum, type Metric } from './metrics';
import { powerliftingTemplate } from './templates';

const MAIN: Record<string, string> = { S: 'Sentadilla trasera', B: 'Press de banca', D: 'Peso muerto', O: 'Press militar' };
const DAYNAME: Record<number, string> = { 1: 'Sentadilla', 2: 'Banca', 3: 'Peso muerto', 4: 'Press', 5: 'Trabajo general' };
const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

/** UUID-shaped id from a string (FNV-1a, four seeds). Not random: same input, same id. */
export function stableId(key: string): string {
  let hex = '';
  for (const seed of [0x811c9dc5, 0x01000193, 0x9e3779b9, 0x85ebca6b]) {
    let h = seed;
    for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
    hex += h.toString(16).padStart(8, '0');
  }
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${'89ab'[parseInt(hex[16]!, 16) % 4]}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

type OldSet = { kg?: unknown; reps?: unknown; rir?: unknown; ok?: boolean } | null;
type OldDay = { started?: number; done?: number | false; ex?: Record<string, { sets?: OldSet[]; note?: string }>; ovr?: Record<string, { name?: string }> };
type Old = { tm?: Record<string, number>; start?: string; bw?: { d: string; kg: number }[]; log?: Record<string, OldDay>; ovr?: Record<string, { name?: string }> };

export type Imported = {
  sessions: { id: string; name: string; status: 'done'; started_at: string; finished_at: string | null; duration_s: number | null; notes: string | null }[];
  sets: { id: string; session_id: string; exercise: string; set_no: number; load_kg: number | null; reps: number | null; rir: number | null; duration_s: number | null; completed_at: string }[];
  tests: { id: string; exercise: string; kind: 'tm'; value: number; tested_on: string }[];
  bodyweight: { id: string; value: number; measured_on: string }[];
  /** Every exercise name used, with the metrics to create it with if the athlete doesn't have it */
  exercises: Map<string, Metric[]>;
};

export function fromEntreno(data: unknown, uid: string): Imported {
  const S = (data ?? {}) as Old;
  // Old exercise ids were slugs of names: main lifts, the template's names, and renamed overrides
  const known = new Map<string, { name: string; metrics: Metric[] }>();
  for (const w of powerliftingTemplate().workouts) for (const b of w.blocks) for (const i of b.items ?? []) known.set(slug(i.exercise), { name: i.exercise, metrics: i.metrics });
  const overrideNames = [S.ovr, ...Object.values(S.log ?? {}).map(d => d.ovr)].flatMap(o => Object.values(o ?? {}).map(x => x.name)).filter((n): n is string => !!n);
  for (const n of overrideNames) if (!known.has(slug(n))) known.set(slug(n), { name: n, metrics: ['load', 'reps', 'rir'] });
  const nameOf = (id: string) => {
    const m = id.match(/^(?:main|top|bo|light)-([SBDO])$/);
    if (m) return { name: MAIN[m[1]!]!, metrics: ['load', 'reps', 'rir'] as Metric[] };
    return known.get(id) ?? { name: id.charAt(0).toUpperCase() + id.slice(1).replace(/-/g, ' '), metrics: ['load', 'reps', 'rir'] as Metric[] };
  };

  const out: Imported = { sessions: [], sets: [], tests: [], bodyweight: [], exercises: new Map() };
  const start = Date.parse((S.start ?? '2026-01-01') + 'T12:00:00Z');
  const keys = Object.keys(S.log ?? {}).filter(k => /^\d+-\d+$/.test(k)).sort((a, b) => {
    const [aw, ad] = a.split('-').map(Number), [bw, bd] = b.split('-').map(Number);
    return aw! - bw! || ad! - bd!;
  });

  for (const key of keys) {
    const E = S.log![key]!, [w, d] = key.split('-').map(Number) as [number, number];
    const done = Object.entries(E.ex ?? {}).filter(([id]) => id !== 'extra')
      .map(([id, L]) => [id, (L.sets ?? []).filter((s): s is NonNullable<OldSet> => !!s && !!s.ok), L.note] as const)
      .filter(([, sets]) => sets.length);
    if (!done.length) continue;

    const t0 = typeof E.started === 'number' ? E.started : start + ((w - 1) * 7 + (d - 1)) * 864e5;
    const t1 = typeof E.done === 'number' ? E.done : null;
    const session_id = stableId(`entreno:${uid}:${key}`);
    const notes = done.filter(([, , n]) => n).map(([id, , n]) => `${nameOf(id).name}: ${n}`).join('\n') || null;
    out.sessions.push({
      id: session_id, name: `Semana ${w}, ${DAYNAME[d] ?? `día ${d}`}`, status: 'done',
      started_at: new Date(t0).toISOString(), finished_at: t1 ? new Date(t1).toISOString() : null,
      duration_s: t1 ? Math.round((t1 - t0) / 1000) : null, notes,
    });
    for (const [id, sets] of done) {
      const ex = nameOf(id), timed = ex.metrics.length === 1 && ex.metrics[0] === 'duration';
      out.exercises.set(ex.name, ex.metrics);
      sets.forEach((s, i) => {
        const reps = parseNum(s.reps);
        out.sets.push({
          id: stableId(`entreno:${uid}:${key}:${id}:${i}`), session_id, exercise: ex.name, set_no: i + 1,
          load_kg: timed ? null : parseNum(s.kg), reps: timed ? null : reps == null ? null : Math.round(reps),
          rir: parseNum(s.rir), duration_s: timed ? reps : null, completed_at: new Date(t0 + i * 1000).toISOString(),
        });
      });
    }
  }

  for (const [l, v] of Object.entries(S.tm ?? {})) {
    if (!MAIN[l] || !(v > 0)) continue;
    out.tests.push({ id: stableId(`entreno:${uid}:tm:${l}`), exercise: MAIN[l]!, kind: 'tm', value: v, tested_on: S.start ?? new Date().toISOString().slice(0, 10) });
    out.exercises.set(MAIN[l]!, ['load', 'reps', 'rir']);
  }
  for (const b of S.bw ?? []) if (b && b.kg > 0 && /^\d{4}-\d{2}-\d{2}$/.test(b.d)) out.bodyweight.push({ id: stableId(`entreno:${uid}:bw:${b.d}`), value: b.kg, measured_on: b.d });
  return out;
}
