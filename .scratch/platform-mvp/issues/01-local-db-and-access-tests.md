# 01: Local database runs and the access model is proven

**What to build:** Anyone with Docker can start the full Supabase stack locally from the repo, the platform migration applies cleanly, and the pgTAP access-model tests pass. Typed database definitions are generated for the apps.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Supabase CLI is a dev dependency; `npm run db:start` brings the stack up
- [ ] `npm run db:test` passes every access-model test
- [ ] Generated DB types are committed and used by `@entrenapp/core`
