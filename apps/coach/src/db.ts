import { useEffect, useState } from 'react';
import { makeClient } from '@entrenapp/core';

export const db = makeClient(import.meta.env.DEV, 'entreno-coach');

// ponytail: set the hosted athlete URL when the PWA is deployed; invite links point here
export const ATHLETE_URL = import.meta.env.DEV ? 'http://localhost:5173' : 'https://matiasalfarodev.github.io/EntrenApp/app/';

/** "#/atletas/abc" → ['atletas', 'abc'] */
export function useRoute() {
  const read = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const [r, setR] = useState(read);
  useEffect(() => { const f = () => setR(read()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return r;
}
export const go = (path: string) => { location.hash = '#/' + path; };

// A bare YYYY-MM-DD is a calendar date, not UTC midnight (which is the previous evening in Uruguay)
const asDate = (t: string) => new Date(/^\d{4}-\d{2}-\d{2}$/.test(t) ? t + 'T00:00:00' : t);
export const dShort = (t: string) => asDate(t).toLocaleDateString('es', { day: 'numeric', month: 'short' });
export const ago = (t: string) => {
  const d = Math.floor((Date.now() - Date.parse(t)) / 864e5);
  return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`;
};
