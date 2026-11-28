import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@entrenapp/ui/kit';
import { prLabels, SESSION_SELECT, SessionDetail, SessionRow, type SessionData } from '@entrenapp/ui/session';
import { db } from './db';
import { useSyncState } from './sync';

const KEY = 'entreno:history';
const cached = (): SessionData[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };

export function History({ uid, openId }: { uid: string; openId?: string | null }) {
  const [rows, setRows] = useState<SessionData[]>(cached);
  const [open, setOpen] = useState<string | null>(openId ?? null);
  // Opened from Hoy: give it a history entry too, so back returns to the list
  useEffect(() => { if (openId) history.pushState({ session: openId }, ''); }, [openId]);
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

  // The session screen is a history entry, so the phone's back button returns to the list
  useEffect(() => {
    const f = () => setOpen(null);
    addEventListener('popstate', f);
    return () => removeEventListener('popstate', f);
  }, []);
  const show = (id: string) => { history.pushState({ session: id }, ''); setOpen(id); window.scrollTo(0, 0); };

  const s = open && rows.find(r => r.id === open);
  if (s) return (
    <SessionDetail s={s} me={uid} backLabel="Historial" onBack={() => history.back()}
      badge={x => prs.get(x.id) ?? null}
      onComment={async body => { await db.from('comments').insert({ athlete_id: uid, session_id: s.id, body }); load(); }} />
  );

  return (
    <>
      <h1>Historial</h1>
      {sync.pending > 0 && <p className="info"><Icon n="cloud-arrow-up" /> {sync.pending} cambios sin subir{sync.online ? ', subiendo…' : '. Se suben al volver la conexión.'}</p>}
      {sync.failed > 0 && <p className="info err">{sync.failed} cambios no se pudieron guardar.</p>}
      {!rows.length && <div className="empty"><Icon n="clock-counter-clockwise" /><p>Todavía no hay sesiones terminadas.</p><p>Cuando termines un entrenamiento aparece acá.</p></div>}
      {rows.map(r => (
        <SessionRow key={r.id} s={r} onOpen={() => show(r.id)} prs={r.set_logs.filter(x => prs.has(x.id)).length} />
      ))}
    </>
  );
}
