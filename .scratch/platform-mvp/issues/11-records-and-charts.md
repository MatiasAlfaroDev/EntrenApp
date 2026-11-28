# 11: Personal records and progress charts

**What to build:** Sets that beat the athlete's history are flagged as PRs (e1RM, heaviest, reps, volume, fastest per distance). An exercise page shows the trend over time (e1RM for loaded lifts, time for distance work) in both apps.

**Blocked by:** 03

**Status:** done

- [x] PR badges while logging and in history
- [x] Per-exercise chart with a time range
- [x] Coach sees the same charts on the athlete page

## Comments

- Verified in Chrome: a squat at 115 × 5 after 112,5 × 5 showed the trophy while logging; Progreso shows the e1RM chart (135,7 kg) with range tabs and a table view. Coach athlete page shows the same `ProgressView` and PR badges in session cards.
- Followed the dataviz skill: one series so no legend, crosshair + tooltip, table view. `--series` colours were run through its validator: light #3d6a00 and dark #7aa312 pass every check (raw lime #b9ea2c failed contrast and the lightness band).
- `progressPoints` in core (3 tests) picks the measure per exercise: e1RM, fastest time on the most-run distance, height, duration or reps.
- NOT verified: layout at phone width (375 px). The test browser stayed at 650 CSS px; check on a real phone.
