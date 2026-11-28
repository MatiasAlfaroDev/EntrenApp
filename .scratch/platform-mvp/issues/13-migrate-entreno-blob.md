# 13: Migrate the old app's data

**What to build:** A one-off script reads each user's `public.entreno` JSON blob and writes their history as sessions and set_logs (plus bodyweight to body_metrics and training maxes to athlete_tests), so the current user keeps every logged set.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] Idempotent: re-running does not duplicate rows
- [ ] Exercise names map to library exercises, unknown ones become private exercises
- [ ] Dry-run mode prints counts
