import { useCallback, useEffect, useState } from 'react';
import { METRIC_LABEL, type Metric, type Tables } from '@entrenapp/core';
import { errText, Icon, Sheet, Skeleton } from '@entrenapp/ui/kit';
import { CATEGORIES, ExerciseForm, norm, type ExerciseFields } from '@entrenapp/ui/exercise';
import { db } from './db';
import type { Org } from './App';

export type Ex = Pick<Tables<'exercises'>, 'id' | 'name' | 'category' | 'org_id' | 'video_url' | 'instructions' | 'archived'> & { metrics: Metric[] };

/** Global library + this org's exercises (athletes' private ones are left out) */
export function useLibrary(orgId: string) {
  const [list, setList] = useState<Ex[] | null>(null), [error, setError] = useState('');
  const load = useCallback(() => {
    db.from('exercises').select('id,name,category,metrics,org_id,video_url,instructions,archived')
      .is('owner_id', null).or(`org_id.is.null,org_id.eq.${orgId}`).order('name')
      .then(({ data, error }) => { setError(error ? errText(error) : ''); if (data) setList(data as Ex[]); });
  }, [orgId]);
  useEffect(load, [load]);
  return { list, error, reload: load };
}

export function Exercises({ org }: { org: Org }) {
  const { list, error, reload } = useLibrary(org.id);
  const [q, setQ] = useState(''), [cat, setCat] = useState(''), [mine, setMine] = useState(false), [archived, setArchived] = useState(false);
  const [edit, setEdit] = useState<Ex | 'new' | null>(null), [err, setErr] = useState('');

  const shown = (list ?? []).filter(e => (!cat || e.category === cat) && (!mine || e.org_id) && e.archived === archived && norm(e.name).includes(norm(q)));

  async function save(f: ExerciseFields) {
    setErr('');
    const { error } = edit === 'new'
      ? await db.from('exercises').insert({ ...f, org_id: org.id })
      : await db.from('exercises').update(f).eq('id', (edit as Ex).id);
    if (error) { setErr(errText(error)); return; }
    setEdit(null); reload();
  }
  async function setArchivedFlag(e: Ex, v: boolean) {
    await db.from('exercises').update({ archived: v }).eq('id', e.id);
    setEdit(null); reload();
  }

  return (
    <>
      <div className="head">
        <h1>Ejercicios</h1>
        <button className="btn pri" onClick={() => setEdit('new')}><Icon n="plus" />Nuevo ejercicio</button>
      </div>
      <div className="row">
        <input className="field" style={{ maxWidth: 280 }} type="search" placeholder="Buscar" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar ejercicio" />
        <div className="chips">
          <button className={'chip' + (!cat ? ' on' : '')} onClick={() => setCat('')}>Todas</button>
          {Object.entries(CATEGORIES).map(([k, l]) => <button key={k} className={'chip' + (cat === k ? ' on' : '')} onClick={() => setCat(cat === k ? '' : k)}>{l}</button>)}
        </div>
        <label className="row muted" style={{ fontSize: 14 }}><input type="checkbox" checked={mine} onChange={e => setMine(e.target.checked)} />Solo los míos</label>
        <label className="row muted" style={{ fontSize: 14 }}><input type="checkbox" checked={archived} onChange={e => setArchived(e.target.checked)} />Archivados</label>
      </div>
      {error && <p className="info err" role="alert">No se pudo cargar la biblioteca: {error} <button className="btn sm" onClick={reload}>Reintentar</button></p>}
      {!list && !error && <Skeleton rows={6} h={44} />}
      {list && <table className="tbl">
        <thead><tr><th>Ejercicio</th><th>Categoría</th><th>Registra</th><th>Origen</th><th /></tr></thead>
        <tbody>
          {shown.map(e => (
            <tr key={e.id} className={e.org_id ? 'link' : ''} onClick={() => e.org_id && setEdit(e)}>
              <td><b>{e.name}</b> {e.video_url && <Icon n="play-circle" label="Tiene video" />}</td>
              <td className="muted">{CATEGORIES[e.category]}</td>
              <td className="muted">{e.metrics.map(m => METRIC_LABEL[m].label).join(', ')}</td>
              <td>{e.org_id ? <span className="chip on">{org.name}</span> : <span className="muted">Global</span>}</td>
              <td style={{ textAlign: 'right' }}>{e.org_id && <Icon n="pencil-simple" />}</td>
            </tr>
          ))}
          {list && !shown.length && <tr><td colSpan={5} className="muted">Sin resultados</td></tr>}
        </tbody>
      </table>}
      {edit && (
        <Sheet title={edit === 'new' ? 'Nuevo ejercicio' : 'Editar ejercicio'} onClose={() => setEdit(null)}>
          <ExerciseForm full initial={edit === 'new' ? { name: q } : edit} submitLabel="Guardar" onSubmit={save} />
          {err && <p className="err">{err}</p>}
          {edit !== 'new' && <div className="actions start"><button className={edit.archived ? 'btn outline' : 'btn danger'} onClick={() => setArchivedFlag(edit, !edit.archived)}>
            <Icon n={edit.archived ? 'arrow-counter-clockwise' : 'archive'} />{edit.archived ? 'Restaurar' : 'Archivar'}</button></div>}
        </Sheet>
      )}
    </>
  );
}
