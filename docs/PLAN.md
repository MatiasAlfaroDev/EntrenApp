# EntrenApp: coach and athlete platform

Status: decisions agreed 2026-11-27, Phase 0 in progress.

## 1. Where we are

The current app is one file, `index.html` (~720 lines of vanilla JS). It runs one powerlifting
program written into the code (23 weeks, waves, training maxes, AMRAP to e1RM). Each user's whole
state is saved as a single JSON row in `public.entreno`.

These parts are worth carrying over: plate calculator, warm-up generator, rest timer, PR detection
(e1RM, Bromley coefficients), set logging with "last time" suggestions, bodyweight chart, offline
use with sync.

These parts block the new product:
- The program lives in code. A trainer can't write one.
- The JSON blob can't be queried. A coach can't ask "how is every athlete's squat trending".
- There are no roles. Every user is alone.
- Everything assumes barbell sets (kg × reps × RIR). There is no way to log a 400 m interval or a
  football drill.

**Decision: rewrite it, keeping the domain logic.** The single file was right for a personal tool.
It is the wrong base for two clients, a shared data model and a team.

## 2. Product shape

```
                 ┌──────────────────────────┐
                 │  Supabase (one backend)  │
                 │  Postgres + RLS, Auth,   │
                 │  Storage, Realtime,      │
                 │  Edge Functions          │
                 └────────────┬─────────────┘
                              │  same tables, same rules,
                              │  live updates both ways
          ┌───────────────────┴───────────────────┐
┌─────────┴──────────┐                 ┌──────────┴─────────┐
│ (1) Athlete app    │                 │ (2) Coach console  │
│ mobile PWA         │                 │ desktop web app    │
│ logs, timers,      │                 │ roster, program    │
│ progress, health   │                 │ builder, analytics │
└────────────────────┘                 └────────────────────┘
```

The two clients "match info" because they read the same rows. They never sync with each other
directly. Postgres row-level security sets what each role can see: an athlete sees only their own
data, and a coach sees their athletes. Supabase Realtime pushes changes, so a coach can watch a set
being logged as it happens.

### About "desktop app"
I recommend building (2) as a **web app designed for desktop**: large screens, keyboard, drag and
drop. It can be installed as a desktop PWA from Chrome or Edge with no store and no installer.
If the client insists on a real `.exe`/`.dmg`, wrap the same build with **Tauri** later. That takes
about a day and needs no rewrite. Shipping a native desktop app first only adds signing, updates
and distribution problems, with no gain for the trainer.

## 3. Making it sport-agnostic (the core design)

Everything rests on one idea. **An exercise declares what it measures, and a prescription is a
target for those measures.** The app never hard-codes "sets of kg × reps".

### Metrics
A fixed vocabulary that both apps know how to render, enter and chart:

| metric       | unit      | e.g.                      |
|--------------|-----------|---------------------------|
| `load`       | kg        | squat, sled, wall ball    |
| `reps`       | count     | squat, push-ups           |
| `rpe` / `rir`| 1–10      | effort                    |
| `duration`   | seconds   | plank, interval, drill    |
| `distance`   | m (shown as km when ≥ 1000) | 400 m repeat, sled push, 1 km run |
| `pace`       | s/km      | derived or prescribed     |
| `speed`      | m/s       | sprint, VBT               |
| `heart_rate` | bpm       | zone runs                 |
| `height`     | cm        | box jump, vertical jump, wall-ball target |
| `calories`   | kcal      | bike / rower              |
| `rounds`     | count     | circuits, AMRAP           |
| `side`       | L/R       | unilateral                |
| `body`       | cm / kg   | waist, thigh, bodyweight (body metrics, not exercises) |

Metric only: kg, cm, m, km. There is no imperial setting and no unit conversion code.
| `custom`     | free text | "first touch accuracy 7/10" |

An exercise such as *Back squat* = `[load, reps, rpe]`, *400 m repeat* = `[distance, duration,
heart_rate]`, *Rondo 4v2* = `[duration, custom]`.

### Blocks
A workout is an ordered list of **blocks**. Each block has a type that tells the athlete app how to
run it:

