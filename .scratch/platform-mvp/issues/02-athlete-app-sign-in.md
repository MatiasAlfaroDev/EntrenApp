# 02: Athlete app: sign up, sign in, profile

**What to build:** A mobile-first athlete PWA where a person can create an account (email + password or magic link), sign in, edit their name, and sign out. Signed-in users land on an app shell with the main tabs. Installable as a PWA. Spanish UI, the visual language of the current app (neutral monochrome + lime accent, light/dark).

**Blocked by:** 01

**Status:** done

- [x] Sign-up creates a profile (signup trigger) and the user lands signed in
- [x] Session survives reload; sign-out returns to the sign-in screen
- [x] Manifest + service worker; installable

## Comments

- Verified in Chrome against the local stack: sign-up lands signed in with the name from the signup trigger, reload keeps the session, sign-out returns to sign-in. Production build emits manifest + service worker.
- Icons: the bundled Phosphor fonts have no name ligatures, so `@phosphor-icons/web` provides the classes (`<Icon n="users" />`).
- Shared React pieces live in `packages/ui`; `packages/core` stays framework-free.
