import { useState } from 'react';
import { powerliftingTemplate, runningTemplate, type Template } from '@entrenapp/core';
import { errText, Icon, Sheet } from '@entrenapp/ui/kit';
import { norm } from '@entrenapp/ui/exercise';
import { db, go } from './db';
import type { Org } from './App';

const STARTERS = [powerliftingTemplate, runningTemplate];

/** Writes a template into the org: missing exercises go to the org library, then the program tree */
async function install(org: Org, t: Template): Promise<string> {
  const { data: lib, error: e1 } = await db.from('exercises').select('id,name').is('owner_id', null).or(`org_id.is.null,org_id.eq.${org.id}`);
  if (e1) throw e1;
  const ids = new Map((lib ?? []).map(e => [norm(e.name), e.id]));
  const items = t.workouts.flatMap(w => w.blocks.flatMap(b => b.items ?? []));
  const missing = [...new Map(items.filter(i => !ids.has(norm(i.exercise))).map(i => [norm(i.exercise), i])).values()];
  if (missing.length) {
    const rows = missing.map(i => ({ id: crypto.randomUUID(), org_id: org.id, name: i.exercise, metrics: i.metrics,
      category: t.sport === 'running' ? 'cardio' : 'gym' }));
    const { error } = await db.from('exercises').insert(rows);
    if (error) throw error;
    rows.forEach(r => ids.set(norm(r.name), r.id));
  }

  const program_id = crypto.randomUUID();
  const { error: e2 } = await db.from('programs').insert({ id: program_id, org_id: org.id, name: t.name, sport: t.sport, weeks: t.weeks, description: t.description });
  if (e2) throw e2;
  const W: object[] = [], B: object[] = [], I: object[] = [];
  t.workouts.forEach((w, wi) => {
    const workout_id = crypto.randomUUID();
    W.push({ id: workout_id, program_id, week: w.week, day: w.day, position: wi, name: w.name });
    w.blocks.forEach((b, bi) => {
      const block_id = crypto.randomUUID();
      B.push({ id: block_id, program_id, workout_id, position: bi, type: b.type, rest_s: b.rest_s ?? null, rounds: b.rounds ?? null, notes: b.notes ?? null });
      (b.items ?? []).forEach((it, ii) => I.push({ program_id, block_id, position: ii, exercise_id: ids.get(norm(it.exercise))!, sets: it.sets }));
    });
  });
  for (const [table, rows] of [['workouts', W], ['blocks', B], ['block_items', I]] as const) {
    const { error } = await db.from(table).insert(rows as never);
    if (error) { await db.from('programs').delete().eq('id', program_id); throw error; }   // no half-written templates
  }
  return program_id;
}

export function TemplatesSheet({ org, onClose }: { org: Org; onClose: () => void }) {
  const [busy, setBusy] = useState(''), [err, setErr] = useState('');
  return (
    <Sheet title="Plantillas de ejemplo" onClose={onClose}>
      <p className="muted" style={{ fontSize: 14 }}>Se copian a tus programas para que las edites. Los ejercicios que falten se agregan a tu biblioteca.</p>
      {STARTERS.map(f => {
        const t = f();
        return (
          <div key={t.name} className="card stack" style={{ gap: 6 }}>
            <div className="spread"><b>{t.name}</b><span className="chip">{t.weeks} semanas</span></div>
            <p className="muted" style={{ fontSize: 14 }}>{t.description}</p>
            <button className="btn pri sm" style={{ justifySelf: 'start' }} disabled={!!busy} onClick={async () => {
              setBusy(t.name); setErr('');
              try { go('programas/' + await install(org, t)); onClose(); } catch (e) { setErr(errText(e)); }
              setBusy('');
            }}>{busy === t.name ? 'Copiando…' : 'Agregar'}</button>
          </div>
        );
      })}
      {err && <p className="err" role="alert">{err}</p>}
    </Sheet>
  );
}
