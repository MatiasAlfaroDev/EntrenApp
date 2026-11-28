import { useCallback, useEffect, useState } from 'react';
import { errText, Icon } from '@entrenapp/ui/kit';
import { db } from './db';

// An invite link (?invite=CODE) is remembered through sign-up, then offered once signed in
const PENDING = 'entreno:invite';
const fromUrl = new URLSearchParams(location.search).get('invite');
if (fromUrl) {
  try { sessionStorage.setItem(PENDING, fromUrl); } catch { /* private mode */ }
  history.replaceState(null, '', location.pathname);
}
const pendingCode = () => { try { return sessionStorage.getItem(PENDING); } catch { return null; } };
const clearPending = () => { try { sessionStorage.removeItem(PENDING); } catch { /* private mode */ } };

type Link = { id: string; org: string; coach: string | null };

export function useCoaches(uid: string) {
  const [links, setLinks] = useState<Link[]>([]);
  const load = useCallback(() => {
    db.from('coach_athletes')
      .select('id, organizations(name), coach:profiles!coach_athletes_coach_id_fkey(full_name)')
      .eq('athlete_id', uid).eq('status', 'active')
      .then(({ data }) => data && setLinks(data.map(l => ({ id: l.id, org: l.organizations?.name ?? '', coach: l.coach?.full_name ?? null }))));
  }, [uid]);
  useEffect(load, [load]);
  return { links, reload: load };
}

async function join(code: string) {
  const { error } = await db.rpc('accept_invite', { p_code: code });
  if (error) throw error;
}

export function JoinPrompt({ onJoined }: { onJoined: () => void }) {
  const [code, setCode] = useState(pendingCode), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  if (!code) return null;
  return (
    <div className="card stack">
      <h3>Invitación de entrenador</h3>
      <p className="muted">Con el código <b className="num">{code}</b> tu entrenador va a ver tus sesiones (también las anteriores) y podrá asignarte programas.</p>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row">
        <button className="btn pri" disabled={busy} onClick={async () => {
          setBusy(true);
          try { await join(code); clearPending(); setCode(null); onJoined(); } catch (e) { setErr(errText(e)); }
          setBusy(false);
        }}>Aceptar</button>
        <button className="btn" onClick={() => { clearPending(); setCode(null); }}>Ahora no</button>
      </div>
    </div>
  );
}

export function CoachSection({ uid }: { uid: string }) {
  const { links, reload } = useCoaches(uid);
  const [code, setCode] = useState(''), [err, setErr] = useState(''), [leaving, setLeaving] = useState('');

  return (
    <section className="stack">
      <h3>Entrenador</h3>
      {links.map(l => (
        <div key={l.id} className="card spread">
          <span><b>{l.coach ?? 'Entrenador'}</b><br /><span className="muted">{l.org}</span></span>
          {leaving === l.id
            ? <span className="row"><button className="btn danger sm" onClick={async () => {
                await db.from('coach_athletes').update({ status: 'ended', ended_at: new Date().toISOString() }).eq('id', l.id);
                setLeaving(''); reload();
              }}>Dejar</button><button className="btn sm" onClick={() => setLeaving('')}>Cancelar</button></span>
            : <button className="btn sm" onClick={() => setLeaving(l.id)}>Dejar</button>}
        </div>
      ))}
      {!links.length && <p className="muted">Entrenás por tu cuenta. Si tenés un código de entrenador, ingresalo acá.</p>}
      <form className="row" onSubmit={async e => {
        e.preventDefault(); setErr('');
        try { await join(code); setCode(''); reload(); } catch (x) { setErr(errText(x)); }
      }}>
        <input className="field" style={{ flex: 1, textTransform: 'uppercase' }} placeholder="Código" value={code} onChange={e => setCode(e.target.value)} aria-label="Código de entrenador" maxLength={12} />
        <button className="btn outline" disabled={!code.trim()}><Icon n="link" />Unirme</button>
      </form>
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}
