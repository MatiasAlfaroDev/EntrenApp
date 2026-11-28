import { useEffect, useState } from 'react';
import { fmtDuration, fmtNum, fmtSet, METRIC_LABEL, type Metric, type SetValues } from '@entrenapp/core';
import { Icon, Sheet } from '@entrenapp/ui/kit';
import { db } from './db';
import { cachedPlan, loadToday, summary, type Planned } from './plan';
import { exerciseById, hasValue, loadDraft, newSet, saveDraft, setColumns, type Draft, type DraftItem, type DraftSet } from './data';
import { Picker } from './Picker';
import { write } from './sync';

const sessionRow = (uid: string, d: Draft, extra: Record<string, unknown> = {}) =>
  ({ id: d.id, athlete_id: uid, name: d.name || 'Entrenamiento', started_at: d.started_at, status: 'in_progress',
     program_id: d.program_id ?? null, workout_id: d.workout_id ?? null, ...extra });

export function Today({ uid, onDone }: { uid: string; onDone: () => void }) {
  const [draft, setDraftState] = useState<Draft | null>(() => loadDraft(uid));
  const setDraft = (d: Draft | null) => { setDraftState(d); saveDraft(uid, d); };

  const plan = usePlan(uid);
  const start = (d: Draft) => { setDraft(d); write('upsert', 'sessions', sessionRow(uid, d)); };
  const free = () => start({ id: crypto.randomUUID(), name: 'Entrenamiento libre', started_at: new Date().toISOString(), items: [] });

  if (!draft) {
    const w = plan?.workout;
    return (
      <>
        <h1>Hoy</h1>
        {plan && !w && <div className="card stack"><p className="muted">{plan.program.name}, semana {plan.week}</p><h3>Día de descanso</h3></div>}
        {plan && w && (
          <article className="card stack">
            <div className="stack" style={{ gap: 2 }}>
              <span className="muted" style={{ fontSize: 13 }}>{plan.program.name}, semana {plan.week}, día {plan.day}</span>
              <h2>{w.name}</h2>
            </div>
            {w.blocks.map((b, i) => b.type === 'note'
              ? <p key={i} className="info">{b.notes}</p>
              : <div key={i} className="hx">
                  {b.items.map(it => <span key={it.block_item_id}><b>{it.name}</b> <span className="muted num">{summary(it)}</span></span>)}
                </div>)}
            <button className="btn pri" onClick={() => start({
              id: crypto.randomUUID(), name: w.name, started_at: new Date().toISOString(),
              program_id: plan.program.id, workout_id: w.id,
              notes: w.blocks.filter(b => b.type === 'note' && b.notes).map(b => b.notes!),
              items: w.blocks.flatMap(b => b.items).map(it => ({
                exercise_id: it.exercise_id, block_item_id: it.block_item_id, targets: it.targets, sets: it.targets.map(newSet),
              })),
            })}><Icon n="play" />Empezar</button>
          </article>
        )}
        {!plan && <div className="empty"><Icon n="barbell" /><p>Sin sesión en curso.</p></div>}
        <button className={plan?.workout ? 'btn outline' : 'btn pri'} onClick={free}><Icon n="plus" />Entrenamiento libre</button>
      </>
    );
  }
  return <Logger uid={uid} draft={draft} setDraft={setDraft} onDone={onDone} />;
}

