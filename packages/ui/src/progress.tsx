// Per-exercise progress: one series, so no legend (the title names it). Line in --series, which
// passed the dataviz validator on both surfaces; crosshair + tooltip on hover; table view for
// screen readers and anyone who prefers numbers.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { fmtDuration, fmtNum, progressPoints, type DatedSet, type DB, type Progress } from '@entrenapp/core';
import { Icon, Skeleton } from './kit';

const TITLE: Record<Progress['kind'], (p: Progress) => string> = {
  e1rm: () => '1RM estimado',
  fastest: p => `Mejor tiempo en ${fmtNum(p.distance_m ?? 0)} m`,
  max_height: () => 'Altura máxima',
  longest: () => 'Duración máxima',
  max_reps: () => 'Máximo de repeticiones',
};
const fmtV = (k: Progress['kind'], v: number) =>
  k === 'e1rm' ? `${fmtNum(v, 1)} kg` : k === 'fastest' || k === 'longest' ? fmtDuration(v) : k === 'max_height' ? `${fmtNum(v, 1)} cm` : `${v}`;
const fmtDay = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('es', { day: 'numeric', month: 'short' });

export function ProgressChart({ p }: { p: Progress }) {
  const box = useRef<HTMLDivElement>(null);
  // Width comes from the container, never the other way round: a fixed starting width used to
  // stretch the column on phones, and the observer then kept the stretched size.
  const [w, setW] = useState(0), [hover, setHover] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setW(e!.contentRect.width));
    ro.observe(el); return () => ro.disconnect();
  }, []);

  const H = 180, L = 52, R = 12, T = 12, B = 24;
  const pts = p.points, vals = pts.map(x => x.value);
  // Round axis values: a 1-2-2,5-5 step that splits the range into about three bands
  const lo = Math.min(...vals), hi = Math.max(...vals), span = (hi - lo) || Math.max(hi * 0.1, 1);
  const mag = 10 ** Math.floor(Math.log10(span / 3));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(x => span / x <= 3)!;
  const y0 = Math.floor(lo / step) * step - (lo === hi ? step : 0), y1 = Math.ceil(hi / step) * step + (lo === hi ? step : 0);
  const t0 = Date.parse(pts[0]!.day), t1 = Date.parse(pts[pts.length - 1]!.day);
  const x = (d: string) => pts.length === 1 ? (L + w - R) / 2 : L + ((Date.parse(d) - t0) / (t1 - t0)) * (w - L - R);
  const y = (v: number) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const ticks = Array.from({ length: Math.round((y1 - y0) / step) + 1 }, (_, i) => y0 + i * step);
  const h = hover != null ? pts[hover] : null;

  return (
    <div ref={box} className="chart" onPointerLeave={() => setHover(null)}
      onPointerMove={e => {
        const r = e.currentTarget.getBoundingClientRect(), px = e.clientX - r.left;
        let best = 0; pts.forEach((q, i) => { if (Math.abs(x(q.day) - px) < Math.abs(x(pts[best]!.day) - px)) best = i; });
        setHover(best);
      }}>
      {w > 0 && <svg width={w} height={H} role="img" aria-label={`${TITLE[p.kind](p)}: ${pts.length} registros, último ${fmtV(p.kind, vals[vals.length - 1]!)}`}>
        {ticks.map((v, i) => <g key={i}>
          <line x1={L} x2={w - R} y1={y(v)} y2={y(v)} className="grid" />
          <text x={L - 8} y={y(v)} className="tick" textAnchor="end" dominantBaseline="middle">{fmtV(p.kind, v)}</text>
        </g>)}
        <text x={L} y={H - 6} className="tick">{fmtDay(pts[0]!.day)}</text>
        {pts.length > 1 && <text x={w - R} y={H - 6} className="tick" textAnchor="end">{fmtDay(pts[pts.length - 1]!.day)}</text>}
        {h && <line x1={x(h.day)} x2={x(h.day)} y1={T} y2={H - B} className="cross" />}
        {pts.length > 1 && <path d={pts.map((q, i) => `${i ? 'L' : 'M'}${x(q.day)},${y(q.value)}`).join('')} className="line" />}
        {pts.map((q, i) => <circle key={q.set_id} cx={x(q.day)} cy={y(q.value)} r={i === hover ? 5 : 4} className="dot" />)}
      </svg>}
      {h && <div className="tip" style={{ left: Math.min(Math.max(x(h.day), 70), w - 70) }}>
        <b className="num">{fmtV(p.kind, h.value)}</b><span>{fmtDay(h.day)}</span>
      </div>}
    </div>
  );
}

