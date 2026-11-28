import { describe, expect, it } from 'vitest';
import {
  acwr, e1rm, fmtDistance, fmtSet, fmtDuration, newRecords, parseDuration, parseNum, platesFor,
  fmtTarget, fromEntreno, intervalPhase, parseTarget, powerliftingTemplate, programDay, progressPoints, runningTemplate, repCoef, resolveSet, resolveTarget, suggestLoad, targetReps, warmups, type LoggedSet, type TestResult,
} from './index';

describe('strength (ported from index.html)', () => {
  it('uses Bromley up to 10 reps and Epley above', () => {
    expect(repCoef(1)).toBe(1);
    expect(repCoef(5)).toBe(1.18);
    expect(repCoef(10)).toBeCloseTo(1.33);
    expect(repCoef(12)).toBeCloseTo(1.4);
  });
  it('e1RM counts reps in reserve, and RPE when RIR is missing', () => {
    expect(e1rm({ load: 100, reps: 3, rir: 2 })).toBeCloseTo(118);
    expect(e1rm({ load: 100, reps: 3, rpe: 8 })).toBeCloseTo(118);
    expect(e1rm({ load: 0, reps: 5 })).toBe(0);
  });
  it('suggests a load for a new target and keeps it within one step', () => {
    expect(suggestLoad({ load: 100, reps: 5, rir: 1 }, 3, 1)).toBe(105); // e1RM 121 / coef(4) 1.15 = 105.2
    expect(suggestLoad({ load: 100, reps: 5, rir: 1 }, 5, 1)).toBe(100);
    expect(suggestLoad({ load: 100, reps: 5 }, 8, 0, 2.5, 100)).toBe(100);
  });
  it('builds the same warm-up ramp as before', () => {
    expect(warmups(140)).toEqual([
      { load: 20, reps: 8 }, { load: 55, reps: 5 }, { load: 85, reps: 3 }, { load: 105, reps: 2 }, { load: 120, reps: 1 },
    ]);
    expect(warmups(30)).toEqual([]);
  });
  it('loads plates per side and reports what is missing', () => {
    expect(platesFor(142.5)).toEqual({ perSide: [25, 25, 10, 1.25], missing: 0 });
    expect(platesFor(101, { bar: 20, plates: [20, 10, 5, 2.5], collarKg: 0 })).toEqual({ perSide: [20, 20], missing: 1 });
    expect(platesFor(15)).toBeNull();
  });
  it('reads the upper end of a reps target', () => {
    expect(targetReps('8-10')).toBe(10);
    expect(targetReps(5)).toBe(5);
    expect(targetReps('AMRAP')).toBe(0);
  });
});

describe('metrics', () => {
  it('parses decimal commas and durations', () => {
    expect(parseNum('82,5')).toBe(82.5);
    expect(parseNum('')).toBeNull();
    expect(parseDuration('1:05')).toBe(65);
    expect(parseDuration('1:02:10')).toBe(3730);
    expect(parseDuration('a:10')).toBeNull();
  });
  it('formats a logged set for whatever metrics the exercise has', () => {
    expect(fmtSet({ load_kg: 100, reps: 5, rir: 2 })).toBe('100 kg × 5, RIR 2');
    expect(fmtSet({ load_kg: 82.5, reps: 8, rpe: 8.5 })).toBe('82,5 kg × 8, RPE 8,5');
    expect(fmtSet({ distance_m: 400, duration_s: 85, heart_rate_avg: 172 })).toBe('400 m en 1:25, 172 ppm');
    expect(fmtSet({ duration_s: 45 })).toBe('45 s');
    expect(fmtSet({ reps: 12 })).toBe('12 reps');
    expect(fmtSet({ load_kg: 20, reps: 10, side: 'L' })).toBe('20 kg × 10, izq.');
    expect(fmtSet({ height_cm: 52, extra: { custom: '7/10' } })).toBe('52 cm, 7/10');
    expect(fmtSet({})).toBe('');
  });
  it('formats in Spanish metric', () => {
    expect(fmtDuration(45)).toBe('45 s');
    expect(fmtDuration(245)).toBe('4:05');
    expect(fmtDuration(3730)).toBe('1:02:10');
    expect(fmtDistance(400)).toBe('400 m');
    expect(fmtDistance(5200)).toBe('5,2 km');
  });
});

