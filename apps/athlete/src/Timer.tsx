// Rest timer bar and interval runner. Both count from wall-clock timestamps, so a backgrounded or
// throttled tab still shows the right time when it comes back.

import { useEffect, useRef, useState } from 'react';
import { intervalPhase } from '@entrenapp/core';
import { Icon } from '@entrenapp/ui/kit';

export type Rest = { end: number; total: number; label: string };

const mmss = (s: number) => `${s < 0 ? '+' : ''}${Math.floor(Math.abs(s) / 60)}:${String(Math.abs(s) % 60).padStart(2, '0')}`;
const buzz = () => { try { navigator.vibrate?.([200, 100, 200]); } catch { /* unsupported */ } };

function useTick(on: boolean) {
  const [, set] = useState(0);
  useEffect(() => { if (!on) return; const t = setInterval(() => set(x => x + 1), 250); return () => clearInterval(t); }, [on]);
}

export function RestBar({ rest, onChange }: { rest: Rest; onChange: (r: Rest | null) => void }) {
  useTick(true);
  const left = Math.round((rest.end - Date.now()) / 1000);
  const buzzed = useRef(false);
  useEffect(() => { buzzed.current = false; }, [rest.end]);
  if (left <= 0 && !buzzed.current) { buzzed.current = true; buzz(); }
  useEffect(() => { if (left <= -60) onChange(null); }, [left, onChange]);

  return (
    <div className={'rest' + (left <= 0 ? ' end' : '')} role="timer" aria-live="off">
      <span className="t num">{mmss(left)}</span>
      <span className="lab">{left <= 0 ? 'Descanso cumplido' : 'Descanso'}<br />{rest.label}</span>
      <button onClick={() => onChange({ ...rest, end: rest.end - 15000 })} aria-label="Restar 15 segundos">−15</button>
      <button onClick={() => onChange({ ...rest, end: rest.end + 15000, total: rest.total + 15 })} aria-label="Sumar 15 segundos">+15</button>
      <button onClick={() => onChange(null)} aria-label="Cerrar descanso"><Icon n="x" /></button>
      {left > 0 && <span className="bar" style={{ transform: `scaleX(${Math.min(1, left / rest.total)})` }} />}
    </div>
  );
}

export function IntervalRunner({ name, work, rest, rounds, onClose }: { name: string; work: number; rest: number; rounds: number; onClose: () => void }) {
  const [start] = useState(Date.now());
  useTick(true);
  const p = intervalPhase(Math.floor((Date.now() - start) / 1000), work, rest, rounds);
  const last = useRef(p.phase + p.round);
  if (last.current !== p.phase + p.round) { last.current = p.phase + p.round; buzz(); }

  return (
    <div className={'runner ' + p.phase} role="dialog" aria-modal="true" aria-label={`Intervalos de ${name}`}>
      <p className="muted">{name}</p>
      <p className="ph">{p.phase === 'work' ? 'Trabajo' : p.phase === 'rest' ? 'Pausa' : 'Terminado'}</p>
      <p className="big num">{p.phase === 'done' ? `${rounds}/${rounds}` : mmss(p.left)}</p>
      {p.phase !== 'done' && <p className="muted num">Repetición {p.round} de {rounds}</p>}
      <button className="btn outline" onClick={onClose}>{p.phase === 'done' ? 'Listo' : 'Terminar antes'}</button>
    </div>
  );
}
