# 06: Coach sees an athlete's training, live

**What to build:** From the roster the coach opens an athlete and sees their sessions set by set, including history from before the link. When the athlete logs a set, it appears on the coach's screen without a reload. The coach can comment on a session and the athlete sees it.

**Blocked by:** 03, 05

**Status:** done

- [x] Athlete page lists sessions with sets, newest first
- [x] Realtime: new set_logs appear live
- [x] Session comments both ways

## Comments

- Verified in Chrome with both apps open: the athlete started a session and checked a set; it appeared on the coach page without a reload (Realtime, RLS-filtered). The coach comment showed up in the athlete history.
- `SessionCard` + `SESSION_SELECT` in `packages/ui/session.tsx` are shared by athlete history and the coach athlete page.
