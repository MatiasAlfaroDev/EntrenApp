# 13: Migrate the old app's data

**What to build:** A one-off script reads each user's `public.entreno` JSON blob and writes their history as sessions and set_logs (plus bodyweight to body_metrics and training maxes to athlete_tests), so the current user keeps every logged set.

**Blocked by:** 03

**Status:** done

- [x] Idempotent: re-running does not duplicate rows
- [x] Exercise names map to library exercises, unknown ones become private exercises
- [x] Dry-run mode prints counts

## Comments

- Built as a self-service import in the athlete app (Ajustes > App anterior), not an operator script: the old table's RLS lets each user read their own blob, and writes go through the outbox as that user. No service key involved.
- `fromEntreno` in core (4 tests) is pure; ids come from `stableId(user + old key)`, so re-running upserts the same rows.
- Verified locally with a sample blob: preview "2 sesiones, 6 series, 4 máximos, 2 pesos"; import wrote exactly that; a second import left every count unchanged. RDL and Press JM matched the coach library; unknown names become private exercises.
- The dry run is the preview step: nothing is written until Importar.
- Not run against the hosted project: the platform migrations are not deployed there yet.
