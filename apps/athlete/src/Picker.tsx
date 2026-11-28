import { useState } from 'react';
import { METRIC_LABEL, METRICS, type Metric } from '@entrenapp/core';
import { Icon, Sheet } from '@entrenapp/ui/kit';
import { addLocalExercise, useExercises } from './data';
import { write } from './sync';

export const CATEGORIES: Record<string, string> = {
  gym: 'Gimnasio', cardio: 'Cardio', hyrox: 'Hyrox', football: 'Fútbol', speed: 'Velocidad',
  mobility: 'Movilidad', sport: 'Deporte', other: 'Otro',
};
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function Picker({ uid, onPick, onClose }: { uid: string; onPick: (id: string) => void; onClose: () => void }) {
  const all = useExercises();
  const [q, setQ] = useState(''), [cat, setCat] = useState(''), [creating, setCreating] = useState(false);
  const list = all.filter(e => (!cat || e.category === cat) && norm(e.name).includes(norm(q)));

  if (creating) return <CreateExercise uid={uid} initialName={q} onClose={() => setCreating(false)} onCreated={onPick} />;
  return (
    <Sheet title="Añadir ejercicio" onClose={onClose}>
      <input className="field" type="search" placeholder="Buscar" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar ejercicio" autoFocus />
      <div className="chips">
        <button className={'chip' + (!cat ? ' on' : '')} onClick={() => setCat('')}>Todos</button>
        {Object.entries(CATEGORIES).filter(([k]) => all.some(e => e.category === k)).map(([k, l]) =>
          <button key={k} className={'chip' + (cat === k ? ' on' : '')} onClick={() => setCat(cat === k ? '' : k)}>{l}</button>)}
      </div>
      <div className="grp">
        {list.map(e => (
          <button key={e.id} className="item" onClick={() => onPick(e.id)}>
            <span>{e.name}</span><span className="muted">{e.owner_id ? 'Propio' : CATEGORIES[e.category]}</span>
          </button>
        ))}
        {!list.length && <p className="item muted">Sin resultados</p>}
      </div>
      <button className="btn" onClick={() => setCreating(true)}><Icon n="plus" />Crear ejercicio</button>
    </Sheet>
  );
}

function CreateExercise({ uid, initialName, onClose, onCreated }: { uid: string; initialName: string; onClose: () => void; onCreated: (id: string) => void }) {
  const [name, setName] = useState(initialName), [cat, setCat] = useState('gym');
  const [metrics, setMetrics] = useState<Metric[]>(['load', 'reps', 'rir']);
  const toggle = (m: Metric) => setMetrics(ms => ms.includes(m) ? ms.filter(x => x !== m) : ms.length < 6 ? [...ms, m] : ms);

  function save(e: React.FormEvent) {
    e.preventDefault();
    const row = { id: crypto.randomUUID(), owner_id: uid, name: name.trim(), category: cat, metrics };
    addLocalExercise({ ...row, org_id: null, video_url: null });
    write('upsert', 'exercises', row);
    onCreated(row.id);
  }

  return (
    <Sheet title="Nuevo ejercicio" onClose={onClose}>
      <form className="stack" onSubmit={save}>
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
        <button className="btn pri" disabled={!name.trim() || !metrics.length}>Crear y añadir</button>
      </form>
    </Sheet>
  );
}
