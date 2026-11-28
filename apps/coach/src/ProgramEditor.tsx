import { useCallback, useEffect, useState } from 'react';
import { fmtTarget, METRIC_LABEL, parseTarget, type Metric, type SetPrescription } from '@entrenapp/core';
import { errText, Icon, Sheet, Skeleton } from '@entrenapp/ui/kit';
import { CATEGORIES, norm } from '@entrenapp/ui/exercise';
import { db, go } from './db';
import { useLibrary } from './Exercises';
import { SPORTS } from './Programs';
import type { Org } from './App';

type Item = { id: string; position: number; exercise_id: string; sets: SetPrescription[]; exercises: { name: string; metrics: Metric[] } | null };
type Block = { id: string; position: number; type: string; rounds: number | null; rest_s: number | null; notes: string | null; block_items: Item[] };
type Workout = { id: string; week: number; day: number; position: number; name: string; blocks: Block[] };
type Program = { id: string; name: string; sport: string | null; weeks: number };

const BLOCK_TYPES: Record<string, string> = { straight: 'Series', superset: 'Superserie', interval: 'Intervalos', note: 'Nota' };
const byPos = <T extends { position: number }>(a: T, b: T) => a.position - b.position;
const intOrNull = (v: string) => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 ? n : null; };

export function ProgramEditor({ programId, org }: { programId: string; org: Org }) {
  const [program, setProgram] = useState<Program | null>(null);
  const [workouts, setWorkouts] = useState<Workout[] | null>(null);
  const [week, setWeek] = useState(1), [copyTo, setCopyTo] = useState(2), [err, setErr] = useState('');

  const load = useCallback(async () => {
    const [p, w] = await Promise.all([
      db.from('programs').select('id,name,sport,weeks').eq('id', programId).single(),
      db.from('workouts')
        .select('id,week,day,position,name,blocks(id,position,type,rounds,rest_s,notes,block_items(id,position,exercise_id,sets,exercises(name,metrics)))')
        .eq('program_id', programId).order('day').order('position'),
    ]);
    if (p.error || w.error) { setErr(errText(p.error ?? w.error)); return; }
    setErr(''); setProgram(p.data); setWorkouts(w.data as unknown as Workout[]);
  }, [programId]);
  useEffect(() => { load(); }, [load]);

  /** Runs a write, shows its error, reloads the tree */
  const run = async (q: PromiseLike<{ error: unknown }>) => {
    const { error } = await q;
    if (error) setErr(errText(error)); else load();
  };

  if (!program || !workouts) return err ? <p className="info err">{err}</p> : <Skeleton rows={4} h={120} />;
  const thisWeek = workouts.filter(w => w.week === week);
  const nextDay = Math.min(7, Math.max(0, ...thisWeek.map(w => w.day)) + 1);

  return (
    <div className="editor">
      <div className="head">
        <div className="stack" style={{ gap: 2, flex: 1 }}>
          <a href="#/programas" className="muted" style={{ textDecoration: 'none', fontSize: 14 }}><Icon n="caret-left" /> Programas</a>
          <input className="title-in" defaultValue={program.name} aria-label="Nombre del programa" maxLength={120}
            onBlur={e => e.target.value.trim() && e.target.value !== program.name && run(db.from('programs').update({ name: e.target.value.trim() }).eq('id', program.id))} />
        </div>
        <span className="chip">{program.sport ? SPORTS[program.sport] : 'Programa'}</span>
        <button className="btn outline" onClick={() => run(db.from('programs').update({ status: 'archived' }).eq('id', program.id)).then(() => go('programas'))}>
          <Icon n="archive" />Archivar</button>
      </div>
      {err && <p className="info err" role="alert">{err}</p>}

      <div className="spread" style={{ flexWrap: 'wrap' }}>
        <div className="chips" role="tablist" aria-label="Semana">
          {Array.from({ length: program.weeks }, (_, i) => i + 1).map(n => (
            <button key={n} role="tab" aria-selected={n === week} title={workouts.some(w => w.week === n) ? undefined : 'Semana vacía'}
              className={'chip' + (n === week ? ' on' : '') + (workouts.some(w => w.week === n) ? '' : ' dashed')} onClick={() => setWeek(n)}>
              S{n}
            </button>
          ))}
          <button className="chip dashed" aria-label="Agregar semana" title="Agregar semana" onClick={() => run(db.from('programs').update({ weeks: program.weeks + 1 }).eq('id', program.id))}><Icon n="plus" /></button>
        </div>
        <div className="row">
          <span className="muted" style={{ fontSize: 13 }}>Copiar semana {week} a</span>
          <select className="field" style={{ width: 90 }} value={copyTo} onChange={e => setCopyTo(Number(e.target.value))} aria-label="Semana destino">
            {Array.from({ length: program.weeks }, (_, i) => i + 1).filter(n => n !== week).map(n => <option key={n} value={n}>S{n}</option>)}
          </select>
          <button className="btn outline" disabled={!thisWeek.length || copyTo === week}
            onClick={() => run(db.rpc('copy_week', { p_program: program.id, p_from: week, p_to: copyTo }))}><Icon n="copy" />Copiar</button>
        </div>
      </div>

      <p className="muted" style={{ fontSize: 13 }}>En cada serie podés escribir valores fijos (100, 8-10, 1:30), un % de un test (75%, 72,5% tm, 95% 5k, 110% mas) o +2,5 sobre la vez anterior.</p>
      {!thisWeek.length && <div className="card empty"><Icon n="calendar-blank" /><p>La semana {week} no tiene entrenamientos.</p></div>}
      {thisWeek.map(w => <WorkoutCard key={w.id} w={w} programId={program.id} org={org} run={run} />)}
      <button className="btn outline" style={{ justifySelf: 'start' }} disabled={thisWeek.some(w => w.day === 7)}
        onClick={() => run(db.from('workouts').insert({ program_id: program.id, week, day: nextDay, position: thisWeek.length, name: `Día ${nextDay}` }))}>
        <Icon n="plus" />Agregar entrenamiento</button>
    </div>
  );
}

