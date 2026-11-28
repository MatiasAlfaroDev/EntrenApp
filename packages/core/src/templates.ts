// Starter templates built from the generic pieces. Template #1 is the original single-file app's
// 23-week powerlifting program (index.html, baseSession); the running plan shows the same model
// carries distance and pace work.
//
// ponytail: the original auto-adjusted kilos from each AMRAP (+1 % TM per extra rep) and re-based
// the TM on the last AMRAP's e1RM for the peak. Prescriptions here are static % of TM with "N+"
// AMRAP targets; the coach updates the athlete's TM mark between phases. Model autoregulation as
// its own target kind if coaches ask for it.

import type { Metric } from './metrics';
import type { SetPrescription, Target } from './prescription';

export type TplItem = { exercise: string; metrics: Metric[]; sets: SetPrescription[] };
export type TplBlock = { type: 'straight' | 'interval' | 'note'; rest_s?: number; rounds?: number; notes?: string; items?: TplItem[] };
export type TplWorkout = { week: number; day: number; name: string; blocks: TplBlock[] };
export type Template = { name: string; sport: string; weeks: number; description: string; workouts: TplWorkout[] };

const LIFT = { S: 'Sentadilla trasera', B: 'Press de banca', D: 'Peso muerto', O: 'Press militar' } as const;
type L = keyof typeof LIFT;
const DAYNAME: Record<number, string> = { 1: 'Sentadilla', 2: 'Banca', 3: 'Peso muerto', 4: 'Press', 5: 'Trabajo general' };
const KRR: Metric[] = ['load', 'reps', 'rir'];

const BASE: Record<number, { main: L; v: string; acc: [string, 's'?][] }> = {
  1: { main: 'S', v: 'RDL', acc: [['Remo con barra'], ['Sentadilla sumo goblet profunda, pausa 2 s'], ['Sentadilla búlgara en hack'], ['Pallof press'], ['Elevaciones laterales']] },
  2: { main: 'B', v: 'Press militar de pie, agarre ancho', acc: [['Press francés'], ['Curl martillo'], ['Face pull'], ['Jalón al pecho'], ['Aperturas con mancuerna']] },
  3: { main: 'D', v: 'Sentadilla frontal', acc: [['Remo con pecho apoyado'], ['Curl femoral'], ['Plancha Copenhagen', 's'], ['Rueda abdominal'], ['Extensión de espalda con peso'], ['Elevaciones laterales']] },
  4: { main: 'O', v: 'Banca agarre cerrado', acc: [['Press JM'], ['Curl con barra'], ['Pájaros con mancuerna'], ['Dominadas']] },
};
const PEAK: Record<number, { main: L; vars: string[]; acc: [string, 's'?][] }> = {
  1: { main: 'S', vars: ['Peso muerto con pausa a 2-3 cm del piso', 'Sentadilla con pausa larga (3 s)'], acc: [['Remo con barra'], ['Sentadilla sumo goblet profunda, pausa 2 s']] },
  2: { main: 'B', vars: ['Press desde pines a la altura de la frente', 'Spoto press'], acc: [['Press francés'], ['Face pull']] },
  3: { main: 'D', vars: ['Sentadilla desde pines abajo', 'Peso muerto agarre de arranque'], acc: [['Remo con pecho apoyado'], ['Plancha Copenhagen', 's']] },
  4: { main: 'O', vars: ['Banca con pausa en el punto de estancamiento', 'Press tras nuca'], acc: [['Press JM'], ['Rotación externa con banda']] },
};
const GPP = 'Trabajo general: McGill 3 (3 rondas, 5 × 10 s por posición), trineo o paseo del granjero (6-8 tramos de 20-30 m), sentadilla cosaca (2 × 8 por lado), band pull-apart (3 × 20).';

const tm = (pct: number): Target => ({ pct, of: 'tm', round: 5 });
const rep = (n: number, s: SetPrescription) => Array.from({ length: n }, () => ({ ...s }));
const item = (exercise: string, sets: SetPrescription[], metrics = KRR): TplItem => ({ exercise, metrics, sets });
const straight = (rest_s: number, ...items: TplItem[]): TplBlock => ({ type: 'straight', rest_s, items });
const accItem = (name: string, unit: 's' | undefined, n: number, reps: string, rir: number) =>
  unit === 's' ? item(name, rep(n, { duration: '20-30 s' }), ['duration']) : item(name, rep(n, { reps, rir }));

/** Main lift: N sets at % TM, the last one AMRAP ("5+") aiming at RIR 1 */
const mainLift = (l: L, n: number, pct: number, reps: number) =>
  item(LIFT[l], [...rep(n - 1, { load: tm(pct), reps, rir: 1 }), { load: tm(pct), reps: `${reps}+`, rir: 1 }]);

function phase(w: number) {
  if (w <= 9) return { p: 'base' as const, wave: Math.ceil(w / 3), k: ((w - 1) % 3) + 1 };
  if (w === 10) return { p: 'deload' as const, wave: 0, k: 0 };
  if (w <= 19) { const x = w - 10; return { p: 'peak' as const, wave: Math.ceil(x / 3), k: ((x - 1) % 3) + 1 }; }
  return { p: 'taper' as const, wave: w - 19, k: 0 };
}

