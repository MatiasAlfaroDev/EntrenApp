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
const dLong = (t: string) => new Date(t).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
const hm = (t: string) => new Date(t).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
const mins = (sec: number) => sec < 60 ? 'menos de 1 min' : `${Math.round(sec / 60)} min`;

function groupSets(s: SessionData) {
  const groups = new Map<string, SessionSet[]>();
  for (const x of [...s.set_logs].filter(x => x.completed_at).sort((a, b) => a.set_no - b.set_no))
    groups.set(x.exercise_id, [...(groups.get(x.exercise_id) ?? []), x]);
  return groups;
}

/** One day in a list: what it was at a glance. Opens the session's own screen. */
export function SessionRow({ s, onOpen, prs = 0 }: { s: SessionData; onOpen: () => void; prs?: number }) {
  const groups = groupSets(s);
  const names = [...groups.values()].map(g => g[0]?.exercises?.name ?? 'Ejercicio');
  const nSets = [...groups.values()].reduce((n, g) => n + g.length, 0);
  const nComments = s.comments?.length ?? 0;
  return (
    <button className="card sess-row" onClick={onOpen}>
      <span className="stack" style={{ gap: 2, minWidth: 0 }}>
        <span className="muted" style={{ fontSize: 13 }}>{s.started_at && dShort(s.started_at)}</span>
        <b>{s.name}</b>
        <span className="muted sess-ex">{names.length ? names.slice(0, 3).join(', ') + (names.length > 3 ? ` y ${names.length - 3} más` : '') : 'Sin series registradas'}</span>
        <span className="row" style={{ gap: 6, marginTop: 4 }}>
          {s.status === 'in_progress' && <span className="chip on">En curso</span>}
          <span className="chip">{nSets} {nSets === 1 ? 'serie' : 'series'}</span>
          {!!s.duration_s && <span className="chip">{mins(s.duration_s)}</span>}
          {prs > 0 && <span className="chip on"><Icon n="trophy" fill />{prs}</span>}
          {nComments > 0 && <span className="chip"><Icon n="chat-circle" />{nComments}</span>}
        </span>
      </span>
      <Icon n="caret-right" />
    </button>
  );
}

/** A session's own screen: every set, records, and the conversation with the coach */
export function SessionDetail({ s, me, onBack, backLabel, onComment, badge }: {
  s: SessionData; me: string; onBack: () => void; backLabel: string;
  onComment?: (body: string) => Promise<void>;
  badge?: (set: SessionSet) => string | null;
}) {
  const [text, setText] = useState(''), [busy, setBusy] = useState(false);
  const groups = groupSets(s);
  const nSets = [...groups.values()].reduce((n, g) => n + g.length, 0);
  const comments = [...(s.comments ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="stack" style={{ gap: 4 }}>
        <button className="back" onClick={onBack}><Icon n="caret-left" />{backLabel}</button>
        <h1>{s.name}</h1>
        <p className="muted">{s.started_at && dLong(s.started_at)}{s.started_at && `, ${hm(s.started_at)}`}</p>
        <div className="row" style={{ gap: 6, marginTop: 4 }}>
          {s.status === 'in_progress' && <span className="chip on">En curso</span>}
          <span className="chip">{nSets} {nSets === 1 ? 'serie' : 'series'}</span>
          {!!s.duration_s && <span className="chip">{mins(s.duration_s)}</span>}
        </div>
      </div>
      {!groups.size && <p className="muted">Sin series registradas.</p>}
      {[...groups].map(([exId, sets]) => (
        <section key={exId} className="stack" style={{ gap: 6 }}>
          <h3>{sets[0]?.exercises?.name ?? 'Ejercicio'}</h3>
          <div className="grp">
            {sets.map((x, i) => {
              const b = badge?.(x);
              return <div key={x.id} className="item"><span className="muted num" style={{ flex: '0 0 20px' }}>{i + 1}</span>
                <span className="num" style={{ flex: 1 }}>{fmtSet(x)}</span>{b && <span className="chip on"><Icon n="trophy" fill />{b}</span>}</div>;
            })}
          </div>
        </section>
      ))}
      <section className="stack" style={{ gap: 8 }}>
        <h3>Comentarios</h3>
        {!comments.length && <p className="muted" style={{ fontSize: 14 }}>Todavía no hay comentarios.</p>}
        {comments.map(c => (
          <div key={c.id} className={'cm' + (c.author_id === me ? ' me' : '')}>
            <b>{c.author_id === me ? 'Vos' : c.author?.full_name ?? 'Entrenador'}</b> <span className="muted">{hm(c.created_at)}</span>
            <p>{c.body}</p>
          </div>
        ))}
        {onComment && <form className="row" style={{ flexWrap: 'nowrap' }} onSubmit={async e => {
          e.preventDefault(); if (!text.trim()) return;
          setBusy(true); await onComment(text.trim()); setText(''); setBusy(false);
        }}>
          <input className="field" style={{ flex: 1 }} value={text} onChange={e => setText(e.target.value)} placeholder="Escribí un comentario" aria-label="Comentario" maxLength={2000} />
          <button className="btn pri" disabled={busy || !text.trim()}>Enviar</button>
        </form>}
      </section>
    </div>
  );
}
