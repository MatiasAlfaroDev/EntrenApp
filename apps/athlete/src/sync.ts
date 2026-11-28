// Wires the core outbox to IndexedDB and Supabase, and retries with backoff while offline.

import { useEffect, useState } from 'react';
import { createOutbox, type Op, type OutboxStore, type SendResult } from '@entrenapp/core';
import { db } from './db';

function idb(): Promise<IDBDatabase> {
  return new Promise((ok, ko) => {
    const r = indexedDB.open('entreno', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('outbox', { keyPath: 'seq' });
      r.result.createObjectStore('failed', { keyPath: 'seq' });
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
}
const conn = idb();

function tx<T>(store: 'outbox' | 'failed', mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  return conn.then(d => new Promise<T>((ok, ko) => {
    const t = d.transaction(store, mode), req = fn(t.objectStore(store));
    t.oncomplete = () => ok(req ? req.result : (undefined as T));
    t.onerror = () => ko(t.error);
  }));
}

const idbStore: OutboxStore = {
  list: () => tx<Op[]>('outbox', 'readonly', s => s.getAll()),
  put: op => tx('outbox', 'readwrite', s => { s.put(op); }),
  remove: seq => tx('outbox', 'readwrite', s => { s.delete(seq); }),
  fail: async op => {
    await tx('failed', 'readwrite', s => { s.put(op); });
    await tx('outbox', 'readwrite', s => { s.delete(op.seq); });
  },
  failed: () => tx<Op[]>('failed', 'readonly', s => s.getAll()),
};

type Table = 'sessions' | 'set_logs' | 'exercises';

async function send(op: Op): Promise<SendResult> {
  if (!navigator.onLine) return 'retry';
  if (!(await db.auth.getSession()).data.session) return 'retry';   // never fail a write for lack of a session
  const t = db.from(op.table as Table);
  const { error, status } = op.kind === 'delete'
    ? await t.delete().eq('id', op.row.id)
    : await t.upsert(op.row as never);
  if (!error) return 'ok';
  console.warn('[sync]', op.table, status, error.message);
  return !status || status >= 500 || [401, 408, 429].includes(status) ? 'retry' : 'fail';
}

const listeners = new Set<() => void>();
export const outbox = createOutbox(idbStore, send, () => listeners.forEach(l => l()));

// Retry with backoff: 2 s, 4 s ... capped at 1 min; immediately when the network comes back
let timer = 0, delay = 2000;
export async function sync() {
  clearTimeout(timer);
  const res = await outbox.flush();
  if (res === 'retry') { timer = window.setTimeout(sync, delay); delay = Math.min(delay * 2, 60000); }
  else delay = 2000;
}
addEventListener('online', sync);
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && sync());
sync();

/** Queues a write and tries to send it right away */
export async function write(kind: Op['kind'], table: Table, row: Op['row']) {
  await outbox.enqueue({ kind, table, row });
  sync();
}

export function useSyncState() {
  const [s, setS] = useState({ pending: 0, failed: 0, online: navigator.onLine });
  useEffect(() => {
    const read = async () => setS({ pending: await outbox.pending(), failed: (await outbox.failed()).length, online: navigator.onLine });
    listeners.add(read); read();
    addEventListener('online', read); addEventListener('offline', read);
    return () => { listeners.delete(read); removeEventListener('online', read); removeEventListener('offline', read); };
  }, []);
  return s;
}
