# 04: Logging works offline

**What to build:** Every write the athlete app makes goes to an IndexedDB outbox first and syncs when online. A session logged in a basement gym with no signal appears in the database once the phone reconnects, with no duplicates on retries.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] Writes are queued, then upserted in order; failures retry with backoff
- [ ] Retrying the same write is idempotent (client ids + upsert)
- [ ] The UI shows pending/synced state
