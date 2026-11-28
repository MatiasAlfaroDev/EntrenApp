import { useEffect, useState } from 'react';
import { fmtSet, type SetValues } from '@entrenapp/core';
import { Icon } from '@entrenapp/ui/kit';
import { db } from './db';
import { exerciseById, useExercises } from './data';
import { useSyncState } from './sync';

type Row = {
  id: string; name: string; started_at: string | null; duration_s: number | null;
  set_logs: (SetValues & { id: string; exercise_id: string; set_no: number; completed_at: string | null })[];
};
const KEY = 'entreno:history';
const cached = (): Row[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };
const dLong = (t: string) => new Date(t).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });

export function History({ uid }: { uid: string }) {
  useExercises();
  const [rows, setRows] = useState<Row[]>(cached);
  const sync = useSyncState();

  useEffect(() => {
    db.from('sessions')
      .select('id,name,started_at,duration_s,set_logs(id,exercise_id,set_no,load_kg,reps,rir,rpe,duration_s,distance_m,speed_ms,heart_rate_avg,height_cm,calories,rounds,side,extra,completed_at)')
      .eq('athlete_id', uid).eq('status', 'done').order('started_at', { ascending: false }).limit(60)
      .then(({ data }) => {
        if (!data) return;
        setRows(data as Row[]);
        try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* full */ }
      });
  }, [uid, sync.pending]);

  return (
    <>
      <h1>Historial</h1>
      {sync.pending > 0 && <p className="info"><Icon n="cloud-arrow-up" /> {sync.pending} cambios sin subir{sync.online ? ', subiendo…' : '. Se suben al volver la conexión.'}</p>}
      {sync.failed > 0 && <p className="info err">{sync.failed} cambios no se pudieron guardar.</p>}
      {!rows.length && <div className="empty"><Icon n="clock-counter-clockwise" /><p>Todavía no hay sesiones terminadas.</p></div>}
      {rows.map(r => {
        const groups = new Map<string, Row['set_logs']>();
        for (const s of [...r.set_logs].filter(s => s.completed_at).sort((a, b) => a.set_no - b.set_no))
          groups.set(s.exercise_id, [...(groups.get(s.exercise_id) ?? []), s]);
        return (
          <article key={r.id} className="card stack" style={{ gap: 8 }}>
            <div className="spread"><h3>{r.name}</h3><span className="muted num">{r.duration_s ? Math.round(r.duration_s / 60) + ' min' : ''}</span></div>
            <p className="muted" style={{ marginTop: -6, fontSize: 14 }}>{r.started_at && dLong(r.started_at)}</p>
            {[...groups].map(([exId, sets]) => (
              <div key={exId} className="hx">
                <b>{exerciseById(exId)?.name ?? 'Ejercicio'}</b>
                {sets.map(s => <span key={s.id} className="num muted">{fmtSet(s)}</span>)}
              </div>
            ))}
          </article>
        );
      })}
    </>
  );
}
