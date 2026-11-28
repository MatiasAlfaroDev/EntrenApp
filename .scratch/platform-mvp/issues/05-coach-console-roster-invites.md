# 05: Coach console: sign in, invite, roster

**What to build:** A desktop web app for staff. A coach signs in, creates an invite code or link, and an athlete redeems it from the athlete app. The athlete then appears on the coach's roster with their last session. Either side can end the link.

**Blocked by:** 02

**Status:** done

- [x] Non-staff accounts see a "no access" screen in the console
- [x] Coach creates invites (code + link); athlete redeems via `accept_invite`
- [x] Roster lists linked athletes with last session date and sessions in the last 7 days
- [x] A local seed creates one organization and a coach account for development

## Comments

- Verified in Chrome: coach signs in, sees DEMO2026; athlete opens `?invite=DEMO2026`, the code survives sign-in, Aceptar links them; roster shows the athlete, invite reads 1/50; athlete Ajustes shows the coach with Dejar.
- Dev accounts and the DEMO2026 invite come from `supabase/seed.sql` (`npm run db:reset`).
- Invite links point at `ATHLETE_URL` in `apps/coach/src/db.ts`; the production value is a guess until the PWA is deployed.