describe('prescriptions', () => {
  const tests: TestResult[] = [
    { kind: '1rm', exercise_id: 'squat', value: 150, tested_on: '2026-10-01' },
    { kind: '1rm', exercise_id: 'squat', value: 160, tested_on: '2026-11-01' },
    { kind: '1rm', exercise_id: 'bench', value: 110, tested_on: '2026-11-01' },
    { kind: '5k', exercise_id: null, value: 1200, tested_on: '2026-11-01' },   // 20:00 → 4:00 /km
    { kind: 'mas', exercise_id: null, value: 4.5, tested_on: '2026-11-01' },
  ];
  it('resolves % of the latest 1RM of that exercise, rounded to 2,5 kg', () => {
    expect(resolveTarget({ pct: 0.75, of: '1rm' }, { metric: 'load', exerciseId: 'squat', tests })).toBe(120);
    expect(resolveTarget({ pct: 0.8, of: '1rm' }, { metric: 'load', exerciseId: 'bench', tests })).toBe(87.5);
  });
  it('returns null when the athlete has no test, so the UI can show the raw target', () => {
    expect(resolveTarget({ pct: 0.75, of: '1rm' }, { metric: 'load', exerciseId: 'deadlift', tests })).toBeNull();
  });
  it('passes fixed values, ranges and text through, and applies deltas to last time', () => {
    const ctx = { metric: 'reps' as const, exerciseId: 'x', tests };
    expect(resolveTarget(5, ctx)).toBe(5);
    expect(resolveTarget({ min: 8, max: 10 }, ctx)).toEqual({ min: 8, max: 10 });
    expect(resolveTarget('AMRAP', ctx)).toBe('AMRAP');
    expect(resolveTarget({ delta: 2.5, from: 'last' }, { ...ctx, metric: 'load', last: 100 })).toBe(102.5);
  });
  it('turns "400 m at 95 % of 5 km pace" into a split time', () => {
    expect(resolveSet({ distance: 400, duration: { pct: 0.95, of: '5k' } }, 'run', tests))
      .toEqual({ distance: 400, duration: 91.2 });
  });
  it('turns % MAS into a speed', () => {
    expect(resolveSet({ duration: 15, speed: { pct: 1.1, of: 'mas' } }, 'mas1515', tests))
      .toEqual({ duration: 15, speed: 4.95 });
  });
});

describe('typing prescriptions', () => {
  it('reads loads as kg, % of 1RM or TM, or a delta over last time', () => {
    expect(parseTarget('load', '100')).toBe(100);
    expect(parseTarget('load', '82,5')).toBe(82.5);
    expect(parseTarget('load', '75%')).toEqual({ pct: 0.75, of: '1rm' });
    expect(parseTarget('load', '72,5 % tm')).toEqual({ pct: 0.725, of: 'tm' });
    expect(parseTarget('load', '+2,5')).toEqual({ delta: 2.5, from: 'last' });
    expect(parseTarget('load', '')).toBeUndefined();
  });
  it('reads ranges and free text', () => {
    expect(parseTarget('reps', '8-10')).toEqual({ min: 8, max: 10 });
    expect(parseTarget('reps', '5')).toBe(5);
    expect(parseTarget('reps', 'AMRAP')).toBe('AMRAP');
    expect(parseTarget('heart_rate', '150-160')).toEqual({ min: 150, max: 160 });
  });
  it('reads times and % of the right test for each metric', () => {
    expect(parseTarget('duration', '1:25')).toBe(85);
    expect(parseTarget('duration', '95% 5k')).toEqual({ pct: 0.95, of: '5k' });
    expect(parseTarget('speed', '110%')).toEqual({ pct: 1.1, of: 'mas' });
    expect(parseTarget('heart_rate', '85%')).toEqual({ pct: 0.85, of: 'max_hr' });
  });
  it('writes targets back the way a coach types them', () => {
    expect(fmtTarget('load', { pct: 0.75, of: '1rm' })).toBe('75%');
    expect(fmtTarget('load', { pct: 0.725, of: 'tm' })).toBe('72,5% tm');
    expect(fmtTarget('load', { delta: 2.5, from: 'last' })).toBe('+2,5');
    expect(fmtTarget('reps', { min: 8, max: 10 })).toBe('8-10');
    expect(fmtTarget('duration', 85)).toBe('1:25');
    expect(fmtTarget('duration', { pct: 0.95, of: '5k' })).toBe('95% 5k');
    expect(fmtTarget('reps', 'AMRAP')).toBe('AMRAP');
    expect(fmtTarget('load', undefined)).toBe('');
  });
});

describe('schedule', () => {
  it('maps a date to week and day of a program', () => {
    expect(programDay('2026-12-01', '2026-12-01')).toEqual({ week: 1, day: 1 });
    expect(programDay('2026-12-01', '2026-12-07')).toEqual({ week: 1, day: 7 });
    expect(programDay('2026-12-01', '2026-12-09')).toEqual({ week: 2, day: 2 });
  });
  it('is null before the start date', () => {
    expect(programDay('2026-12-01', '2026-11-30')).toBeNull();
  });
  it('is not thrown off by a daylight saving change', () => {
    expect(programDay('2026-03-27', '2026-03-30')).toEqual({ week: 1, day: 4 });
  });
});

