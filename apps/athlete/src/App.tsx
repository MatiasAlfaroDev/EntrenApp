import { useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AuthScreen, Icon, useSession } from '@entrenapp/ui/kit';
import { ProgressView } from '@entrenapp/ui/progress';
import { JoinPrompt } from './Coach';
import { db } from './db';
import { History } from './History';
import { Settings } from './Settings';
import { Today } from './Today';

const TABS = [
  ['hoy', 'Hoy', 'barbell'],
  ['hist', 'Historial', 'clock-counter-clockwise'],
  ['prog', 'Progreso', 'chart-line-up'],
  ['ajustes', 'Ajustes', 'gear-six'],
] as const;
export type Tab = (typeof TABS)[number][0];

export function App() {
  const session = useSession(db);
  if (session === undefined) return <div className="boot" aria-busy="true" />;
  if (!session) return <AuthScreen db={db} title="Entreno" subtitle="Tu registro de entrenamiento." />;
  return <Shell session={session} />;
}

function Shell({ session }: { session: Session }) {
  const [tab, setTab] = useState<Tab>('hoy'), [histOpen, setHistOpen] = useState<string | null>(null);
  return (
    <>
      <main className="page"><div className="wrap">
        <JoinPrompt onJoined={() => setTab('ajustes')} />
        {tab === 'hoy' ? <Today uid={session.user.id} onDone={() => setTab('hist')} onOpenSession={id => { setHistOpen(id); setTab('hist'); }} />
          : tab === 'hist' ? <History key={histOpen ?? 'list'} uid={session.user.id} openId={histOpen} />
          : tab === 'ajustes' ? <Settings session={session} />
          : <><h1>Progreso</h1><ProgressView db={db} athleteId={session.user.id} /></>}
      </div></main>
      <nav className="tabs" aria-label="Secciones"><div className="in">
        {TABS.map(([k, label, icon]) => (
          <button key={k} className={tab === k ? 'on' : ''} aria-current={tab === k ? 'page' : undefined} onClick={() => { setTab(k); setHistOpen(null); }}>
            <Icon n={icon} fill={tab === k} />{label}
          </button>
        ))}
      </div></nav>
    </>
  );
}
