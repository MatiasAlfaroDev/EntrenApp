import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AuthScreen, Icon, useSession } from '@entrenapp/ui/kit';
import { db, useRoute } from './db';
import { AthletePage } from './AthletePage';
import { Exercises } from './Exercises';
import { ProgramEditor } from './ProgramEditor';
import { Programs } from './Programs';
import { Roster } from './Roster';

export type Org = { id: string; name: string; role: string };

const NAV = [
  ['atletas', 'Atletas', 'users'],
  ['ejercicios', 'Ejercicios', 'barbell'],
  ['programas', 'Programas', 'calendar-blank'],
] as const;

export function App() {
  const session = useSession(db);
  if (session === undefined) return <div className="boot" aria-busy="true" />;
  if (!session) return <AuthScreen db={db} title="Entreno Coach" subtitle="Consola para entrenadores." />;
  return <Staff session={session} />;
}

function Staff({ session }: { session: Session }) {
  const [org, setOrg] = useState<Org | null | undefined>(undefined);
  useEffect(() => {
    db.from('org_members').select('role, organizations(id, name)').eq('user_id', session.user.id).limit(1).maybeSingle()
      .then(({ data }) => setOrg(data?.organizations ? { ...data.organizations, role: data.role } : null));
  }, [session.user.id]);

  if (org === undefined) return <div className="boot" aria-busy="true" />;
  if (!org) return (
    <main className="auth"><div className="stack">
      <h1>Sin acceso</h1>
      <p className="muted">{session.user.email} no es entrenador de ninguna organización. Si sos atleta, usá la app de Entreno.</p>
      <button className="btn" onClick={() => db.auth.signOut()}>Cerrar sesión</button>
    </div></main>
  );
  return <Shell org={org} session={session} />;
}

function Shell({ org, session }: { org: Org; session: Session }) {
  const [section = 'atletas', id, , sub] = useRoute();
  return (
    <div className="shell">
      <nav className="side" aria-label="Secciones">
        <div className="brand"><Icon n="lightning" fill />{org.name}</div>
        {NAV.map(([k, label, icon]) => (
          <a key={k} href={'#/' + k} className={section === k ? 'on' : ''} aria-current={section === k ? 'page' : undefined}><Icon n={icon} />{label}</a>
        ))}
        <div className="foot">
          <span>{session.user.email}</span>
          <button className="btn sm ghost" style={{ justifyContent: 'flex-start', padding: 0 }} onClick={() => db.auth.signOut()}>Cerrar sesión</button>
        </div>
      </nav>
      <main className="content">
        {section === 'atletas' && id ? <AthletePage key={id} athleteId={id} sessionId={sub ?? null} uid={session.user.id} org={org} />
          : section === 'atletas' ? <Roster org={org} uid={session.user.id} />
          : section === 'ejercicios' ? <Exercises org={org} />
          : section === 'programas' && id ? <ProgramEditor key={id} programId={id} org={org} />
          : section === 'programas' ? <Programs org={org} />
          : <div className="empty"><Icon n="hammer" /><p>Próximamente</p></div>}
      </main>
    </div>
  );
}