describe('interval clock', () => {
  // 3 rounds of 60 s work / 30 s rest; no rest after the last round
  it('starts in round 1 of work', () => {
    expect(intervalPhase(0, 60, 30, 3)).toEqual({ round: 1, phase: 'work', left: 60 });
  });
  it('switches to rest, then the next round', () => {
    expect(intervalPhase(60, 60, 30, 3)).toEqual({ round: 1, phase: 'rest', left: 30 });
    expect(intervalPhase(95, 60, 30, 3)).toEqual({ round: 2, phase: 'work', left: 55 });
  });
  it('ends after the last work period', () => {
    expect(intervalPhase(239, 60, 30, 3)).toEqual({ round: 3, phase: 'work', left: 1 });
    expect(intervalPhase(240, 60, 30, 3)).toEqual({ round: 3, phase: 'done', left: 0 });
  });
});

describe('records', () => {
  const set = (id: string, o: Partial<LoggedSet>): LoggedSet => ({ id, exercise_id: 'e', completed_at: '2026-11-01', ...o });
  it('flags e1RM and load PRs, chaining within the session', () => {
    const hist = [set('h1', { load_kg: 100, reps: 5 })];
    const fresh = [set('a', { load_kg: 105, reps: 5 }), set('b', { load_kg: 107.5, reps: 5 }), set('c', { load_kg: 60, reps: 5, kind: 'warmup' })];
    const r = newRecords(hist, fresh);
    expect(r.get('a')).toEqual(['e1rm', 'max_load', 'max_volume']);
    expect(r.get('b')).toEqual(['e1rm', 'max_load', 'max_volume']);
    expect(r.has('c')).toBe(false);
  });
  it('a first-ever set is not a PR, and incomplete sets never count', () => {
    expect(newRecords([], [set('a', { load_kg: 100, reps: 5 })]).size).toBe(0);
    expect(newRecords([set('h', { load_kg: 50, reps: 5 })], [set('a', { load_kg: 100, reps: 5, completed_at: null })]).size).toBe(0);
  });
  it('fastest time is per distance, lower is better', () => {
    const hist = [set('h1', { distance_m: 400, duration_s: 80 }), set('h2', { distance_m: 1000, duration_s: 230 })];
    const r = newRecords(hist, [set('a', { distance_m: 400, duration_s: 78 }), set('b', { distance_m: 1000, duration_s: 240 })]);
    expect(r.get('a')).toEqual(['fastest']);
    expect(r.has('b')).toBe(false);
  });
});

describe('progress', () => {
  const s = (id: string, day: string, o: Partial<LoggedSet>) => ({ id, exercise_id: 'e', completed_at: day + 'T10:00:00Z', day, ...o });
  it('lifts chart the best e1RM of each day, oldest first', () => {
    const p = progressPoints([
      s('b', '2026-11-03', { load_kg: 100, reps: 5 }), s('a', '2026-11-01', { load_kg: 100, reps: 3 }),
      s('c', '2026-11-03', { load_kg: 90, reps: 5 }), s('w', '2026-11-03', { load_kg: 120, reps: 5, kind: 'warmup' }),
    ])!;
    expect(p.kind).toBe('e1rm');
    expect(p.points.map(x => [x.day, Math.round(x.value * 10) / 10])).toEqual([['2026-11-01', 112], ['2026-11-03', 118]]);
  });
  it('runs chart the fastest time on the distance done most often', () => {
    const p = progressPoints([
      s('a', '2026-11-01', { distance_m: 400, duration_s: 82 }), s('b', '2026-11-01', { distance_m: 400, duration_s: 80 }),
      s('c', '2026-11-05', { distance_m: 400, duration_s: 78 }), s('d', '2026-11-05', { distance_m: 1000, duration_s: 230 }),
    ])!;
    expect(p).toMatchObject({ kind: 'fastest', distance_m: 400 });
    expect(p.points.map(x => x.value)).toEqual([80, 78]);
  });
  it('is null with nothing completed', () => {
    expect(progressPoints([s('a', '2026-11-01', { load_kg: 100, reps: 5, completed_at: null })])).toBeNull();
  });
});

