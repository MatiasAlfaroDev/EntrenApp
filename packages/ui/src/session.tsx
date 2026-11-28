// A finished or in-progress session with its sets and comment thread. Used by both apps.

import { useState } from 'react';
import { fmtSet, newRecords, type LoggedSet, type RecordKind, type SetValues } from '@entrenapp/core';
import { Icon } from './kit';

export type SessionSet = SetValues & { id: string; exercise_id: string; set_no: number; kind?: string; completed_at: string | null; exercises?: { name: string } | null };
export type SessionComment = { id: string; body: string; created_at: string; author_id: string; author?: { full_name: string | null } | null };
export type SessionData = {
  id: string; name: string; started_at: string | null; duration_s: number | null; status: string;
  set_logs: SessionSet[]; comments?: SessionComment[];
};

/** Columns to select for a SessionData, nested under sessions */
export const SESSION_SELECT =
  'id,name,started_at,duration_s,status,' +
  'set_logs(id,exercise_id,set_no,kind,load_kg,reps,rir,rpe,duration_s,distance_m,speed_ms,heart_rate_avg,height_cm,calories,rounds,side,extra,completed_at,exercises(name)),' +
  'comments(id,body,created_at,author_id,author:profiles(full_name))';

const PR_LABEL: [RecordKind, string][] = [
  ['e1rm', 'Récord 1RM'], ['max_load', 'Récord de peso'], ['fastest', 'Récord de tiempo'],
  ['max_height', 'Récord de altura'], ['longest', 'Récord de duración'], ['max_reps', 'Récord de reps'],
];

/** Sets that beat everything before them among these sessions, with the label to show */
export function prLabels(sessions: SessionData[]): Map<string, string> {
  const out = new Map<string, string>(), seen = new Map<string, LoggedSet[]>();
  for (const s of [...sessions].sort((a, b) => (a.started_at ?? '').localeCompare(b.started_at ?? ''))) {
    const byEx = new Map<string, LoggedSet[]>();
    for (const x of s.set_logs) byEx.set(x.exercise_id, [...(byEx.get(x.exercise_id) ?? []), x as LoggedSet]);
    for (const [ex, fresh] of byEx) {
      const hist = seen.get(ex) ?? [];
      for (const [id, kinds] of newRecords(hist, fresh.sort((a, b) => (a as SessionSet).set_no - (b as SessionSet).set_no))) {
        const label = PR_LABEL.find(([k]) => kinds.includes(k))?.[1];
        if (label) out.set(id, label);
      }
      seen.set(ex, [...hist, ...fresh]);
    }
  }
  return out;
}

const dShort = (t: string) => new Date(t).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' });
const hm = (t: string) => new Date(t).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });

/** One day: a summary row that opens to show the sets and the comment thread */
export function SessionCard({ s, me, onComment, badge }: {
  s: SessionData; me: string;
  onComment?: (body: string) => Promise<void>;
  badge?: (set: SessionSet) => string | null;   // e.g. a PR label
}) {
  const live = s.status === 'in_progress';
  const [open, setOpen] = useState(live), [text, setText] = useState(''), [busy, setBusy] = useState(false);
  const groups = new Map<string, SessionSet[]>();
  for (const x of [...s.set_logs].filter(x => x.completed_at).sort((a, b) => a.set_no - b.set_no))
    groups.set(x.exercise_id, [...(groups.get(x.exercise_id) ?? []), x]);
  const comments = [...(s.comments ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const names = [...groups.values()].map(g => g[0]?.exercises?.name ?? 'Ejercicio');
  const nSets = [...groups.values()].reduce((n, g) => n + g.length, 0);
  const prs = badge ? [...groups.values()].flat().filter(x => badge(x)).length : 0;

  return (
    <article className={'card sess' + (open ? ' open' : '')}>
      <button className="sess-h" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="stack" style={{ gap: 2, minWidth: 0 }}>
          <span className="muted" style={{ fontSize: 13 }}>{s.started_at && dShort(s.started_at)}</span>
          <b>{s.name}</b>
          <span className="muted sess-ex">{names.length ? names.slice(0, 3).join(', ') + (names.length > 3 ? ` y ${names.length - 3} más` : '') : 'Sin series registradas'}</span>
          <span className="row" style={{ gap: 6, marginTop: 4 }}>
            {live && <span className="chip on">En curso</span>}
            <span className="chip">{nSets} {nSets === 1 ? 'serie' : 'series'}</span>
            {!!s.duration_s && <span className="chip">{s.duration_s < 60 ? "menos de 1 min" : `${Math.round(s.duration_s / 60)} min`}</span>}
            {prs > 0 && <span className="chip on"><Icon n="trophy" fill />{prs}</span>}
            {comments.length > 0 && <span className="chip"><Icon n="chat-circle" />{comments.length}</span>}
          </span>
        </span>
        <Icon n="caret-down" />
      </button>
      {open && <div className="stack sess-body" style={{ gap: 8 }}>
        {[...groups].map(([exId, sets]) => (
          <div key={exId} className="hx">
            <b>{sets[0]?.exercises?.name ?? 'Ejercicio'}</b>
            {sets.map(x => {
              const b = badge?.(x);
              return <span key={x.id} className="num muted">{fmtSet(x)}{b && <> <span className="chip on">{b}</span></>}</span>;
            })}
          </div>
        ))}
        {comments.map(c => (
          <div key={c.id} className={'cm' + (c.author_id === me ? ' me' : '')}>
            <b>{c.author_id === me ? 'Vos' : c.author?.full_name ?? 'Entrenador'}</b> <span className="muted">{hm(c.created_at)}</span>
            <p>{c.body}</p>
          </div>
        ))}
        {onComment && <form className="row" onSubmit={async e => {
          e.preventDefault(); if (!text.trim()) return;
          setBusy(true); await onComment(text.trim()); setText(''); setBusy(false);
        }}>
          <input className="field" style={{ flex: 1 }} value={text} onChange={e => setText(e.target.value)} placeholder="Escribí un comentario" aria-label="Comentario" maxLength={2000} />
          <button className="btn pri" disabled={busy || !text.trim()}>Enviar</button>
        </form>}
      </div>}
    </article>
  );
}
