import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { errText } from '@entrenapp/ui/kit';
import { CoachSection } from './Coach';
import { ImportOld } from './Import';
import { useExercises } from './data';
import { db } from './db';
import { TestsPanel } from '@entrenapp/ui/tests';

export function Settings({ session }: { session: Session }) {
  const uid = session.user.id;
  const exercises = useExercises();
  const [name, setName] = useState(''), [saved, setSaved] = useState(''), [err, setErr] = useState('');

  useEffect(() => {
    db.from('profiles').select('full_name').eq('id', uid).single().then(({ data }) => {
      setName(data?.full_name ?? ''); setSaved(data?.full_name ?? '');
    });
  }, [uid]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    const { error } = await db.from('profiles').update({ full_name: name.trim() || null }).eq('id', uid);
    if (error) setErr(errText(error)); else setSaved(name.trim());
  }

  return (
    <>
      <h1>Ajustes</h1>
      <form className="stack" onSubmit={save}>
        <h3>Perfil</h3>
        <label className="lbl">Nombre<input className="field" value={name} onChange={e => setName(e.target.value)} autoComplete="name" /></label>
        <p className="muted">{session.user.email}</p>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn pri" disabled={name.trim() === saved}>Guardar</button>
      </form>
      <TestsPanel db={db} athleteId={uid} exercises={exercises.filter(e => e.metrics.includes('load'))} />
      <CoachSection uid={uid} />
      <ImportOld uid={uid} />
      <button className="btn danger" onClick={() => db.auth.signOut()}>Cerrar sesión</button>
    </>
  );
}