describe('starter templates', () => {
  const pl = powerliftingTemplate();
  const at = (w: number, d: number) => pl.workouts.find(x => x.week === w && x.day === d)!;
  const tests: TestResult[] = [{ kind: 'tm', exercise_id: 'sq', value: 150, tested_on: '2026-11-01' }];

  it('powerlifting covers 23 weeks of 5 days', () => {
    expect(pl.workouts).toHaveLength(115);
  });
  it('week 1 squat: 4 sets at 65 % TM, last one AMRAP, rounded to 5 kg like the original', () => {
    const main = at(1, 1).blocks[0]!.items![0]!;
    expect(main.exercise).toBe('Sentadilla trasera');
    expect(main.sets.map(s => s.reps)).toEqual([6, 6, 6, '6+']);
    expect(resolveSet(main.sets[0]!, 'sq', tests).load).toBe(100);   // r5(0.65 × 150) in index.html
  });
  it('week 10 is the deload and week 23 rests from Wednesday', () => {
    expect(at(10, 2).blocks[0]!.items![0]!.sets).toEqual(Array(3).fill({ load: { pct: 0.6, of: 'tm', round: 5 }, reps: 5, rir: 3 }));
    expect(at(23, 3).blocks[0]!.type).toBe('note');
  });
  it('taper week 20: a top set at 87,5 % and four back-offs at 90 % of it', () => {
    const s = at(20, 1).blocks[0]!.items![0]!.sets;
    expect(s).toHaveLength(5);
    expect(resolveSet(s[0]!, 'sq', tests).load).toBe(130);           // r5(0.875 × 150)
    expect(resolveSet(s[1]!, 'sq', tests).load).toBe(120);           // r5(0.7875 × 150)
  });
  it('running intervals resolve to a split from the 5 km test', () => {
    const run = runningTemplate();
    const block = run.workouts.find(w => w.week === 1 && w.day === 1)!.blocks[1]!;
    expect(block).toMatchObject({ type: 'interval', rounds: 6 });
    expect(resolveSet(block.items![0]!.sets[0]!, 'x', [{ kind: '5k', exercise_id: null, value: 1200, tested_on: '2026-11-01' }]))
      .toEqual({ distance: 400, duration: 96 });
  });
});

describe('importing the old app', () => {
  const blob = {
    tm: { S: 150, B: 115, D: 170, O: 70 }, start: '2026-11-16',
    bw: [{ d: '2026-11-20', kg: 82.4 }],
    log: {
      '1-1': { started: Date.parse('2026-11-16T18:00:00Z'), done: Date.parse('2026-11-16T19:10:00Z'), ex: {
        'main-S': { sets: [{ kg: 100, reps: 6, rir: '', ok: true }, { kg: '100', reps: '7', ok: true }, { kg: 100, reps: 6, ok: false }], note: 'Pesado' },
        rdl: { sets: [{ kg: 80, reps: 12, rir: 4, ok: true }] },
        'plancha-copenhagen': { sets: [{ reps: 30, ok: true }] },
        'cosa-rara': { sets: [{ kg: 10, reps: 10, ok: true }] },
      } },
      '1-2': { ex: { 'main-B': { sets: [{ kg: 80, reps: 6 }] } } },             // nothing completed: no session
    },
  };
  const r = fromEntreno(blob, 'u1');

  it('one session per day with completed sets, dated when it was trained', () => {
    expect(r.sessions).toHaveLength(1);
    expect(r.sessions[0]).toMatchObject({ name: 'Semana 1, Sentadilla', status: 'done', duration_s: 4200, started_at: '2026-11-16T18:00:00.000Z' });
  });
  it('only completed sets, with numbers parsed and the exercise named', () => {
    expect(r.sets.map(s => [s.exercise, s.load_kg, s.reps, s.rir, s.duration_s])).toEqual([
      ['Sentadilla trasera', 100, 6, null, null], ['Sentadilla trasera', 100, 7, null, null],
      ['RDL', 80, 12, 4, null], ['Plancha Copenhagen', null, null, null, 30], ['Cosa rara', 10, 10, null, null],
    ]);
  });
  it('keeps training maxes and bodyweight', () => {
    expect(r.tests).toContainEqual({ id: expect.any(String), exercise: 'Sentadilla trasera', kind: 'tm', value: 150, tested_on: '2026-11-16' });
    expect(r.bodyweight).toEqual([{ id: expect.any(String), value: 82.4, measured_on: '2026-11-20' }]);
  });
  it('gives the same ids every run, so importing twice does not duplicate', () => {
    const again = fromEntreno(blob, 'u1');
    expect(again.sets.map(s => s.id)).toEqual(r.sets.map(s => s.id));
    expect(r.sessions[0]!.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(fromEntreno(blob, 'u2').sessions[0]!.id).not.toBe(r.sessions[0]!.id);
  });
});

describe('training load', () => {
  it('ACWR needs 28 days and compares the last week with the 4-week average', () => {
    const days = Array.from({ length: 28 }, (_, i) => {
      const d = new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10);
      return { day: d, rpe: 5, duration_s: i >= 21 ? 7200 : 3600 }; // last week doubled
    });
    // chronic = 21×300 + 7×600 = 10500 → 2625/week; acute = 4200 → 1.6
    expect(acwr(days, '2026-11-28')).toBe(1.6);
    expect(acwr(days.slice(20), '2026-11-28')).toBeNull();
  });
});
