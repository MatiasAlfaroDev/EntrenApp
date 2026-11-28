// Exercise form shared by the athlete (private exercises) and the coach (org library).

import { useState } from 'react';
import { METRIC_LABEL, METRICS, type Metric } from '@entrenapp/core';

export const CATEGORIES: Record<string, string> = {
  gym: 'Gimnasio', cardio: 'Cardio', hyrox: 'Hyrox', football: 'Fútbol', speed: 'Velocidad',
  mobility: 'Movilidad', sport: 'Deporte', other: 'Otro',
};
export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export type ExerciseFields = { name: string; category: string; metrics: Metric[]; video_url: string | null; instructions: string | null };

export function ExerciseForm({ initial, full, submitLabel, onSubmit }: {
  initial?: Partial<ExerciseFields>; full?: boolean; submitLabel: string;
  onSubmit: (f: ExerciseFields) => void | Promise<void>;
}) {
  const [name, setName] = useState(initial?.name ?? ''), [cat, setCat] = useState(initial?.category ?? 'gym');
  const [metrics, setMetrics] = useState<Metric[]>(initial?.metrics ?? ['load', 'reps', 'rir']);
  const [video, setVideo] = useState(initial?.video_url ?? ''), [instr, setInstr] = useState(initial?.instructions ?? '');
  const [busy, setBusy] = useState(false);
  const toggle = (m: Metric) => setMetrics(ms => ms.includes(m) ? ms.filter(x => x !== m) : ms.length < 6 ? [...ms, m] : ms);
  const videoOk = !video.trim() || /^https:\/\//.test(video.trim());

  return (
    <form className="stack" onSubmit={async e => {
      e.preventDefault(); setBusy(true);
      await onSubmit({ name: name.trim(), category: cat, metrics, video_url: video.trim() || null, instructions: instr.trim() || null });
      setBusy(false);
    }}>
      <label className="lbl">Nombre<input className="field" value={name} onChange={e => setName(e.target.value)} required maxLength={120} autoFocus /></label>
      <label className="lbl">Categoría
        <select className="field" value={cat} onChange={e => setCat(e.target.value)}>
          {Object.entries(CATEGORIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </label>
      <fieldset className="lbl" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ marginBottom: 6 }}>Qué registra (hasta 6)</legend>
        <div className="chips">
          {METRICS.map(m => <button type="button" key={m} className={'chip' + (metrics.includes(m) ? ' on' : '')} aria-pressed={metrics.includes(m)} onClick={() => toggle(m)}>{METRIC_LABEL[m].label}</button>)}
        </div>
      </fieldset>
      {full && <>
        <label className="lbl">Video (enlace https)<input className="field" type="url" value={video} onChange={e => setVideo(e.target.value)} placeholder="https://youtube.com/…" /></label>
        {!videoOk && <p className="err">El enlace tiene que empezar con https://</p>}
        <label className="lbl">Instrucciones<textarea className="field" value={instr} onChange={e => setInstr(e.target.value)} maxLength={4000} /></label>
      </>}
      <div className="actions"><button className="btn pri" disabled={busy || !name.trim() || !metrics.length || !videoOk}>{submitLabel}</button></div>
    </form>
  );
}
