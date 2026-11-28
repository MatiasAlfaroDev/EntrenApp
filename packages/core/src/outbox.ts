// Offline-first writes. Every write lands in a durable queue first and is sent in order when the
// network allows. Rows carry client-generated ids and are sent as upserts, so resending is safe.

export type Op = { seq: number; kind: 'upsert' | 'delete'; table: string; row: { id: string } & Record<string, unknown> };

/** ok: done. retry: try again later (offline, 5xx). fail: will never succeed (bad data, RLS). */
export type SendResult = 'ok' | 'retry' | 'fail';

/** Durable storage behind the queue: IndexedDB in the app, memory in tests. */
export interface OutboxStore {
  list(): Promise<Op[]>;              // pending ops, any order
  put(op: Op): Promise<void>;         // insert or replace by seq
  remove(seq: number): Promise<void>;
  fail(op: Op): Promise<void>;        // move aside; kept so nothing is silently lost
  failed(): Promise<Op[]>;
}

export function memoryStore(): OutboxStore {
  const ops = new Map<number, Op>(), dead: Op[] = [];
  return {
    list: async () => [...ops.values()],
    put: async op => { ops.set(op.seq, structuredClone(op)); },
    remove: async seq => { ops.delete(seq); },
    fail: async op => { ops.delete(op.seq); dead.push(op); },
    failed: async () => [...dead],
  };
}

export function createOutbox(store: OutboxStore, send: (op: Op) => Promise<SendResult>, onChange?: () => void) {
  let lastSeq = 0, inflight = -1;
  let running: Promise<SendResult> | null = null;
  const sorted = async () => (await store.list()).sort((a, b) => a.seq - b.seq);

  async function enqueue(op: Omit<Op, 'seq'>) {
    const ops = await sorted();
    lastSeq = Math.max(lastSeq, Date.now(), ...ops.map(o => o.seq + 1));
    // Replace the row's latest queued upsert in place, unless it is being sent right now
    const prev = ops.findLast(o => o.table === op.table && o.row.id === op.row.id);
    if (op.kind === 'upsert' && prev?.kind === 'upsert' && prev.seq !== inflight) {
      await store.put({ ...prev, row: { ...prev.row, ...op.row } });
    } else {
      await store.put({ ...op, seq: lastSeq++ });
    }
    onChange?.();
  }

  async function drain(): Promise<SendResult> {
    for (let ops = await sorted(); ops.length; ops = await sorted()) {
      for (const op of ops) {
        inflight = op.seq;
        const res = await send(op).catch((): SendResult => 'retry');
        inflight = -1;
        if (res === 'retry') return 'retry';
        // The row may have been updated while it was in flight: only drop what was sent
        const now = (await store.list()).find(o => o.seq === op.seq);
        if (res === 'fail') await store.fail(op);
        else if (now && JSON.stringify(now.row) !== JSON.stringify(op.row)) continue;
        else await store.remove(op.seq);
        onChange?.();
      }
    }
    return 'ok';
  }

  /** Sends everything it can. Concurrent calls share one run. */
  function flush() {
    running ??= drain().finally(() => { running = null; onChange?.(); });
    return running;
  }

  return {
    enqueue,
    flush,
    pending: async () => (await store.list()).length,
    failed: () => store.failed(),
  };
}
export type Outbox = ReturnType<typeof createOutbox>;
