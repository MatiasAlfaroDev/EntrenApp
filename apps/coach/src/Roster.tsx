import { useCallback, useEffect, useState } from 'react';
import { errText, Icon, Skeleton } from '@entrenapp/ui/kit';
import { ago, ATHLETE_URL, db, dShort, go } from './db';
import type { Org } from './App';

type Athlete = { link: string; id: string; name: string; linked_at: string; last: string | null; week: number };
type Invite = { id: string; code: string; expires_at: string; uses: number; max_uses: number };

export function Roster({ org, uid }: { org: Org; uid: string }) {
  const [athletes, setAthletes] = useState<Athlete[] | null>(null);
  const [q, setQ] = useState(''), [err, setErr] = useState('');

  const load = useCallback(async () => {
    const { data: links, error } = await db.from('coach_athletes')
      .select('id, athlete_id, linked_at, athlete:profiles!coach_athletes_athlete_id_fkey(full_name)')
      .eq('org_id', org.id).eq('status', 'active');
    if (error) { setErr(errText(error)); return; }
    setErr('');
    const ids = (links ?? []).map(l => l.athlete_id);
    const { data: sessions } = ids.length
      ? await db.from('sessions').select('athlete_id, started_at').in('athlete_id', ids).eq('status', 'done')
          .order('started_at', { ascending: false }).limit(2000)
      : { data: [] };
    const weekAgo = Date.now() - 7 * 864e5;
    setAthletes((links ?? []).map(l => {
      const mine = (sessions ?? []).filter(s => s.athlete_id === l.athlete_id && s.started_at);
      return {
        link: l.id, id: l.athlete_id, name: l.athlete?.full_name || 'Sin nombre', linked_at: l.linked_at,
        last: mine[0]?.started_at ?? null, week: mine.filter(s => Date.parse(s.started_at!) >= weekAgo).length,
      };
    }).sort((a, b) => a.name.localeCompare(b.name, 'es')));
  }, [org.id]);
  useEffect(() => { load(); }, [load]);

  const list = (athletes ?? []).filter(a => a.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <div className="head">
        <h1>Atletas</h1>
        <input className="field" style={{ maxWidth: 280 }} type="search" placeholder="Buscar atleta" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar atleta" />
      </div>
      <div className="two">
        <div className="stack">
          {err && <p className="info err" role="alert">No se pudo cargar la lista: {err} <button className="btn sm" onClick={load}>Reintentar</button></p>}
          {!athletes && !err && <Skeleton rows={4} h={48} />}
          {athletes && !athletes.length
            ? <div className="empty card"><Icon n="users" /><p>Todavía no hay atletas.</p><p>Compartí un código de invitación para que se unan.</p></div>
            : athletes && <table className="tbl">
                <thead><tr><th>Atleta</th><th>Última sesión</th><th>Últimos 7 días</th><th>Desde</th><th /></tr></thead>
                <tbody>
                  {list.map(a => (
                    <tr key={a.id} className="link" onClick={() => go('atletas/' + a.id)}>
                      <td><b>{a.name}</b></td>
                      <td className={a.last ? '' : 'muted'}>{a.last ? ago(a.last) : 'Nunca'}</td>
                      <td className="num">{a.week} {a.week === 1 ? 'sesión' : 'sesiones'}</td>
                      <td className="muted">{dShort(a.linked_at)}</td>
                      <td style={{ textAlign: 'right' }}><Icon n="caret-right" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>}
        </div>
        <Invites org={org} uid={uid} />
      </div>
    </>
  );
}

function Invites({ org, uid }: { org: Org; uid: string }) {
  const [list, setList] = useState<Invite[]>([]), [err, setErr] = useState(''), [copied, setCopied] = useState('');
  const load = useCallback(() => {
    db.from('invites').select('id, code, expires_at, uses, max_uses').eq('org_id', org.id)
      .gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false })
      .then(({ data }) => setList((data ?? []).filter(i => i.uses < i.max_uses)));
  }, [org.id]);
  useEffect(load, [load]);

  async function create(multi: boolean) {
    setErr('');
    const { error } = await db.from('invites').insert({ org_id: org.id, coach_id: uid, max_uses: multi ? 50 : 1 });
    if (error) setErr(errText(error)); else load();
  }
  const link = (code: string) => `${ATHLETE_URL}?invite=${code}`;
  async function copy(code: string) {
    try { await navigator.clipboard.writeText(link(code)); setCopied(code); setTimeout(() => setCopied(''), 1500); } catch { /* insecure context */ }
  }

  return (
    <aside className="card stack">
      <h3>Invitar atletas</h3>
      <p className="muted" style={{ fontSize: 14 }}>El atleta abre el enlace o escribe el código en Ajustes de la app. Desde ese momento ves todo su historial.</p>
      <div className="row">
        <button className="btn pri sm" onClick={() => create(false)}><Icon n="user-plus" />Código individual</button>
        <button className="btn sm" onClick={() => create(true)}><Icon n="users-three" />Código grupal</button>
      </div>
      {err && <p className="err">{err}</p>}
      {list.map(i => (
        <div key={i.id} className="stack" style={{ gap: 4, borderTop: '.5px solid var(--line)', paddingTop: 10 }}>
          <div className="spread"><span className="code">{i.code}</span>
            <button className="btn sm outline" onClick={() => copy(i.code)}><Icon n={copied === i.code ? 'check' : 'link'} />{copied === i.code ? 'Copiado' : 'Copiar enlace'}</button></div>
          <span className="muted" style={{ fontSize: 13 }}>{i.max_uses > 1 ? `${i.uses}/${i.max_uses} usos` : 'Un uso'} · vence {dShort(i.expires_at)}</span>
        </div>
      ))}
    </aside>
  );
}
