# 03: Athlete logs a free session with any metric

**What to build:** With no coach and no program, an athlete starts a session, picks exercises from the library, and logs sets whose inputs follow each exercise's metrics (kg/reps/RIR for a squat, distance/time for a run, time for a plank). Finishing the session saves it; history lists past sessions set by set. "Previous" values show inline. Athletes can create their own private exercises.

**Blocked by:** 02

**Status:** done

- [x] Inputs are generated from `exercises.metrics`, durations accept "1:05"
- [x] Sessions and set_logs rows are written with client-generated ids
- [x] History shows done sessions with their sets
- [x] Athlete can create a private exercise and log it

## Comments

- Built together with 04: every write goes through the outbox from the first commit.
- Verified in Chrome: squat (kg/reps/RIR), run (400 m, "1:25" stored as 85 s, 172 bpm), private exercise creation. An empty set copies the last done set of the session, else the matching set of the last session.
- Sessions are always sent as full rows: a partial upsert would hit NOT NULL on the insert path.
