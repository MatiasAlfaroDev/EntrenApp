# 09: Assign a program; athlete trains today's session

**What to build:** The coach assigns a template to an athlete with a start date (copy-on-assign) and can record the athlete's test results (1RM, 5 km, MAS). The athlete app's "Hoy" tab shows the session scheduled for today from the assigned program, with every relative target resolved to the athlete's own numbers, and logging it links the sets to the prescription.

**Blocked by:** 04, 08

**Status:** done

- [x] Assign from the console; athlete sees the program
- [x] Today's workout = start date + week/day; targets resolved with core's resolver
- [x] Logged sets carry block_item_id; the coach sees planned vs done
- [x] Coach and athlete can enter test results

## Comments

- Verified end to end: the coach recorded a 150 kg squat 1RM and assigned "Fuerza base" from today. The athlete Hoy showed "Sentadilla trasera 3 × 5, 112,5 kg"; checking an empty set filled 112,5 × 5 from the target. The session and set carry program_id/workout_id/block_item_id, and the coach panel shows Día 1 "Hecho".
- `programDay` in core (3 tests, DST-safe). Plans resolve on the device and are cached per day for offline.
- Fixed while testing: coach dates showed the previous day for bare YYYY-MM-DD values (UTC parse); `dShort` now treats them as calendar dates.
- Assigning a new program archives the athlete's previous active one; logged history stays.