const RANGES = [['3m', '3 meses', 92], ['1a', '1 año', 366], ['todo', 'Todo', 1e5]] as const;

/** Exercise picker + range + chart, for one athlete. Both apps use it. */
export function ProgressView({ db, athleteId }: { db: DB; athleteId: string }) {
  const [sets, setSets] = useState<(DatedSet & { name: string })[] | null>(null);
  const [ex, setEx] = useState(''), [range, setRange] = useState<(typeof RANGES)[number][0]>('1a'), [table, setTable] = useState(false);

  useEffect(() => {
    db.from('set_logs').select('id,exercise_id,kind,load_kg,reps,rir,rpe,duration_s,distance_m,height_cm,completed_at,exercises(name)')
      .eq('athlete_id', athleteId).not('completed_at', 'is', null).order('completed_at', { ascending: false }).limit(3000)
      .then(({ data }) => setSets((data ?? []).map(r => ({
        ...r, kind: r.kind as DatedSet['kind'], name: (r.exercises as { name: string } | null)?.name ?? 'Ejercicio',
        day: new Date(r.completed_at!).toLocaleDateString('sv-SE'),
      }))));
  }, [db, athleteId]);

  // Exercises by how often they were logged
  const options = useMemo(() => {
    const m = new Map<string, { name: string; n: number }>();
    for (const s of sets ?? []) m.set(s.exercise_id, { name: s.name, n: (m.get(s.exercise_id)?.n ?? 0) + 1 });
    return [...m].sort((a, b) => b[1].n - a[1].n);
  }, [sets]);
  const sel = ex || options[0]?.[0] || '';
  const since = new Date(Date.now() - RANGES.find(r => r[0] === range)![2] * 864e5).toLocaleDateString('sv-SE');
  const p = useMemo(() => progressPoints((sets ?? []).filter(s => s.exercise_id === sel && s.day >= since)), [sets, sel, since]);

  if (!sets) return <Skeleton rows={1} h={240} />;
  if (!options.length) return <div className="card empty"><Icon n="chart-line-up" /><p>Todavía no hay series registradas.</p><p>El progreso aparece cuando registres tus primeras sesiones.</p></div>;

  const first = p?.points[0], last = p?.points[p.points.length - 1];
  const better = p && first && last && p.points.length > 1 ? (p.kind === 'fastest' ? first.value - last.value : last.value - first.value) : 0;

  return (
    <section className="card stack">
      <div className="row">
        <select className="field" style={{ flex: '1 1 220px' }} value={sel} onChange={e => setEx(e.target.value)} aria-label="Ejercicio">
          {options.map(([id, o]) => <option key={id} value={id}>{o.name}</option>)}
        </select>
        <div className="seg" style={{ flex: '1 1 220px' }} role="tablist" aria-label="Período">
          {RANGES.map(([k, l]) => <button key={k} role="tab" aria-selected={range === k} className={range === k ? 'on' : ''} onClick={() => setRange(k)}>{l}</button>)}
        </div>
      </div>
      {!p || !p.points.length ? <p className="muted" style={{ fontSize: 14 }}>Sin registros en este período.</p> : <>
        <div className="spread" style={{ alignItems: 'end' }}>
          <div className="stack" style={{ gap: 0 }}>
            <span className="muted" style={{ fontSize: 13 }}>{TITLE[p.kind](p)}</span>
            <b className="num" style={{ fontSize: 28, letterSpacing: '-.02em' }}>{fmtV(p.kind, last!.value)}</b>
          </div>
          {better !== 0 && <span className="muted num" style={{ fontSize: 13 }}>
            {better > 0 ? 'Mejoró ' : 'Bajó '}{p.kind === 'fastest' ? fmtDuration(Math.abs(better)) : fmtV(p.kind, Math.abs(better))} desde {fmtDay(first!.day)}</span>}
        </div>
        {table
          ? <div className="grp">{[...p.points].reverse().map(q => <div key={q.set_id} className="item"><span>{fmtDay(q.day)}</span><span className="num">{fmtV(p.kind, q.value)}</span></div>)}</div>
          : <ProgressChart p={p} />}
        <button className="btn sm outline" style={{ justifySelf: 'start' }} onClick={() => setTable(!table)}>
          <Icon n={table ? 'chart-line-up' : 'table'} />{table ? 'Ver gráfico' : 'Ver tabla'}</button>
      </>}
    </section>
  );
}
