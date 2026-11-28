import { useState } from 'react';
import { Icon, Sheet } from '@entrenapp/ui/kit';
import { CATEGORIES, ExerciseForm, norm } from '@entrenapp/ui/exercise';
import { addLocalExercise, useExercises } from './data';
import { write } from './sync';

export function Picker({ uid, onPick, onClose }: { uid: string; onPick: (id: string) => void; onClose: () => void }) {
  const all = useExercises();
  const [q, setQ] = useState(''), [cat, setCat] = useState(''), [creating, setCreating] = useState(false);
  const list = all.filter(e => (!cat || e.category === cat) && norm(e.name).includes(norm(q)));

  if (creating) return (
    <Sheet title="Nuevo ejercicio" onClose={() => setCreating(false)}>
      <ExerciseForm initial={{ name: q }} submitLabel="Crear y añadir" onSubmit={f => {
        const row = { id: crypto.randomUUID(), owner_id: uid, name: f.name, category: f.category, metrics: f.metrics };
        addLocalExercise({ ...row, org_id: null, video_url: null });
        write('upsert', 'exercises', row);
        onPick(row.id);
      }} />
    </Sheet>
  );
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
            <span>{e.name}</span><span className="muted">{e.owner_id ? 'Propio' : e.org_id ? 'Entrenador' : CATEGORIES[e.category]}</span>
          </button>
        ))}
        {!list.length && <p className="item muted">Sin resultados</p>}
      </div>
      <button className="btn outline" onClick={() => setCreating(true)}><Icon n="plus" />Crear ejercicio</button>
    </Sheet>
  );
}
