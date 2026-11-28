# 07: Coach exercise library

**What to build:** The coach browses the global library plus their own exercises, creates and edits exercises choosing category, metrics and a video link, and archives ones they no longer use. Their athletes see the coach's exercises in the athlete app.

**Blocked by:** 05

**Status:** done

- [x] Search/filter by name and category
- [x] Create/edit with metric picker (at least one metric)
- [x] Coach exercises show up for linked athletes

## Comments

- Verified: coach created "Sentadilla búlgara" (load, reps, RIR, side) from the console; RLS lets the linked athlete read it, and the athlete picker labels it "Entrenador".
- The exercise form is shared (`packages/ui/exercise.tsx`); coaches also get video + instructions.
- Same commit: design pass per the user (taste skill + shadcn-like). Theme rewritten to shadcn conventions, Geist font, skeletons and inline errors on coach lists, `fmtSet` uses commas instead of stacked middle dots.
