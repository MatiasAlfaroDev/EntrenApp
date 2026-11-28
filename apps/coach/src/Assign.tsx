import { useCallback, useEffect, useState } from 'react';
import { localISODate, programDay } from '@entrenapp/core';
import { errText, Icon } from '@entrenapp/ui/kit';
import { db, dShort } from './db';

type Assigned = { id: string; name: string; start_date: string | null; weeks: number; workouts: { id: string; week: number; day: number; name: string }[] };

/** Assign a template to one athlete and see this week's plan against what they logged */
export function AssignPanel({ orgId, athleteId }: { orgId: string; athleteId: string }) {
  const [templates, setTemplates] = useState<{ id: string; name: string }[]>([]);
  const [current, setCurrent] = useState<Assigned | null | undefined>(undefined);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [src, setSrc] = useState(''), [start, setStart] = useState(localISODate()), [open, setOpen] = useState(false), [err, setErr] = useState('');

  const load = useCallback(async () => {
    const [t, a] = await Promise.all([
      db.from('programs').select('id,name').eq('org_id', orgId).is('athlete_id', null).neq('status', 'archived').order('name'),
      db.from('programs').select('id,name,start_date,weeks,workouts(id,week,day,name)').eq('athlete_id', athleteId).eq('org_id', orgId)
        .eq('status', 'active').order('start_date', { ascending: false }).limit(1).maybeSingle(),
    ]);
    setTemplates(t.data ?? []);
    setCurrent((a.data as Assigned | null) ?? null);
    const ids = (a.data?.workouts ?? []).map(w => w.id);
    if (ids.length) {
      const { data } = await db.from('sessions').select('workout_id').eq('athlete_id', athleteId).eq('status', 'done').in('workout_id', ids);
      setDone(new Set((data ?? []).map(s => s.workout_id!)));
    }
  }, [orgId, athleteId]);
  useEffect(() => { load(); }, [load]);

  async function assign(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    // One active program per athlete: the previous one is archived, its history stays
    if (current) await db.from('programs').update({ status: 'archived' }).eq('id', current.id);
    const { error } = await db.rpc('assign_program', { p_source: src, p_athlete: athleteId, p_start: start });
    if (error) { setErr(errText(error)); return; }
    setOpen(false); load();
  }

  const at = current?.start_date ? programDay(current.start_date, localISODate()) : null;
  const week = at && current ? current.workouts.filter(w => w.week === at.week).sort((a, b) => a.day - b.day) : [];

  return (
    <section className="card stack">
      <div className="spread"><h3>Programa</h3>
        {!open && <button className="btn sm outline" onClick={() => setOpen(true)} disabled={!templates.length}><Icon n="calendar-plus" />Asignar</button>}</div>
      {current === null && !open && <p className="muted" style={{ fontSize: 14 }}>{templates.length ? 'Sin programa asignado.' : 'Creá un programa en Programas para poder asignarlo.'}</p>}
      {current && (
        <div className="stack" style={{ gap: 6 }}>
          <span><b>{current.name}</b> <span className="muted">desde {current.start_date && dShort(current.start_date)}</span></span>
          {at && at.week > current.weeks && <span className="muted" style={{ fontSize: 14 }}>Terminó (semana {at.week} de {current.weeks}).</span>}
          {!at && <span className="muted" style={{ fontSize: 14 }}>Empieza el {current.start_date && dShort(current.start_date)}.</span>}
          {at && at.week <= current.weeks && <>
            <span className="muted" style={{ fontSize: 13 }}>Semana {at.week}</span>
            <div className="grp">
              {week.map(w => (
                <div key={w.id} className="item">
                  <span>Día {w.day}{w.name !== `Día ${w.day}` ? `, ${w.name}` : ''}</span>
                  {done.has(w.id) ? <span className="chip on"><Icon n="check" />Hecho</span>
                    : w.day < at.day ? <span className="chip">Pendiente</span> : w.day === at.day ? <span className="chip">Hoy</span> : null}
                </div>
              ))}
              {!week.length && <p className="item muted">Sin entrenamientos esta semana.</p>}
            </div>
          </>}
        </div>
      )}
      {open && (
        <form className="stack" onSubmit={assign}>
          <select className="field" value={src} onChange={e => setSrc(e.target.value)} required aria-label="Programa">
            <option value="">Elegí un programa</option>
            {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <label className="lbl">Empieza<input className="field" type="date" value={start} onChange={e => setStart(e.target.value)} required /></label>
          {current && <p className="muted" style={{ fontSize: 13 }}>Reemplaza a {current.name}. Lo ya registrado no se pierde.</p>}
          {err && <p className="err">{err}</p>}
          <div className="actions"><button type="button" className="btn sm ghost" onClick={() => setOpen(false)}>Cancelar</button><button className="btn pri sm" disabled={!src}>Asignar</button></div>
        </form>
      )}
    </section>
  );
}