function Logger({ uid, draft, setDraft, onDone }: { uid: string; draft: Draft; setDraft: (d: Draft | null) => void; onDone: () => void }) {
  const [picking, setPicking] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const now = useNow();

  const writeSet = (item: DraftItem, i: number, s: DraftSet) => {
    const ex = exerciseById(item.exercise_id);
    if (!ex) return;
    write('upsert', 'set_logs', {
      id: s.id, session_id: draft.id, athlete_id: uid, exercise_id: item.exercise_id, set_no: i + 1, kind: 'work',
      block_item_id: item.block_item_id ?? null,
      ...setColumns(ex.metrics, s.v), completed_at: s.at ?? null,
    });
  };
  const update = (fn: (items: DraftItem[]) => DraftItem[]) => setDraft({ ...draft, items: fn(draft.items) });
  const patchSet = (xi: number, si: number, s: DraftSet) => {
    update(items => items.map((it, j) => j !== xi ? it : { ...it, sets: it.sets.map((o, k) => k === si ? s : o) }));
    if (s.at !== undefined) writeSet(draft.items[xi]!, si, s);
  };
  const removeSets = (sets: DraftSet[]) => sets.filter(s => s.at !== undefined).forEach(s => write('delete', 'set_logs', { id: s.id }));

  let done = 0, total = 0, vol = 0;
  for (const it of draft.items) for (const s of it.sets) {
    total++;
    if (s.done) { done++; vol += (Number(s.v.load?.replace(',', '.')) || 0) * (Number(s.v.reps) || 0); }
  }
  const elapsed = (now - Date.parse(draft.started_at)) / 1000;

  function finish() {
    const end = new Date();
    write('upsert', 'sessions', sessionRow(uid, draft, {
      status: 'done', finished_at: end.toISOString(), duration_s: Math.round((end.getTime() - Date.parse(draft.started_at)) / 1000),
    }));
    setDraft(null);
    onDone();
  }

  return (
    <>
      <div className="spread">
        <input className="title-in" value={draft.name} aria-label="Nombre de la sesión" onChange={e => setDraft({ ...draft, name: e.target.value })}
          onBlur={() => write('upsert', 'sessions', sessionRow(uid, draft))} />
        <button className="btn pri" onClick={finish} disabled={!done}>Terminar</button>
      </div>
      {draft.notes?.map((n, i) => <p key={i} className="info">{n}</p>)}
      <div className="stats">
        <div><span>Duración</span><b>{Math.floor(elapsed / 60)} min</b></div>
        <div><span>Volumen</span><b>{fmtNum(vol, 0)} kg</b></div>
        <div><span>Series</span><b>{done}/{total}</b></div>
      </div>

      {draft.items.map((it, xi) => (
        <ExerciseBlock key={it.exercise_id + xi} item={it} sessionId={draft.id}
          onSet={(si, s) => patchSet(xi, si, s)}
          onAdd={() => update(items => items.map((x, j) => j === xi ? { ...x, sets: [...x.sets, newSet()] } : x))}
          onRemoveSet={() => { removeSets(it.sets.slice(-1)); update(items => items.map((x, j) => j === xi ? { ...x, sets: x.sets.slice(0, -1) } : x)); }}
          onRemove={() => { removeSets(it.sets); update(items => items.filter((_, j) => j !== xi)); }} />
      ))}

      <button className="btn outline" onClick={() => setPicking(true)}><Icon n="plus" />Añadir ejercicio</button>
      {confirmDiscard
        ? <div className="row"><span className="muted">¿Descartar la sesión y sus series?</span>
            <button className="btn danger sm" onClick={() => { write('delete', 'sessions', { id: draft.id }); setDraft(null); }}>Descartar</button>
            <button className="btn sm" onClick={() => setConfirmDiscard(false)}>Seguir</button></div>
        : <button className="btn ghost" onClick={() => setConfirmDiscard(true)}>Descartar sesión</button>}

      {picking && <Picker uid={uid} onClose={() => setPicking(false)} onPick={id => {
        update(items => [...items, { exercise_id: id, sets: [newSet(), newSet(), newSet()] }]);
        setPicking(false);
      }} />}
    </>
  );
}

