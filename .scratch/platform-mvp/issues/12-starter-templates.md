# 12: Starter templates: powerlifting and running

**What to build:** The organization ships with template #1, the current 23-week powerlifting program built from the generic pieces, and a running template (5 km plan with % of 5 km pace intervals). This proves the model is general.

**Blocked by:** 08

**Status:** done

- [x] Powerlifting template reproduces the current program's weeks, sets and percentages
- [x] Running template uses distance/duration with % of 5k targets
- [x] Both can be assigned and resolve for an athlete with tests

## Comments

- Templates are pure builders in core (`templates.ts`); 5 characterization tests check them against the original app's math (e.g. r5(0.65 × 150) = 100 kg, taper top 130 / back-offs 120).
- Coach console: Programas > Plantillas de ejemplo copies a template into the org and adds missing exercises (30 for the powerlifting one). Installed both: 23 weeks / 115 workouts / 448 items, and 8 weeks / 24 workouts.
- Verified the running plan end to end: with a 5 km mark of 20:00 the athlete sees "6 × 400 m, 1:36"; the interval runner counts down rep 1 of 6.
- Known gap, by design for now: the original auto-adjusted kilos from AMRAPs. The template uses static % of TM with "N+" AMRAPs; the coach updates the TM mark between phases (ponytail note in templates.ts).
