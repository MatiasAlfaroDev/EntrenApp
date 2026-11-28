// Test results (1RM, 5 km, MAS, max HR) that relative prescriptions resolve against. Used by
// the athlete (their own) and the coach (any linked athlete); RLS allows both.

import { useCallback, useEffect, useState } from 'react';
import { fmtDuration, fmtNum, localISODate, parseDuration, parseNum, type DB } from '@entrenapp/core';
import { errText, Icon } from './kit';

const KINDS = {
  '1rm': { label: '1RM', unit: 'kg', perExercise: true },
  tm: { label: 'Máximo de trabajo', unit: 'kg', perExercise: true },
  '5k': { label: '5 km', unit: 's', perExercise: false },
  mas: { label: 'VAM', unit: 'm/s', perExercise: false },
  max_hr: { label: 'FC máxima', unit: 'bpm', perExercise: false },
} as const;
type Kind = keyof typeof KINDS;
type Row = { id: string; kind: string; exercise_id: string | null; value: number; tested_on: string; exercises: { name: string } | null };

const show = (r: Row) => r.kind === '5k' ? fmtDuration(r.value) : `${fmtNum(r.value)} ${KINDS[r.kind as Kind]?.unit ?? ''}`;

export function TestsPanel({ db, athleteId, exercises, onChange }: {
  db: DB; athleteId: string; exercises: { id: string; name: string }[]; onChange?: () => void;
}) {
  const [rows, setRows] = useState<Row[] | null>(null), [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<Kind>('1rm'), [ex, setEx] = useState(''), [val, setVal] = useState(''), [err, setErr] = useState('');

  const load = useCallback(() => {
    db.from('athlete_tests').select('id,kind,exercise_id,value,tested_on,exercises(name)').eq('athlete_id', athleteId)
      .order('tested_on', { ascending: false }).then(({ data }) => data && setRows(data as Row[]));
  }, [db, athleteId]);
  useEffect(load, [load]);

  // Latest result per kind and exercise
  const latest = new Map<string, Row>();
  for (const r of rows ?? []) { const k = r.kind + (r.exercise_id ?? ''); if (!latest.has(k)) latest.set(k, r); }

  const value = kind === '5k' ? parseDuration(val) : parseNum(val);
  const ok = value != null && value > 0 && (!KINDS[kind].perExercise || ex);

  return (
    <section className="stack">
      <div className="spread"><h3>Marcas</h3>
        {!adding && <button className="btn sm outline" onClick={() => setAdding(true)}><Icon n="plus" />Registrar</button>}</div>
      {rows && !latest.size && !adding && <p className="muted" style={{ fontSize: 14 }}>Sin marcas. Los porcentajes del programa se calculan con estas marcas.</p>}
      {latest.size > 0 && <div className="grp">
        {[...latest.values()].map(r => (
          <div key={r.id} className="item">
            <span>{KINDS[r.kind as Kind]?.label ?? r.kind}{r.exercises ? ` ${r.exercises.name}` : ''}</span>
            <span className="num">{show(r)}</span>
          </div>
        ))}
      </div>}
      {adding && (
        <form className="stack" onSubmit={async e => {
          e.preventDefault(); if (!ok) return;
          const { error } = await db.from('athlete_tests').insert({
            athlete_id: athleteId, kind, value: value!, unit: KINDS[kind].unit, tested_on: localISODate(),
            exercise_id: KINDS[kind].perExercise ? ex : null,
          });
          if (error) { setErr(errText(error)); return; }
          setAdding(false); setVal(''); setErr(''); load(); onChange?.();
        }}>
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <select className="field" value={kind} onChange={e => setKind(e.target.value as Kind)} aria-label="Tipo de marca">
              {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
            <input className="field num" style={{ width: 120 }} value={val} onChange={e => setVal(e.target.value)} inputMode={kind === '5k' ? 'text' : 'decimal'}
              placeholder={kind === '5k' ? '20:30' : KINDS[kind].unit} aria-label="Valor" />
          </div>
          {KINDS[kind].perExercise && (
            <select className="field" value={ex} onChange={e => setEx(e.target.value)} aria-label="Ejercicio" required>
              <option value="">Elegí el ejercicio</option>
              {exercises.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          )}
          {err && <p className="err">{err}</p>}
          <div className="actions"><button type="button" className="btn sm ghost" onClick={() => setAdding(false)}>Cancelar</button><button className="btn pri sm" disabled={!ok}>Guardar</button></div>
        </form>
      )}
    </section>
  );
}
