import { describe, expect, it } from 'vitest';
import { createOutbox, memoryStore, type Op, type SendResult } from './outbox';

const up = (table: string, id: string, extra: Record<string, unknown> = {}): Omit<Op, 'seq'> =>
  ({ kind: 'upsert', table, row: { id, ...extra } });

function fakeSend(results: Record<string, SendResult[]> = {}) {
  const sent: string[] = [];
  const send = async (op: Op): Promise<SendResult> => {
    const key = `${op.table}:${op.row.id}`;
    sent.push(`${op.kind} ${key}${op.row.v != null ? '=' + op.row.v : ''}`);
    return results[key]?.shift() ?? 'ok';
  };
  return { sent, send };
}

describe('outbox', () => {
  it('sends queued writes in order and empties', async () => {
    const f = fakeSend(), box = createOutbox(memoryStore(), f.send);
    await box.enqueue(up('sessions', 's1'));
    await box.enqueue(up('set_logs', 'a'));
    await box.flush();
    expect(f.sent).toEqual(['upsert sessions:s1', 'upsert set_logs:a']);
    expect(await box.pending()).toBe(0);
  });

  it('stops at a retryable failure and keeps that write and every later one', async () => {
    const f = fakeSend({ 'set_logs:a': ['retry'] }), box = createOutbox(memoryStore(), f.send);
    await box.enqueue(up('sessions', 's1'));
    await box.enqueue(up('set_logs', 'a'));
    await box.enqueue(up('set_logs', 'b'));
    expect(await box.flush()).toBe('retry');
    expect(f.sent).toEqual(['upsert sessions:s1', 'upsert set_logs:a']);
    expect(await box.pending()).toBe(2);
    await box.flush();
    expect(f.sent.slice(2)).toEqual(['upsert set_logs:a', 'upsert set_logs:b']);
    expect(await box.pending()).toBe(0);
  });

  it('collapses repeated upserts of the same row into the latest, keeping its place', async () => {
    const f = fakeSend(), box = createOutbox(memoryStore(), f.send);
    await box.enqueue(up('set_logs', 'a', { v: 1 }));
    await box.enqueue(up('set_logs', 'b', { v: 1 }));
    await box.enqueue(up('set_logs', 'a', { v: 2 }));
    await box.flush();
    expect(f.sent).toEqual(['upsert set_logs:a=2', 'upsert set_logs:b=1']);
  });

  it('sets a write that can never succeed aside and carries on', async () => {
    const f = fakeSend({ 'set_logs:bad': ['fail'] }), store = memoryStore(), box = createOutbox(store, f.send);
    await box.enqueue(up('set_logs', 'bad'));
    await box.enqueue(up('set_logs', 'ok'));
    expect(await box.flush()).toBe('ok');
    expect(f.sent).toEqual(['upsert set_logs:bad', 'upsert set_logs:ok']);
    expect(await box.pending()).toBe(0);
    expect((await store.failed()).map(o => o.row.id)).toEqual(['bad']);
  });

  it('a new outbox over the same store still sends what was left', async () => {
    const store = memoryStore();
    const first = createOutbox(store, fakeSend({ 'sessions:s1': ['retry'] }).send);
    await first.enqueue(up('sessions', 's1'));
    await first.flush();
    const f = fakeSend(), second = createOutbox(store, f.send);
    await second.flush();
    expect(f.sent).toEqual(['upsert sessions:s1']);
  });

  it('a delete after upserts of the same row is sent after them', async () => {
    const f = fakeSend(), box = createOutbox(memoryStore(), f.send);
    await box.enqueue(up('sessions', 's1'));
    await box.enqueue({ kind: 'delete', table: 'sessions', row: { id: 's1' } });
    await box.flush();
    expect(f.sent).toEqual(['upsert sessions:s1', 'delete sessions:s1']);
  });

  it('an edit made while that row is being sent is sent too', async () => {
    const sent: unknown[] = [];
    let box!: ReturnType<typeof createOutbox>;
    box = createOutbox(memoryStore(), async op => {
      sent.push(op.row.v);
      if (op.row.v === 1) await box.enqueue(up('set_logs', 'a', { v: 2 }));
      return 'ok';
    });
    await box.enqueue(up('set_logs', 'a', { v: 1 }));
    await box.flush();
    expect(sent).toEqual([1, 2]);
    expect(await box.pending()).toBe(0);
  });

  it('a send that throws counts as retry', async () => {
    const box = createOutbox(memoryStore(), async () => { throw new Error('offline'); });
    await box.enqueue(up('sessions', 's1'));
    expect(await box.flush()).toBe('retry');
    expect(await box.pending()).toBe(1);
  });
});