type Run = (q: PromiseLike<{ error: unknown }>) => Promise<void>;

function WorkoutCard({ w, programId, org, run }: { w: Workout; programId: string; org: Org; run: Run }) {
  const [del, setDel] = useState(false);
  const blocks = [...w.blocks].sort(byPos);
  return (
    <section className="card stack">
      <div className="spread">
        <div className="row" style={{ flex: 1, flexWrap: 'nowrap' }}>
          <select className="field" style={{ width: 96 }} value={w.day} aria-label="Día"
            onChange={e => run(db.from('workouts').update({ day: Number(e.target.value) }).eq('id', w.id))}>
            {[1, 2, 3, 4, 5, 6, 7].map(d => <option key={d} value={d}>Día {d}</option>)}
          </select>
          <input className="field" style={{ fontWeight: 600 }} defaultValue={w.name} aria-label="Nombre del entrenamiento" maxLength={120}
            onBlur={e => e.target.value.trim() && e.target.value !== w.name && run(db.from('workouts').update({ name: e.target.value.trim() }).eq('id', w.id))} />
        </div>
        {del
          ? <span className="actions"><button className="btn sm ghost" onClick={() => setDel(false)}>Cancelar</button>
              <button className="btn danger sm" onClick={() => run(db.from('workouts').delete().eq('id', w.id))}>Eliminar entrenamiento</button></span>
          : <button className="btn sm ghost icon" aria-label="Eliminar entrenamiento" title="Eliminar entrenamiento" onClick={() => setDel(true)}><Icon n="trash" /></button>}
      </div>
      {blocks.map(b => <BlockView key={b.id} b={b} org={org} programId={programId} run={run} />)}
      <div className="row">
        <span className="muted" style={{ fontSize: 13 }}>Agregar bloque</span>
        {Object.entries(BLOCK_TYPES).map(([t, l]) => (
          <button key={t} className="btn sm outline" onClick={() => run(db.from('blocks').insert({
            program_id: programId, workout_id: w.id, type: t, position: blocks.length,
            rest_s: t === 'note' ? null : t === 'interval' ? 60 : 90, rounds: t === 'interval' ? 6 : t === 'superset' ? 3 : null,
          }))}>{l}</button>
        ))}
      </div>
    </section>
  );
}

