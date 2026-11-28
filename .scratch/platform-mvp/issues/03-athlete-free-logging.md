# 03: Athlete logs a free session with any metric

**What to build:** With no coach and no program, an athlete starts a session, picks exercises from the library, and logs sets whose inputs follow each exercise's metrics (kg/reps/RIR for a squat, distance/time for a run, time for a plank). Finishing the session saves it; history lists past sessions set by set. "Previous" values show inline. Athletes can create their own private exercises.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] Inputs are generated from `exercises.metrics`, durations accept "1:05"
- [ ] Sessions and set_logs rows are written with client-generated ids
- [ ] History shows done sessions with their sets
- [ ] Athlete can create a private exercise and log it
