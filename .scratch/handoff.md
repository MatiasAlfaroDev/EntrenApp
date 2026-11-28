# Handoff: platform MVP

Branch `platform-phase0`. Plan in `docs/PLAN.md`; tickets in `.scratch/platform-mvp/issues/` (tracker rules in `docs/agents/issue-tracker.md`). Work the frontier: lowest-numbered ticket whose blockers are all `done`.

## State (2026-11-28)
- Done: 01-08. Remaining: 09 assign + today, 10 timers/plates/warm-ups, 11 PRs + charts, 12 starter templates, 13 migrate the old `entreno` blob.
- Phases 2-3 are listed in `.scratch/platform-mvp/backlog.md`, not ticketed.

## Run it
- Docker Desktop up, then `npm run db:start` (first run pulls images), `npm run db:reset` for seed data.
- `npm run dev:athlete` (5173), `npm run dev:coach` (5174). Dev accounts are in `supabase/seed.sql`.
- Checks: `npm test` (vitest, core), `npm run db:test` (pgTAP), `npm run typecheck`.

## Gotchas
- Adding an npm dependency: edit package.json, then `rm -rf node_modules package-lock.json && npm install` (npm drops rolldown bindings otherwise; see ticket 01 comments). Restart dev servers afterwards.
- After a schema change: new file in `supabase/migrations`, `npx supabase migration up`, `npm run db:types`.
- Design direction: taste skill rules + shadcn-like tokens in `packages/core/theme.css`; lime is the only accent.
- Nothing is deployed and the hosted Supabase project has NOT received the platform migrations.

## Suggested skills
`implement` (next ticket), `tdd` for core logic, `design-taste-frontend` for UI, `handoff` at the end (save here, not %TEMP%).
