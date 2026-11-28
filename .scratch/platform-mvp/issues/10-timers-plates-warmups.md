# 10: Rest and interval timers, plates and warm-ups

**What to build:** While logging, completing a set starts the rest timer (per item or block rest). Interval blocks run a work/rest timer for N reps. Barbell items show the plate loading and the warm-up ramp, as in the current app.

**Blocked by:** 09

**Status:** done

- [x] Rest timer with ±15 s, vibration at the end
- [x] Interval timer driven by block config
- [x] Plates per side and warm-up rows for loaded barbell work

## Comments

- Verified in Chrome: squat at 140 kg shows "25 + 25 + 10 por lado" and the warm-up ramp 20×8, 55×5, 85×3, 105×2, 120×1; checking the set opened the 90 s rest bar (item rest from the plan, 90 s default).
- `intervalPhase` in core has 3 tests. The IntervalRunner screen itself was NOT exercised in a browser yet (it needs a program with an interval block); check it when testing the running template in ticket 12.
- Plates and warm-ups show only for exercises whose equipment includes "barra".
- Also fixed: Hoy kept offering a workout already done today; the plan now reloads when no session is active and shows Hecho / Repetir.
- Update: the IntervalRunner was verified in the browser with the running template (ticket 12).
