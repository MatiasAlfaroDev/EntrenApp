// Small React pieces both apps share.

import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { DB } from '@entrenapp/core';
import '@fontsource-variable/geist/wght.css';
import '@phosphor-icons/web/bold/style.css';
import '@phosphor-icons/web/fill/style.css';

/** Phosphor icon by name, e.g. <Icon n="users" /> */
export const Icon = ({ n, fill, label }: { n: string; fill?: boolean; label?: string }) => (
  <i className={`i ph-${fill ? 'fill' : 'bold'} ph-${n}`} aria-hidden={label ? undefined : true} aria-label={label} />
);

export const Skeleton = ({ rows = 3, h = 56 }: { rows?: number; h?: number }) => (
  <div className="stack" aria-busy="true" aria-label="Cargando">
    {Array.from({ length: rows }, (_, i) => <div key={i} className="sk" style={{ height: h }} />)}
  </div>
);

/** undefined while loading, null when signed out */
export function useSession(db: DB) {
  const [s, setS] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    db.auth.getSession().then(r => setS(r.data.session));
    const { data } = db.auth.onAuthStateChange((_e, next) => setS(next));
    return () => data.subscription.unsubscribe();
  }, [db]);
  return s;
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [onClose]);
  return (
    <div className="sheet" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="sheet-in" role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-h"><h2>{title}</h2><button className="btn sm ghost icon" onClick={onClose} aria-label="Cerrar" title="Cerrar"><Icon n="x" /></button></div>
        {children}
      </div>
    </div>
  );
}

/** Supabase error text in Spanish for the common cases */
export function errText(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e);
  const map: [RegExp, string][] = [
    [/invalid login credentials/i, 'Email o contraseña incorrectos.'],
    [/user already registered/i, 'Ya existe una cuenta con ese email.'],
    [/password should be at least/i, 'La contraseña debe tener al menos 6 caracteres.'],
    [/email not confirmed/i, 'Confirmá tu email antes de entrar.'],
    [/invalid or expired invite/i, 'El código no es válido o ya venció.'],
    [/cannot accept your own invite/i, 'No podés usar tu propio código.'],
    [/failed to fetch|network/i, 'Sin conexión. Probá de nuevo.'],
  ];
  return map.find(([r]) => r.test(m))?.[1] ?? m;
}

export function AuthScreen({ db, title, subtitle }: { db: DB; title: string; subtitle: string }) {
  const [mode, setMode] = useState<'in' | 'up' | 'link'>('in');
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [name, setName] = useState('');
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [err, setErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(''); setMsg('');
    try {
      if (mode === 'in') {
        const { error } = await db.auth.signInWithPassword({ email, password: pw });
        if (error) throw error;
      } else if (mode === 'up') {
        const { data, error } = await db.auth.signUp({ email, password: pw, options: { data: { full_name: name.trim() } } });
        if (error) throw error;
        if (!data.session) setMsg('Te mandamos un email para confirmar la cuenta.');
      } else {
        const { error } = await db.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
        if (error) throw error;
        setMsg('Revisá tu email: te mandamos un enlace para entrar.');
      }
    } catch (x) { setErr(errText(x)); }
    setBusy(false);
  }

  return (
    <main className="auth">
      <form className="stack" onSubmit={submit}>
        <div className="stack" style={{ gap: 4 }}><h1>{title}</h1><p className="muted">{subtitle}</p></div>
        <div className="seg" role="tablist">
          {([['in', 'Entrar'], ['up', 'Crear cuenta'], ['link', 'Enlace']] as const).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={mode === k} className={mode === k ? 'on' : ''} onClick={() => { setMode(k); setErr(''); setMsg(''); }}>{l}</button>
          ))}
        </div>
        {mode === 'up' && <label className="lbl">Nombre<input className="field" value={name} onChange={e => setName(e.target.value)} autoComplete="name" required /></label>}
        <label className="lbl">Email<input className="field" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required /></label>
        {mode !== 'link' && <label className="lbl">Contraseña<input className="field" type="password" value={pw} onChange={e => setPw(e.target.value)} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} minLength={6} required /></label>}
        {err && <p className="err" role="alert">{err}</p>}
        {msg && <p className="info" role="status">{msg}</p>}
        <button className="btn pri block" disabled={busy}>{mode === 'in' ? 'Entrar' : mode === 'up' ? 'Crear cuenta' : 'Enviar enlace'}</button>
      </form>
    </main>
  );
}