| block type   | runs as                                 | example |
|--------------|-----------------------------------------|---------|
| `straight`   | sets with rest between                  | Squat 5×5 @ 75 % |
| `superset`   | A1/A2 alternating                       | Pull-up + dips |
| `circuit`    | N rounds through a list                 | Conditioning circuit |
| `interval`   | work/rest repeats with a timer          | 8×400 m @ 85 s, 90 s rest |
| `emom` / `amrap` / `for_time` | clock driven           | 12' AMRAP |
| `continuous` | one effort                              | 40' easy run Z2 |
| `drill`      | timed or checklist, with video and coach notes | Rondo 4v2, 3×4' |
| `race`       | ordered stations, one running clock, a split per station | Hyrox simulation: 8 × (1 km run + station) |
| `note`       | text only                               | "Mobility of your choice" |

### Prescriptions
Every target can be a fixed value, a range, or **relative**:
- `% of 1RM / training max` (what the current powerlifting program uses)
- `RPE / RIR`
- `% of a test result` (e.g. pace from a 5 km time trial, % of max HR, MAS for football)
- `+X from last session` (auto-progression)

Relative targets resolve on the athlete's device from their own stored test results. So one template
can be assigned to twenty athletes and each sees their own kilos or paces.

### Custom exercises
Coaches **and athletes** can create exercises. They pick a name, a category and which metrics it
logs, and can add a video link. Global exercises are seeded. A coach's exercises are shared with all
their athletes. An athlete's own exercises stay private to them and their coach.

The current 23-week powerlifting block becomes **template #1** built from these pieces. That is the
proof the model is general enough.

## 4. Data model (Supabase / Postgres)

Normalised tables replace the JSON blob. Sketch:

```
organizations        id, name, plan            -- the trainer's business (tenant)
memberships          org_id, user_id, role     -- owner | coach | athlete
profiles             user_id, name, avatar, units, birthdate, sex, sport
coach_athletes       org_id, coach_id, athlete_id, status
groups / group_members                        -- "U17 team", "Morning track"

exercises            id, org_id NULL=global, name, category, metrics[], equipment[],
                     muscles[], video_url, instructions
tests                id, athlete_id, kind (1rm|5k|max_hr|mas|...), value, date

programs             id, org_id, name, sport, weeks, is_template
workouts             id, program_id, week, day, name, notes
blocks               id, workout_id, position, type, rounds, rest_s, timer cfg
block_items          id, block_id, position, exercise_id, sets jsonb   -- per-set prescription

assignments          id, program_id → copied program, athlete_id, start_date
                     -- copy-on-assign: the coach can tweak one athlete's plan without
                     -- touching the template

sessions             id, athlete_id, workout_id NULL (ad-hoc allowed), scheduled_for,
                     started_at, finished_at, status, rpe, notes, source (app|health|strava)
set_logs             id, session_id, block_item_id, set_no, load, reps, rpe, duration_s,
                     distance_m, hr_avg, extra jsonb, completed_at
body_metrics         athlete_id, date, kind (weight|bodyfat|waist|...), value
progress_photos      athlete_id, date, storage_path
checkins             athlete_id, date, sleep, soreness, stress, readiness, note
comments             session_id | set_log_id, author_id, body      -- coach feedback
personal_records     (view) best e1RM / volume / reps / pace per exercise
```

**Data belongs to the athlete, not to the coach.** An athlete can sign up alone and log freely
(their own routines, ad-hoc sessions). When they link to a coach, the coach can read their **whole
history, including sessions from before the link**. The coach gets write access only to programs
they assign. Unlinking removes the coach's access. RLS is written around this rule.

Common metrics are real columns, so analytics are plain SQL and indexable. Rare ones go in
`extra`. RLS policies are keyed on `memberships` and `coach_athletes`. The existing
`public.entreno` blob gets a one-off migration script into these tables.

## 5. Client (1): athlete PWA

