# 09: Assign a program; athlete trains today's session

**What to build:** The coach assigns a template to an athlete with a start date (copy-on-assign) and can record the athlete's test results (1RM, 5 km, MAS). The athlete app's "Hoy" tab shows the session scheduled for today from the assigned program, with every relative target resolved to the athlete's own numbers, and logging it links the sets to the prescription.

**Blocked by:** 04, 08

**Status:** ready-for-agent

- [ ] Assign from the console; athlete sees the program
- [ ] Today's workout = start date + week/day; targets resolved with core's resolver
- [ ] Logged sets carry block_item_id; the coach sees planned vs done
- [ ] Coach and athlete can enter test results