function plDay(w: number, d: number): TplBlock[] {
  if (d === 5) return [{ type: 'note', notes: GPP }];
  const P = phase(w);
  if (P.p === 'base') {
    const T = BASE[d]!, i = P.wave - 1, k = P.k - 1;
    return [
      straight(240, mainLift(T.main, [4, 5, 6][i]!, [0.65, 0.7, 0.75][i]!, [6, 5, 4][i]!)),
      straight(180, item(T.v, rep([3, 4, 5][k]!, { reps: [12, 10, 8][i]!, rir: [4, 3, 2][k]! }))),
      straight(90, ...T.acc.map(([nm, u]) => accItem(nm, u, [[2, 3, 4], [3, 4, 5], [3, 4, 5]][i]![k]!, ['12-15', '10-12', '8-10'][i]!, 1))),
    ];
  }
  if (P.p === 'peak') {
    const T = PEAK[d]!, i = P.wave - 1, k = P.k - 1;
    return [
      straight(240, mainLift(T.main, [5, 3, 1][k]!, [0.8, 0.85, 0.9][i]!, [3, 2, 1][i]!)),
      straight(180, ...T.vars.map(v => item(v, rep([4, 3, 2][k]!, { reps: [6, 5, 4][i]!, rir: [4, 3, 2][k]! })))),
      P.wave < 3 ? straight(90, ...T.acc.map(([nm, u]) => accItem(nm, u, 3, '8-12', 2))) : { type: 'note', notes: 'Sin accesorios esta ola.' },
    ];
  }
  if (P.p === 'deload') {
    const T = BASE[d]!;
    return [straight(180, item(LIFT[T.main], rep(3, { load: tm(0.6), reps: 5, rir: 3 }))), straight(120, item(T.v, rep(2, { reps: 8, rir: 4 })))];
  }
  // Taper: weeks 20-22 a heavy top set and back-offs, week 23 competition week
  const t = P.wave;
  if (t === 4) return d <= 2 ? [straight(180, item(LIFT[d === 1 ? 'S' : 'B'], rep(3, { load: tm(0.6), reps: 5, rir: 4 })))] : [{ type: 'note', notes: 'Descanso. Competencia esta semana.' }];
  const n = [4, 3, 2][t - 1]!, top = [0.875, 0.9, 0.925][t - 1]!, reps = [3, 2, 1][t - 1]!;
  if (d <= 3) {
    const l = ({ 1: 'S', 2: 'B', 3: 'D' } as const)[d as 1 | 2 | 3];
    const blocks: TplBlock[] = [
      straight(240, item(LIFT[l], [{ load: tm(top), reps, rir: 1 }, ...rep(n, { load: tm(top * 0.9), reps, rir: 2 })])),
      straight(150, ...(t < 3 ? PEAK[d]!.vars : PEAK[d]!.vars.slice(0, 1)).map(v => item(v, rep(n, { reps: n, rir: 3 })))),
    ];
    if (d === 3) blocks.push(straight(180, item(LIFT.S, rep(3, { load: tm(0.75), reps: [4, 3, 2][t - 1]!, rir: 3 }))));
    return blocks;
  }
  return [straight(180, item(LIFT.B, rep(3, { load: tm(0.75), reps: [4, 3, 2][t - 1]!, rir: 3 }))), { type: 'note', notes: 'Sin press militar en la puesta a punto.' }];
}

export function powerliftingTemplate(): Template {
  const workouts: TplWorkout[] = [];
  for (let w = 1; w <= 23; w++) for (let d = 1; d <= 5; d++) workouts.push({ week: w, day: d, name: DAYNAME[d]!, blocks: plDay(w, d) });
  return {
    name: 'Powerlifting 23 semanas', sport: 'powerlifting', weeks: 23, workouts,
    description: 'Base (1-9), descarga (10), pico (11-19) y puesta a punto (20-23). Porcentajes del máximo de trabajo (TM); la última serie del básico es AMRAP.',
  };
}

/** 5 km in 8 weeks: intervals at % of 5 km pace, an easy run, a long run */
export function runningTemplate(): Template {
  const workouts: TplWorkout[] = [];
  const RUN: Metric[] = ['distance', 'duration', 'heart_rate'];
  for (let w = 1; w <= 8; w++) {
    const reps = Math.min(5 + w, 12), pct = w <= 4 ? 1.0 : 0.97;
    workouts.push({ week: w, day: 1, name: 'Intervalos', blocks: [
      { type: 'note', notes: 'Entrada en calor: 10 min trote suave y 4 progresivos.' },
      { type: 'interval', rest_s: 90, rounds: reps, items: [item('Series en pista', rep(reps, { distance: 400, duration: { pct, of: '5k' } }), RUN)] },
    ] });
    workouts.push({ week: w, day: 3, name: 'Rodaje suave', blocks: [
      straight(0, item('Carrera', [{ duration: 1500 + w * 150, heart_rate: { pct: 0.75, of: 'max_hr' } }], RUN)),
    ] });
    workouts.push({ week: w, day: 6, name: 'Fondo', blocks: [
      straight(0, item('Carrera', [{ distance: w === 8 ? 5000 : 5000 + w * 750 }], RUN)),
    ] });
  }
  return {
    name: '5 km en 8 semanas', sport: 'running', weeks: 8, workouts,
    description: 'Tres días: series de 400 m al ritmo de tu test de 5 km, rodaje suave por pulso y fondo. Necesita las marcas 5 km y FC máxima.',
  };
}
