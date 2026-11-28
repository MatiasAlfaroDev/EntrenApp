// Brings the athlete's data from the original Entreno app (public.entreno) into the new tables.
// Runs as the athlete under RLS; ids are deterministic, so running it again changes nothing.

import { useState } from 'react';
import { fromEntreno, stableId, type Imported } from '@entrenapp/core';
import { errText, Icon } from '@entrenapp/ui/kit';
import { norm } from '@entrenapp/ui/exercise';
import { addLocalExercise, refreshExercises, useExercises } from './data';
import { db } from './db';
import { write } from './sync';

export function ImportOld({ uid }: { uid: string }) {
  const exercises = useExercises();
  const [found, setFound] = useState<Imported | null | undefined>(undefined);
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle'), [err, setErr] = useState('');

  async function look() {
    setErr('');
    const { data, error } = await db.from('entreno').select('data').eq('user_id', uid).maybeSingle();
    if (error) { setErr(errText(error)); return; }
    setFound(data ? fromEntreno(data.data, uid) : null);
  }

  async function run(r: Imported) {
    setState('busy'); setErr('');
    try {
      // Exercises the athlete can't see yet become their private exercises
      const ids = new Map(exercises.map(e => [norm(e.name), e.id]));
      for (const [name, metrics] of r.exercises) {
        if (ids.has(norm(name))) continue;
        const row = { id: stableId(`entreno:${uid}:ex:${norm(name)}`), owner_id: uid, name, category: 'gym', metrics };
        addLocalExercise({ ...row, org_id: null, video_url: null });
        await write('upsert', 'exercises', row);
        ids.set(norm(name), row.id);
      }
      for (const s of r.sessions) await write('upsert', 'sessions', { ...s, athlete_id: uid });
      for (const { exercise, ...s } of r.sets) await write('upsert', 'set_logs', { ...s, athlete_id: uid, exercise_id: ids.get(norm(exercise))!, kind: 'work' });

      const tests = r.tests.map(({ exercise, ...t }) => ({ ...t, athlete_id: uid, exercise_id: ids.get(norm(exercise)) ?? null, unit: 'kg' }));
      const bw = r.bodyweight.map(b => ({ ...b, athlete_id: uid, kind: 'weight' }));
      const [a, b] = await Promise.all([
        tests.length ? db.from('athlete_tests').upsert(tests) : { error: null },
        bw.length ? db.from('body_metrics').upsert(bw, { onConflict: 'athlete_id,kind,measured_on' }) : { error: null },
      ]);
      if (a.error || b.error) throw a.error ?? b.error;
      refreshExercises();
      setState('done');
    } catch (e) { setErr(errText(e)); setState('idle'); }
  }

  return (
    <section className="stack">
      <h3>App anterior</h3>
      {found === undefined && <>
        <p className="muted" style={{ fontSize: 14 }}>Si usabas la versión anterior de Entreno con esta cuenta, podés traer tus sesiones, máximos y peso corporal.</p>
        <button className="btn outline" style={{ justifySelf: 'start' }} onClick={look}><Icon n="magnifying-glass" />Buscar mis datos</button>
      </>}
      {found === null && <p className="muted" style={{ fontSize: 14 }}>No hay datos de la app anterior en esta cuenta.</p>}
      {found && state !== 'done' && (
        <div className="card stack">
          <p>Encontramos <b>{found.sessions.length}</b> sesiones con <b>{found.sets.length}</b> series, <b>{found.tests.length}</b> máximos de trabajo y <b>{found.bodyweight.length}</b> registros de peso.</p>
          <p className="muted" style={{ fontSize: 13 }}>Se pueden importar más de una vez sin duplicar nada.</p>
          <button className="btn pri" style={{ justifySelf: 'start' }} disabled={state === 'busy' || !found.sessions.length && !found.tests.length}
            onClick={() => run(found)}>{state === 'busy' ? 'Importando…' : 'Importar'}</button>
        </div>
      )}
      {state === 'done' && <p className="info"><Icon n="check" /> Listo. Tus sesiones están en Historial; se terminan de subir apenas haya conexión.</p>}
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}
