import { useEffect, useState } from 'react';
import { fmtDuration, fmtNum, fmtSet, localISODate, METRIC_LABEL, newRecords, parseDuration, parseNum, platesFor, warmups, type LoggedSet, type Metric, type SetValues } from '@entrenapp/core';
import { Icon, Sheet } from '@entrenapp/ui/kit';
import { db } from './db';
import { cachedPlan, loadWeek, summary, type Planned } from './plan';
import { exerciseById, hasValue, loadDraft, newSet, saveDraft, setColumns, type Draft, type DraftItem, type DraftSet } from './data';
import { Picker } from './Picker';
import { IntervalRunner, RestBar, type Rest } from './Timer';
import { write } from './sync';

const sessionRow = (uid: string, d: Draft, extra: Record<string, unknown> = {}) =>
  ({ id: d.id, athlete_id: uid, name: d.name || 'Entrenamiento', started_at: d.started_at, status: 'in_progress',
     program_id: d.program_id ?? null, workout_id: d.workout_id ?? null, ...extra });

const longDate = (iso: string) => {
  const t = new Date(iso + 'T12:00:00').toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const weekday = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('es', { weekday: 'long' });
const LETTER = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

export function Today({ uid, onDone, onOpenSession }: { uid: string; onDone: () => void; onOpenSession: (id: string) => void }) {
  const [draft, setDraftState] = useState<Draft | null>(() => loadDraft(uid));
  const setDraft = (d: Draft | null) => { setDraftState(d); saveDraft(uid, d); };
  const plan = usePlan(uid, !draft);
  const [picked, setPicked] = useState<number | null>(null);

  const start = (d: Draft) => { setDraft(d); write('upsert', 'sessions', sessionRow(uid, d)); window.scrollTo(0, 0); };
  const free = () => start({ id: crypto.randomUUID(), name: 'Entrenamiento libre', started_at: new Date().toISOString(), items: [] });
  if (draft) return <Logger uid={uid} draft={draft} setDraft={setDraft} onDone={onDone} />;

  const today = localISODate();
  if (!plan) return (
    <>
      <h1>{longDate(today)}</h1>
      <section className="card stack">
        <h3>Sin programa asignado</h3>
        <p className="muted" style={{ fontSize: 14 }}>Registrá lo que entrenes hoy. Si tenés entrenador, pedile un código y cargalo en Ajustes.</p>
        <button className="btn pri" onClick={free}><Icon n="play" />Empezar entrenamiento libre</button>
      </section>
    </>
  );

  const sel = plan.days.find(d => d.day === (picked ?? plan.today))!;
  const w = sel.workout, isToday = sel.day === plan.today;
  const next = plan.days.find(d => d.day > sel.day && d.workout);
  return (
    <>
      <div className="stack" style={{ gap: 2 }}>
        <h1>{longDate(today)}</h1>
        <p className="muted">{plan.program.name}, semana {plan.week} de {plan.program.weeks}</p>
      </div>

      <div className="week" role="tablist" aria-label="Días de la semana">
        {plan.days.map(d => (
          <button key={d.day} role="tab" aria-selected={d.day === sel.day} onClick={() => setPicked(d.day)}
            className={'wd' + (d.day === sel.day ? ' on' : '') + (d.day === plan.today ? ' today' : '')}
            aria-label={`${weekday(d.date)}${d.workout ? `, ${d.workout.name}` : ', descanso'}${d.doneSession ? ', hecho' : ''}`}>
            <span className="l">{LETTER[new Date(d.date + 'T12:00:00').getDay()]}</span>
            <span className="n num">{Number(d.date.slice(8))}</span>
            <span className={'dot' + (d.doneSession ? ' done' : d.workout ? ' plan' : '')} />
          </button>
        ))}
      </div>

      {w ? (
        <section className="card stack">
          <div className="spread">
            <div className="stack" style={{ gap: 0 }}>
              <span className="muted" style={{ fontSize: 13 }}>{isToday ? 'Hoy' : weekday(sel.date).replace(/^./, c => c.toUpperCase())}</span>
              <h2>{w.name}</h2>
            </div>
            {sel.doneSession && <span className="chip on"><Icon n="check" />Hecho</span>}
          </div>
          {w.blocks.map((b, i) => b.type === 'note'
            ? <p key={i} className="info">{b.notes}</p>
            : <div key={i} className="grp">
                {b.items.map(it => (
                  <div key={it.block_item_id} className="item plan-it">
                    <span>{it.name}</span><span className="num muted">{summary(it)}</span>
                  </div>
                ))}
              </div>)}
          {sel.doneSession
            ? <div className="actions">
                <button className="btn outline" onClick={() => onOpenSession(sel.doneSession!)}>Ver lo que hiciste</button>
                <button className="btn ghost" onClick={() => startPlanned(w)}>Repetir</button>
              </div>
            : <button className="btn pri" onClick={() => startPlanned(w)}><Icon n="play" />Empezar {w.name}</button>}
        </section>
      ) : (
        <section className="card stack">
          <h2>Descanso</h2>
          <p className="muted">{next?.workout ? `Próximo: ${next.workout.name}, el ${weekday(next.date)}.` : 'No hay más entrenamientos esta semana.'}</p>
        </section>
      )}

      <button className="btn outline" onClick={free}><Icon n="plus" />Entrenar sin plan</button>
    </>
  );

  function startPlanned(w: NonNullable<typeof sel.workout>) {
    start({
      id: crypto.randomUUID(), name: w.name, started_at: new Date().toISOString(),
      program_id: plan!.program.id, workout_id: w.id,
      notes: w.blocks.filter(b => b.type === 'note' && b.notes).map(b => b.notes!),
      items: w.blocks.flatMap(b => b.items).map(it => ({
        exercise_id: it.exercise_id, block_item_id: it.block_item_id, targets: it.targets, sets: it.targets.map(newSet),
        rest_s: it.rest_s, interval: it.interval,
      })),
    });
  }
}

function Logger({ uid, draft, setDraft, onDone }: { uid: string; draft: Draft; setDraft: (d: Draft | null) => void; onDone: () => void }) {
  const [picking, setPicking] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [rest, setRest] = useState<Rest | null>(null);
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
    const item = draft.items[xi]!, was = item.sets[si];
    update(items => items.map((it, j) => j !== xi ? it : { ...it, sets: it.sets.map((o, k) => k === si ? s : o) }));
    if (s.at !== undefined) writeSet(item, si, s);
    // Checking a set starts the rest; interval items time themselves
    if (s.done && !was?.done && !item.interval) {
      const sec = item.rest_s ?? 90;
      setRest({ end: Date.now() + sec * 1000, total: sec, label: exerciseById(item.exercise_id)?.name ?? '' });
    }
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
        : <button className="btn ghost danger" onClick={() => setConfirmDiscard(true)}>Descartar sesión</button>}

      {rest && <RestBar rest={rest} onChange={setRest} />}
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
  const { prev, hist } = useExerciseHistory(item.exercise_id, sessionId);
  const [menu, setMenu] = useState(false), [running, setRunning] = useState(false);
  if (!ex) return <p className="info">Ejercicio no disponible.</p>;
  const metrics = ex.metrics;
  // On phones the "Anterior" column goes: those values are already the placeholders, and the inputs need the room
  const wide = useWide();
  const cols = wide ? `28px minmax(0,1.1fr) repeat(${metrics.length},minmax(0,1fr)) 44px` : `24px repeat(${metrics.length},minmax(0,1fr)) 44px`;
  // Sets done now that beat this exercise's history get a trophy instead of the check
  const prs = newRecords(hist, item.sets.filter(x => x.done).map(x => ({
    id: x.id, exercise_id: item.exercise_id, completed_at: x.at ?? null, ...setColumns(metrics, x.v),
  }) as LoggedSet));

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
        <button className="btn sm ghost icon" aria-label={`Opciones de ${ex.name}`} title="Opciones" onClick={() => setMenu(true)}><Icon n="dots-three" /></button>
      </header>
      {!wide && prev.length > 0 && <p className="muted" style={{ fontSize: 13 }}>Anterior: {prev.map(x => fmtSet(x)).join('; ')}</p>}
      <LoadLine metrics={ex.metrics} barbell={!!ex.equipment?.includes('barra')} item={item} />
      {item.interval && <button className="btn outline" onClick={() => setRunning(true)}><Icon n="timer" />Iniciar intervalos</button>}
      {running && item.interval && <IntervalRunner name={ex.name} rounds={item.interval.rounds} rest={item.interval.rest_s}
        work={parseDuration(item.targets?.[0]?.duration ?? '') ?? 60} onClose={() => setRunning(false)} />}
      <div className="sets" style={{ gridTemplateColumns: cols }}>
        <div className="sh"><span aria-label="Serie">#</span>{wide && <span>Anterior</span>}{metrics.map(m => <span key={m}>{METRIC_LABEL[m].label}</span>)}<span /></div>
        {item.sets.map((s, i) => (
          <div key={s.id} className={'srow' + (s.done ? ' ok' : '')}>
            <span className="sn">{i + 1}</span>
            {wide && <span className="pv">{prev[i] ? fmtSet(prev[i]) : '-'}</span>}
            {metrics.map(m => m === 'side'
              ? <button key={m} className="side" onClick={() => onSet(i, { ...s, v: { ...s.v, side: s.v.side === 'L' ? 'R' : 'L' } })} aria-label="Lado">{s.v.side === 'R' ? 'Der' : s.v.side === 'L' ? 'Izq' : '-'}</button>
              : <input key={m} value={s.v[m] ?? ''} placeholder={item.targets?.[i]?.[m] || (prev[i] ? toInput(m, prev[i]!) : '')}
                  inputMode={m === 'custom' ? 'text' : m === 'duration' ? 'text' : 'decimal'} enterKeyHint="next"
                  aria-label={`${METRIC_LABEL[m].label} serie ${i + 1}`}
                  onChange={e => onSet(i, { ...s, v: { ...s.v, [m]: e.target.value } })} />)}
            <button className="ck" aria-pressed={s.done} aria-label={`Marcar serie ${i + 1}`} onClick={() => toggle(i, s)}>{prs.has(s.id) ? <Icon n="trophy" fill label="Récord" /> : <Icon n="check" />}</button>
          </div>
        ))}
      </div>
      <div className="row">
        <button className="btn sm" onClick={onAdd}><Icon n="plus" />Serie</button>
        {item.sets.length > 1 && <button className="btn sm icon" onClick={onRemoveSet} aria-label="Quitar última serie" title="Quitar última serie"><Icon n="minus" /></button>}
      </div>
      {menu && <Sheet title={ex.name} onClose={() => setMenu(false)}>
        {ex.video_url && <a className="btn" href={ex.video_url} target="_blank" rel="noreferrer"><Icon n="play-circle" />Ver video</a>}
        <button className="btn danger" onClick={() => { setMenu(false); onRemove(); }}><Icon n="trash" />Quitar de la sesión</button>
      </Sheet>}
    </section>
  );
}