function ExerciseBlock({ item, sessionId, onSet, onAdd, onRemoveSet, onRemove }: {
  item: DraftItem; sessionId: string;
  onSet: (i: number, s: DraftSet) => void; onAdd: () => void; onRemoveSet: () => void; onRemove: () => void;
}) {
  const ex = exerciseById(item.exercise_id);
  const prev = usePrevious(item.exercise_id, sessionId);
  const [menu, setMenu] = useState(false);
  if (!ex) return <p className="info">Ejercicio no disponible.</p>;
  const metrics = ex.metrics;
  const cols = `28px minmax(0,1.1fr) repeat(${metrics.length},minmax(0,1fr)) 44px`;

  function toggle(i: number, s: DraftSet) {
    const p = prev[i] ?? prev[prev.length - 1];
    let v = s.v;
    // An empty set copies the last done set of this session, else last session's matching set
    // An empty set takes the coach's target, else the last done set of this session, else last session
    const tg = item.targets?.[i];
    const earlier = item.sets.slice(0, i).filter(x => x.done).pop()?.v;
    if (!s.done && !hasValue(metrics, v)) {
      const fromTarget = tg && Object.fromEntries(metrics.filter(m => usable(m, tg[m])).map(m => [m, tg[m]!]));
      if (fromTarget && hasValue(metrics, fromTarget)) v = { ...(earlier ?? {}), ...fromTarget };
      else if (earlier) v = { ...earlier };
      else if (p) v = Object.fromEntries(metrics.map(m => [m, toInput(m, p)]).filter(([, x]) => x));
    }
    if (!s.done && !hasValue(metrics, v)) return;
    onSet(i, { ...s, v, done: !s.done, at: s.done ? null : new Date().toISOString() });
  }

  return (
    <section className="ex">
      <header className="spread">
        <h3>{ex.name}</h3>
        <button className="btn sm ghost" aria-label={`Opciones de ${ex.name}`} onClick={() => setMenu(true)}><Icon n="dots-three" /></button>
      </header>
      <div className="sets" style={{ gridTemplateColumns: cols }}>
        <div className="sh"><span>Serie</span><span>Anterior</span>{metrics.map(m => <span key={m}>{METRIC_LABEL[m].label}</span>)}<span /></div>
        {item.sets.map((s, i) => (
          <div key={s.id} className={'srow' + (s.done ? ' ok' : '')}>
            <span className="sn">{i + 1}</span>
            <span className="pv">{prev[i] ? fmtSet(prev[i]) : '-'}</span>
            {metrics.map(m => m === 'side'
              ? <button key={m} className="side" onClick={() => onSet(i, { ...s, v: { ...s.v, side: s.v.side === 'L' ? 'R' : 'L' } })} aria-label="Lado">{s.v.side === 'R' ? 'Der' : s.v.side === 'L' ? 'Izq' : '-'}</button>
              : <input key={m} value={s.v[m] ?? ''} placeholder={item.targets?.[i]?.[m] || (prev[i] ? toInput(m, prev[i]!) : '')}
                  inputMode={m === 'custom' ? 'text' : m === 'duration' ? 'text' : 'decimal'} enterKeyHint="next"
                  aria-label={`${METRIC_LABEL[m].label} serie ${i + 1}`}
                  onChange={e => onSet(i, { ...s, v: { ...s.v, [m]: e.target.value } })} />)}
            <button className="ck" aria-pressed={s.done} aria-label={`Marcar serie ${i + 1}`} onClick={() => toggle(i, s)}><Icon n="check" /></button>
          </div>
        ))}
      </div>
      <div className="row">
        <button className="btn sm" onClick={onAdd}><Icon n="plus" />Serie</button>
        {item.sets.length > 1 && <button className="btn sm" onClick={onRemoveSet} aria-label="Quitar última serie"><Icon n="minus" /></button>}
      </div>
      {menu && <Sheet title={ex.name} onClose={() => setMenu(false)}>
        {ex.video_url && <a className="btn" href={ex.video_url} target="_blank" rel="noreferrer"><Icon n="play-circle" />Ver video</a>}
        <button className="btn danger" onClick={() => { setMenu(false); onRemove(); }}><Icon n="trash" />Quitar de la sesión</button>
      </Sheet>}
    </section>
  );
}

/** Set values → the string an input shows */
function toInput(m: Metric, s: SetValues): string {
  const map: Partial<Record<Metric, unknown>> = {
    load: s.load_kg, reps: s.reps, rir: s.rir, rpe: s.rpe, distance: s.distance_m, speed: s.speed_ms,
    heart_rate: s.heart_rate_avg, height: s.height_cm, calories: s.calories, rounds: s.rounds, side: s.side,
    duration: s.duration_s != null ? fmtDuration(s.duration_s).replace(' s', '') : null,
    custom: (s.extra as { custom?: string } | undefined)?.custom,
  };
  const v = map[m];
  return v == null ? '' : typeof v === 'number' ? fmtNum(v) : String(v);
}

/** Sets of the last other session that logged this exercise, by set number */
function usePrevious(exerciseId: string, sessionId: string) {
  const [prev, setPrev] = useState<SetValues[]>([]);
  useEffect(() => {
    db.from('set_logs').select('session_id,set_no,load_kg,reps,rir,rpe,duration_s,distance_m,speed_ms,heart_rate_avg,height_cm,calories,rounds,side,extra')
      .eq('exercise_id', exerciseId).neq('session_id', sessionId).not('completed_at', 'is', null)
      .order('completed_at', { ascending: false }).limit(30)
      .then(({ data }) => {
        if (!data?.length) return;
        const last = data[0]!.session_id;
        setPrev(data.filter(r => r.session_id === last).sort((a, b) => a.set_no - b.set_no) as SetValues[]);
      });
  }, [exerciseId, sessionId]);
  return prev;
}

function usePlan(uid: string) {
  const [p, setP] = useState<Planned | null>(() => cachedPlan(uid));
  useEffect(() => { loadToday(uid).then(x => setP(x ?? null), () => { /* offline: keep cache */ }); }, [uid]);
  return p;
}

/** A target the athlete can log as-is: a plain number, or m:ss for time */
const usable = (m: Metric, v?: string) => !!v && (m === 'duration' ? /^\d+:\d{2}$/.test(v) : /^\d+(,\d+)?$/.test(v));

function useNow(ms = 15000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}
