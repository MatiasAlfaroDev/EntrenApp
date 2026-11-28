# 04: Logging works offline

**What to build:** Every write the athlete app makes goes to an IndexedDB outbox first and syncs when online. A session logged in a basement gym with no signal appears in the database once the phone reconnects, with no duplicates on retries.

**Blocked by:** 03

**Status:** done

- [x] Writes are queued, then upserted in order; failures retry with backoff
- [x] Retrying the same write is idempotent (client ids + upsert)
- [x] The UI shows pending/synced state

## Comments

- `createOutbox` lives in core with a storage seam (IndexedDB in the app, memory in tests): 8 tests cover order, retry, coalescing, permanent failure, restart, and edits made while a row is in flight.
- Verified for real: stopped the local API gateway, logged a set (queued in IndexedDB), restarted it; backoff delivered the set in ~15 s.
- Permanent failures (4xx other than 401/408/429) are moved to a `failed` store, never dropped; History shows the count.
