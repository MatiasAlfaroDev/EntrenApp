import { useCallback, useEffect, useState } from 'react';
import { errText, Icon, Skeleton } from '@entrenapp/ui/kit';
import { prLabels, SESSION_SELECT, SessionDetail, SessionRow, type SessionData } from '@entrenapp/ui/session';
import { ProgressView } from '@entrenapp/ui/progress';
import { db, go } from './db';
import { AssignPanel } from './Assign';
import { useLibrary } from './Exercises';
import { TestsPanel } from '@entrenapp/ui/tests';
import type { Org } from './App';

export function AthletePage({ athleteId, sessionId, uid, org }: { athleteId: string; sessionId: string | null; uid: string; org: Org }) {
  const { list: library } = useLibrary(org.id);
  const [name, setName] = useState('');
  const [sessions, setSessions] = useState<SessionData[] | null>(null);
  const [live, setLive] = useState(false), [err, setErr] = useState('');
  const prs = prLabels(sessions ?? []);

  const load = useCallback(() => {
    db.from('sessions').select(SESSION_SELECT).eq('athlete_id', athleteId).in('status', ['done', 'in_progress'])
      .order('started_at', { ascending: false }).limit(50)
      .then(({ data, error }) => { setErr(error ? errText(error) : ''); if (data) setSessions(data as unknown as SessionData[]); });
  }, [athleteId]);

  useEffect(() => {
    db.from('profiles').select('full_name').eq('id', athleteId).maybeSingle().then(({ data }) => setName(data?.full_name ?? 'Atleta'));
    load();
    // Sets, sessions and comments of this athlete arrive live; RLS applies to change events too
    const f = `athlete_id=eq.${athleteId}`;
    const ch = db.channel('atleta-' + athleteId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'set_logs', filter: f }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sessions', filter: f }, load)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'comments', filter: f }, load)
      .subscribe(st => setLive(st === 'SUBSCRIBED'));
    return () => { db.removeChannel(ch); };
  }, [athleteId, load]);

  const open = sessionId && sessions?.find(s => s.id === sessionId);
  if (open) return (
    <div style={{ maxWidth: 720 }}>
      <SessionDetail s={open} me={uid} backLabel={name || 'Atleta'} onBack={() => go('atletas/' + athleteId)}
        badge={x => prs.get(x.id) ?? null}
        onComment={async body => { await db.from('comments').insert({ athlete_id: athleteId, session_id: open.id, body }); load(); }} />
    </div>
  );

  return (
    <>
      <div className="head">
        <div className="stack" style={{ gap: 2 }}>
          <a href="#/atletas" className="muted" style={{ textDecoration: 'none', fontSize: 14 }}><Icon n="caret-left" /> Atletas</a>
          <h1>{name}</h1>
        </div>
        {live && <span className="chip on"><Icon n="broadcast" /> En vivo</span>}
      </div>
      {err && <p className="info err" role="alert">No se pudieron cargar las sesiones: {err} <button className="btn sm" onClick={load}>Reintentar</button></p>}
      {!sessions && !err && <div style={{ maxWidth: 720 }}><Skeleton rows={3} h={140} /></div>}
      {sessions && !sessions.length && <div className="empty card"><Icon n="barbell" /><p>Todavía no registró sesiones.</p></div>}
      <div className="two">
      <div className="stack">
        <ProgressView db={db} athleteId={athleteId} />
        {sessions?.map(s => (
          <SessionRow key={s.id} s={s} onOpen={() => go(`atletas/${athleteId}/sesion/${s.id}`)} prs={s.set_logs.filter(x => prs.has(x.id)).length} />
        ))}
      </div>
      <aside className="stack">
        <AssignPanel orgId={org.id} athleteId={athleteId} />
        <div className="card"><TestsPanel db={db} athleteId={athleteId}
          exercises={(library ?? []).filter(e => e.metrics.includes('load') && !e.archived)} /></div>
      </aside>
      </div>
    </>
  );
}