### Parity with Hevy Pro / Strong Pro (paid tiers)
- Unlimited routines and custom exercises
- Rest timer per exercise, auto-start, with notification and vibration *(exists)*
- Plate calculator and warm-up calculator *(exists)*
- Supersets, drop sets, warm-up/failure set tags, RPE/RIR *(partly exists)*
- "Previous" values inline while logging *(exists)*
- PR detection: e1RM, heaviest weight, best reps at weight, best volume, fastest pace *(e1RM exists)*
- Advanced charts per exercise: e1RM, top set, volume, reps; time ranges *(basic exists)*
- Weekly volume per muscle group, sets per muscle, body heatmap
- Training calendar and streaks, workout history and search
- Body measurements and progress photos *(weight exists)*
- Exercise library with video and instructions
- CSV export and import *(JSON backup exists)*
- Dark/light theme (metric units only)

### Things Hevy/Strong don't do (because they have no coach)
- **Today's session comes from the coach**, already resolved to my numbers
- Timers for intervals, EMOM, AMRAP and drills, not only sets
- Comment on a set or session and see coach replies
- Daily readiness check-in (sleep, soreness, mood), which takes 10 seconds
- Push notifications: "New program assigned", "Coach commented"
- Works offline in the gym or at the track and syncs later

### Login and progress over time
Supabase Auth: email + password, magic link and Google sign-in (Apple sign-in arrives with the App
Store build). **Open sign-up:** anyone can use the app without a coach, with their own routines and
free logging. A coach's **invite link or code** connects an existing or new account. From then on
the coach sees all of that athlete's data. Every set is a row with a timestamp, so
weight, time, distance and pace trends over any period are plain queries.

### Offline
Gyms have bad signal. Logs are written to IndexedDB first. An outbox syncs them when the device is
online again. Rows use client-generated UUIDs, so retries are safe to repeat. The current app already
works this way, just with one blob instead of rows.

## 6. Health app integration: what's actually possible

A pure PWA **cannot** read Apple Health (HealthKit) or Android Health Connect. Both are native-only
APIs with no web equivalent. So:

| Option | What you get | Cost |
|---|---|---|
| **A. Capacitor shell** (recommended, phase 3) | Same web code in a thin native iOS/Android app. Plugins read and write HealthKit / Health Connect: steps, HR, sleep, workouts, weight. Also gives reliable background GPS, background timers and better push on iOS. | App Store + Play Store accounts, review. The web code stays the same. |
| **B. Cloud APIs** (works with the PWA today) | OAuth to **Strava, Garmin, Polar, Fitbit/Google, Oura**. Webhooks pull runs and activities into `sessions` automatically. Covers most track and football athletes, who already wear a watch. | One Edge Function per provider. Garmin needs a business application approval. |
| **C. Aggregator** (Terra, Rook, etc.) | One API for 30+ sources, including HealthKit through their SDK (still needs a native shell for Apple). | Paid per user per month. |
| Manual | Athlete types it in or imports a GPX/FIT file | Free |

Note: the Google Fit APIs are deprecated, so don't build on them. Health Connect is the replacement,
and it is native only.

**Agreed:** PWA only for now ("Add to Home Screen"). Strava + Garmin (option B) come in phase 3,
which is useful for Hyrox and football running volume. **Capacitor and the App Store wait until
there are several trainers.** Because the stack is web plus Capacitor, that step involves no
rewrite.

## 7. Client (2): coach console

- **Roster dashboard.** Every athlete with last session, adherence %, readiness, and flags (missed
  2 sessions, RPE spiking, new PR, unread comment). Sortable, filterable by group.
- **Athlete page.** Calendar of planned vs done, session details set by set, charts, tests and
  1RMs, body metrics, photos, check-ins, notes and comment thread.
- **Program builder.** Week × day grid with drag and drop. Add blocks from the exercise library.
  Copy or paste weeks, progress a week by +2.5 kg / +5 %, preview the result as a given athlete.
- **Template library.** Save as template, duplicate, tag by sport. Ships with starter templates:
  powerlifting (the current program), hypertrophy, 5 km, 400 m sprinter, football pre-season.
- **Assign.** To one athlete or a group, with a start date. Edit one athlete's copy without
  touching the template.
- **Exercise library.** Global plus the coach's own, with video upload or YouTube link and choice of
  metrics.
- **Analytics.** Compare athletes, team adherence, volume and load trends, ACWR (acute:chronic
  workload) for injury risk in team sports, test results over time.
- **Communication.** Comments per session, announcements to a group.
- **Org settings.** Invite athletes (link or code) and assistant coaches.
- *Later:* billing for the coach's clients (Stripe), questionnaires, nutrition notes.