/** Plates per side and the warm-up ramp for the next working weight of a barbell lift */
function LoadLine({ metrics, barbell, item }: { metrics: Metric[]; barbell: boolean; item: DraftItem }) {
  if (!barbell || !metrics.includes('load')) return null;
  const i = Math.max(0, item.sets.findIndex(s => !s.done));
  const kg = parseNum(item.sets[i]?.v.load) ?? parseNum(item.targets?.[i]?.load) ?? parseNum(item.sets.filter(s => s.done).pop()?.v.load);
  if (!kg) return null;
  const p = platesFor(kg), ramp = item.sets.some(s => s.done) ? [] : warmups(kg);
  return (
    <p className="load">
      {p && <span><b>{fmtNum(kg)} kg:</b> {p.perSide.length ? p.perSide.map(x => fmtNum(x)).join(' + ') + ' por lado' : 'barra sola'}{p.missing ? `, faltan ${fmtNum(p.missing)} kg` : ''}</span>}
      {ramp.length > 0 && <span><b>Calentamiento:</b> {ramp.map(r => `${fmtNum(r.load)} × ${r.reps}`).join(', ')}</span>}
    </p>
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

/** This exercise's past sets (for records) and the last other session's sets by number (for "Anterior") */
function useExerciseHistory(exerciseId: string, sessionId: string) {
  const [h, setH] = useState<{ prev: SetValues[]; hist: LoggedSet[] }>({ prev: [], hist: [] });
  useEffect(() => {
    db.from('set_logs').select('id,exercise_id,session_id,set_no,kind,completed_at,load_kg,reps,rir,rpe,duration_s,distance_m,speed_ms,heart_rate_avg,height_cm,calories,rounds,side,extra')
      .eq('exercise_id', exerciseId).neq('session_id', sessionId).not('completed_at', 'is', null)
      .order('completed_at', { ascending: false }).limit(500)
      .then(({ data }) => {
        if (!data?.length) return;
        const last = data[0]!.session_id;
        setH({
          prev: data.filter(r => r.session_id === last).sort((a, b) => a.set_no - b.set_no) as SetValues[],
          hist: data as LoggedSet[],
        });
      });
  }, [exerciseId, sessionId]);
  return h;
}

/** Reloads whenever no session is in progress, so a finished workout shows as done */
function useWide() {
  const q = '(min-width: 520px)';
  const [wide, setWide] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q), f = () => setWide(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return wide;
}

function usePlan(uid: string, idle: boolean) {
  const [p, setP] = useState<Planned | null>(() => cachedPlan(uid));
  useEffect(() => { if (idle) loadWeek(uid).then(x => setP(x ?? null), () => { /* offline: keep cache */ }); }, [uid, idle]);
  return p;
}

/** A target the athlete can log as-is: a plain number, or m:ss for time */
const usable = (m: Metric, v?: string) => !!v && (m === 'duration' ? /^\d+:\d{2}$/.test(v) : /^\d+(,\d+)?$/.test(v));

function useNow(ms = 15000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}