function BlockView({ b, org, programId, run }: { b: Block; org: Org; programId: string; run: Run }) {
  const [picking, setPicking] = useState(false);
  const items = [...b.block_items].sort(byPos);
  const upd = (patch: { rest_s?: number | null; rounds?: number | null; notes?: string | null }) => run(db.from('blocks').update(patch).eq('id', b.id));
  return (
    <div className="blk">
      <div className="spread">
        <div className="row">
          <span className="chip">{BLOCK_TYPES[b.type] ?? b.type}</span>
          {b.type !== 'note' && <label className="row muted" style={{ fontSize: 13 }}>Descanso
            <input className="field num" style={{ width: 70, height: 30 }} defaultValue={b.rest_s ?? ''} placeholder="90" inputMode="numeric"
              aria-label="Descanso en segundos" onBlur={e => upd({ rest_s: intOrNull(e.target.value) })} />s</label>}
          {(b.type === 'superset' || b.type === 'interval') && <label className="row muted" style={{ fontSize: 13 }}>{b.type === 'interval' ? 'Repeticiones' : 'Rondas'}
            <input className="field num" style={{ width: 60, height: 30 }} defaultValue={b.rounds ?? ''} inputMode="numeric"
              aria-label="Rondas" onBlur={e => upd({ rounds: intOrNull(e.target.value) || null })} /></label>}
        </div>
        <button className="btn sm ghost icon" aria-label="Eliminar bloque" title="Eliminar bloque" onClick={() => run(db.from('blocks').delete().eq('id', b.id))}><Icon n="trash" /></button>
      </div>
      {b.type === 'note'
        ? <textarea className="field" defaultValue={b.notes ?? ''} placeholder="Indicaciones para el atleta" aria-label="Nota"
            onBlur={e => e.target.value !== (b.notes ?? '') && upd({ notes: e.target.value.trim() || null })} />
        : <>
            {items.map(it => <ItemView key={it.id} it={it} run={run} />)}
            <button className="btn sm outline" style={{ justifySelf: 'start' }} onClick={() => setPicking(true)}><Icon n="plus" />Ejercicio</button>
          </>}
      {picking && <LibraryPicker org={org} onClose={() => setPicking(false)} onPick={exId => {
        setPicking(false);
        run(db.from('block_items').insert({ program_id: programId, block_id: b.id, exercise_id: exId, position: items.length, sets: [{}, {}, {}] }));
      }} />}
    </div>
  );
}

function ItemView({ it, run }: { it: Item; run: Run }) {
  const metrics = it.exercises?.metrics ?? [];
  const [sets, setSets] = useState(it.sets.length ? it.sets : [{}]);
  const save = (next: SetPrescription[]) => { setSets(next); db.from('block_items').update({ sets: next as never }).eq('id', it.id).then(); };
  const cols = `28px repeat(${metrics.length}, minmax(64px, 1fr))`;
  return (
    <div className="pitem">
      <div className="spread">
        <b>{it.exercises?.name ?? 'Ejercicio'}</b>
        <button className="btn sm ghost icon" aria-label="Quitar ejercicio" title="Quitar ejercicio" onClick={() => run(db.from('block_items').delete().eq('id', it.id))}><Icon n="x" /></button>
      </div>
      <div className="ptbl" style={{ gridTemplateColumns: cols }}>
        <span className="muted">#</span>
        {metrics.map(m => <span key={m} className="muted">{METRIC_LABEL[m].label}</span>)}
        {sets.map((s, i) => [
          <span key={'n' + i} className="num muted">{i + 1}</span>,
          ...metrics.map(m => (
            <input key={m + i + JSON.stringify(s[m])} className="field num" defaultValue={fmtTarget(m, s[m])} aria-label={`${METRIC_LABEL[m].label} serie ${i + 1}`}
              onBlur={e => {
                const t = parseTarget(m, e.target.value);
                if (fmtTarget(m, t) === fmtTarget(m, s[m])) return;
                const next = sets.map((x, j) => { if (j !== i) return x; const y = { ...x }; if (t === undefined) delete y[m]; else y[m] = t; return y; });
                save(next);
              }} />
          )),
        ])}
      </div>
      <div className="row">
        <button className="btn sm outline" onClick={() => save([...sets, { ...sets[sets.length - 1] }])}><Icon n="plus" />Serie</button>
        {sets.length > 1 && <button className="btn sm outline icon" aria-label="Quitar última serie" title="Quitar última serie" onClick={() => save(sets.slice(0, -1))}><Icon n="minus" /></button>}
      </div>
    </div>
  );
}

function LibraryPicker({ org, onPick, onClose }: { org: Org; onPick: (id: string) => void; onClose: () => void }) {
  const { list } = useLibrary(org.id);
  const [q, setQ] = useState('');
  const shown = (list ?? []).filter(e => !e.archived && norm(e.name).includes(norm(q)));
  return (
    <Sheet title="Agregar ejercicio" onClose={onClose}>
      <input className="field" type="search" placeholder="Buscar" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar ejercicio" autoFocus />
      {!list && <Skeleton rows={5} h={36} />}
      <div className="grp">
        {shown.map(e => (
          <button key={e.id} className="item" onClick={() => onPick(e.id)}>
            <span>{e.name}</span><span className="muted">{e.org_id ? org.name : CATEGORIES[e.category]}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