## 8. Tech stack

| Concern | Choice | Why |
|---|---|---|
| Repo | npm workspaces monorepo: `apps/athlete`, `apps/coach`, `packages/core`, `packages/db` | Shared types and logic, so the two clients can't drift |
| UI | React + TypeScript + Vite | Big hiring pool, fits Capacitor/Tauri, fine for PWA |
| Data | TanStack Query + supabase-js; generated DB types | Caching, offline retries, typed queries |
| PWA | vite-plugin-pwa (Workbox), IndexedDB outbox | Replaces the hand-written `sw.js` |
| Backend | Supabase: Postgres, RLS, Auth, Storage, Realtime, Edge Functions | Already in use, and covers everything above |
| Shared logic | `packages/core`: e1RM, plate math, warm-ups, prescription resolver, PR rules | Ported from today's `index.html` and unit-tested |
| Native later | Capacitor (mobile), Tauri (desktop) | Same build wrapped, no rewrite |
| Language | Spanish only. UI strings are kept in one module per app, with no i18n library yet | Agreed scope; easy to extract later |
| Branding | One brand. Colours and logo come from CSS variables, and the `organizations` row holds `brand` jsonb | Groundwork for white-label without building it |

## 9. Phases

**Phase 0: foundations.** Monorepo, schema + RLS + tests, auth and invites, port `core` logic with
unit tests, migrate the current blob data.

**Phase 1: MVP, sellable demo.**
- Coach: roster, exercise library, program builder (straight/superset/interval/note blocks),
  assign, view logs.
- Athlete: today's session, logging with all metric types, rest/interval timer, history, PRs,
  basic charts, offline.
- Template #1 = current powerlifting program, plus one running template, to show the product is
  general. Football and Hyrox templates follow in phase 2.

**Phase 2: Pro parity and sports.** Football (drills, MAS intervals, session RPE × minutes load)
and Hyrox (race block, station splits, simulation template) templates. Muscle volume and heatmap, body metrics and photos, check-ins,
comments and push notifications, EMOM/AMRAP/circuit/drill blocks, coach analytics, CSV export, group
assignment.

**Phase 3: integrations.** Strava + Garmin, Capacitor apps with HealthKit/Health Connect, Tauri
desktop build if wanted, Stripe billing.

## 10. Decisions (agreed 2026-11-27)

| # | Question | Decision | What it means for the build |
|---|---|---|---|
| 1 | One trainer or SaaS? | **One trainer for now** | A single `organizations` row. `org_id` stays on every table, so going multi-trainer later is config plus billing, not a migration. |
| 2 | Athletes without a coach? | **Yes**, and the coach can see their data once linked | Open sign-up. Data is owned by the athlete. Linking grants read access to the full history. |
| 3 | App Store? | **Not yet**, only once there are many trainers | PWA only. Capacitor and HealthKit/Health Connect move to "later". |
| 4 | Sports at launch | **Gym, football, Hyrox, plus any custom exercise** | `race` block for Hyrox. Drills and sRPE load for football. Custom exercises for coaches and athletes. |
| 5 | Branding | **One brand**, with white-label groundwork | Theme tokens in CSS variables. `brand` jsonb on the organization. |
| 6 | Language and units | **Spanish. Metric: kg, cm, m, km** | No i18n library and no unit conversion. |

## 11. Football and Hyrox specifics

**Football.** Exercise categories: technical drill, tactical, conditioning, speed/agility, gym.
Session load = session RPE × minutes (Foster), which feeds ACWR on the coach dashboard. MAS
(maximal aerobic speed) test → interval prescriptions as % MAS, resolved per player. Group
assignment to a team or line (porteros, defensas...).

**Hyrox.** Seeded stations: SkiErg 1000 m, Sled push 50 m, Sled pull 50 m, Burpee broad jumps
80 m, Row 1000 m, Farmers carry 200 m, Sandbag lunges 100 m, Wall balls 100 reps, plus Run 1 km.
Station weights are set per division (Open / Pro, men / women) on the exercise prescription. The
`race` block runs one clock with a tap per station, recording splits including the Roxzone
transition. Coach analytics compare splits across simulations.
