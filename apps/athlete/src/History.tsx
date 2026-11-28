import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@entrenapp/ui/kit';
import { prLabels, SESSION_SELECT, SessionCard, type SessionData } from '@entrenapp/ui/session';
import { db } from './db';
import { useSyncState } from './sync';

const KEY = 'entreno:history';
const cached = (): SessionData[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };

export function History({ uid }: { uid: string }) {
  const [rows, setRows] = useState<SessionData[]>(cached);
  const sync = useSyncState();
  const prs = prLabels(rows);

  const load = useCallback(() => {
    db.from('sessions').select(SESSION_SELECT).eq('athlete_id', uid).eq('status', 'done')
      .order('started_at', { ascending: false }).limit(60)
      .then(({ data }) => {
        if (!data) return;
        setRows(data as unknown as SessionData[]);
        try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* full */ }
      });
  }, [uid]);
  useEffect(load, [load, sync.pending]);

  // Coach replies show up without a reload
  useEffect(() => {
    const ch = db.channel('mis-comentarios')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'comments', filter: `athlete_id=eq.${uid}` }, load)
      .subscribe();
    return () => { db.removeChannel(ch); };
  }, [uid, load]);

  return (
    <>
      <h1>Historial</h1>
      {sync.pending > 0 && <p className="info"><Icon n="cloud-arrow-up" /> {sync.pending} cambios sin subir{sync.online ? ', subiendo…' : '. Se suben al volver la conexión.'}</p>}
      {sync.failed > 0 && <p className="info err">{sync.failed} cambios no se pudieron guardar.</p>}
      {!rows.length && <div className="empty"><Icon n="clock-counter-clockwise" /><p>Todavía no hay sesiones terminadas.</p></div>}
      {rows.map(r => (
        <SessionCard key={r.id} s={r} me={uid} badge={x => prs.get(x.id) ?? null} onComment={async body => {
          await db.from('comments').insert({ athlete_id: uid, session_id: r.id, body });
          load();
        }} />
      ))}
    </>
  );
}
