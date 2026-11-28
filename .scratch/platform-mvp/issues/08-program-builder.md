# 08: Program builder and templates

**What to build:** The coach creates a template program: weeks × days grid, workouts made of blocks (straight, superset, interval, note) and block items with per-set prescriptions. Targets can be fixed, ranges, % of a test (1RM, 5 km, MAS) or RPE/RIR. Weeks can be copied.

**Blocked by:** 07

**Status:** done

- [x] Create/rename/delete programs, workouts, blocks and items
- [x] Per-set prescription editor for every metric of the exercise, including % of test
- [x] Copy a week to another week

## Comments

- Verified in Chrome: created "Fuerza base", added Día 1 with a Series block and Sentadilla trasera, typed 75% / 5; stored as `{"load":{"pct":0.75,"of":"1rm"},"reps":5}`. Copiar semana 1 a S2 duplicated it.
- `parseTarget`/`fmtTarget` in core (4 tests) turn typed text into Targets and back. `copy_week` RPC (migration 20261128000000) with pgTAP tests in `supabase/tests/program.test.sql`.
- Block types in the MVP editor: straight, superset, interval, note.
