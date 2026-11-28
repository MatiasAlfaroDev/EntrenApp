import { useCallback, useEffect, useState } from 'react';
import { errText, Icon, Sheet, Skeleton } from '@entrenapp/ui/kit';
import { db, dShort, go } from './db';
import type { Org } from './App';
import { TemplatesSheet } from './Templates';

export const SPORTS: Record<string, string> = {
  gym: 'Gimnasio', powerlifting: 'Powerlifting', running: 'Running', football: 'Fútbol', hyrox: 'Hyrox', other: 'Otro',
};
type Row = { id: string; name: string; sport: string | null; weeks: number; updated_at: string };

export function Programs({ org }: { org: Org }) {
  const [list, setList] = useState<Row[] | null>(null), [err, setErr] = useState(''), [creating, setCreating] = useState(false), [tpl, setTpl] = useState(false);
  const load = useCallback(() => {
    db.from('programs').select('id,name,sport,weeks,updated_at').eq('org_id', org.id).is('athlete_id', null)
      .neq('status', 'archived').order('updated_at', { ascending: false })
      .then(({ data, error }) => { setErr(error ? errText(error) : ''); if (data) setList(data); });
  }, [org.id]);
  useEffect(load, [load]);

  return (
    <>
      <div className="head">
        <h1>Programas</h1>
        <div className="row">
          <button className="btn outline" onClick={() => setTpl(true)}><Icon n="stack" />Plantillas de ejemplo</button>
          <button className="btn pri" onClick={() => setCreating(true)}><Icon n="plus" />Nuevo programa</button>
        </div>
      </div>
      {err && <p className="info err" role="alert">No se pudieron cargar los programas: {err} <button className="btn sm" onClick={load}>Reintentar</button></p>}
      {!list && !err && <Skeleton rows={3} h={44} />}
      {list && !list.length && <div className="card empty"><Icon n="calendar-blank" /><p>Todavía no hay programas.</p><p>Armá una plantilla y asignala a tus atletas.</p></div>}
      {list && list.length > 0 && (
        <table className="tbl">
          <thead><tr><th>Programa</th><th>Deporte</th><th>Semanas</th><th>Editado</th><th /></tr></thead>
          <tbody>
            {list.map(p => (
              <tr key={p.id} className="link" onClick={() => go('programas/' + p.id)}>
                <td><b>{p.name}</b></td>
                <td className="muted">{p.sport ? SPORTS[p.sport] : ''}</td>
                <td className="num">{p.weeks}</td>
                <td className="muted">{dShort(p.updated_at)}</td>
                <td style={{ textAlign: 'right' }}><Icon n="caret-right" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {creating && <NewProgram org={org} onClose={() => setCreating(false)} />}
      {tpl && <TemplatesSheet org={org} onClose={() => setTpl(false)} />}
    </>
  );
}

function NewProgram({ org, onClose }: { org: Org; onClose: () => void }) {
  const [name, setName] = useState(''), [sport, setSport] = useState('gym'), [weeks, setWeeks] = useState('4'), [err, setErr] = useState('');
  return (
    <Sheet title="Nuevo programa" onClose={onClose}>
      <form className="stack" onSubmit={async e => {
        e.preventDefault();
        const { data, error } = await db.from('programs')
          .insert({ org_id: org.id, name: name.trim(), sport, weeks: Math.min(104, Math.max(1, Number(weeks) || 1)) })
          .select('id').single();
        if (error) setErr(errText(error)); else go('programas/' + data.id);
      }}>
        <label className="lbl">Nombre<input className="field" value={name} onChange={e => setName(e.target.value)} required maxLength={120} autoFocus /></label>
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <label className="lbl" style={{ flex: 1 }}>Deporte
            <select className="field" value={sport} onChange={e => setSport(e.target.value)}>
              {Object.entries(SPORTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <label className="lbl" style={{ width: 110 }}>Semanas<input className="field num" inputMode="numeric" value={weeks} onChange={e => setWeeks(e.target.value)} /></label>
        </div>
        {err && <p className="err">{err}</p>}
        <div className="actions"><button className="btn pri" disabled={!name.trim()}>Crear programa</button></div>
      </form>
    </Sheet>
  );
}
