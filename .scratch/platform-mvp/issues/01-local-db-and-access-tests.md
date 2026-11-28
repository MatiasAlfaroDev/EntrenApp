# 01: Local database runs and the access model is proven

**What to build:** Anyone with Docker can start the full Supabase stack locally from the repo, the platform migration applies cleanly, and the pgTAP access-model tests pass. Typed database definitions are generated for the apps.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Supabase CLI is a dev dependency; `npm run db:start` brings the stack up
- [x] `npm run db:test` passes every access-model test
- [x] Generated DB types are committed and used by `@entrenapp/core`

## Comments

- All 28 pgTAP tests passed on the first run against the local stack (2026-11-28).
- npm 11.5.1 drops the rolldown platform bindings from the lockfile whenever `npm i <pkg>` edits an existing lock (npm/cli#4828). To add a dependency, edit package.json, then `rm -rf node_modules package-lock.json && npm install`. Check with `grep -c node_modules/@rolldown/binding- package-lock.json` (should be 16).
