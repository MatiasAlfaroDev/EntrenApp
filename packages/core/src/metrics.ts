// The metric vocabulary shared by both apps and the database (exercises.metrics, set_logs columns).
// Metric units only: kg, cm, m, seconds.

export const METRICS = [
  'load', 'reps', 'rpe', 'rir', 'duration', 'distance', 'speed',
  'heart_rate', 'height', 'calories', 'rounds', 'side', 'custom',
] as const;
export type Metric = (typeof METRICS)[number];

/** set_logs column that stores each metric (custom lives in extra.custom) */
export const METRIC_COLUMN = {
  load: 'load_kg', reps: 'reps', rpe: 'rpe', rir: 'rir', duration: 'duration_s',
  distance: 'distance_m', speed: 'speed_ms', heart_rate: 'heart_rate_avg', height: 'height_cm',
  calories: 'calories', rounds: 'rounds', side: 'side', custom: null,
} as const satisfies Record<Metric, string | null>;

export const METRIC_LABEL: Record<Metric, { label: string; unit: string }> = {
  load: { label: 'Peso', unit: 'kg' },
  reps: { label: 'Reps', unit: '' },
  rpe: { label: 'RPE', unit: '' },
  rir: { label: 'RIR', unit: '' },
  duration: { label: 'Tiempo', unit: '' },
  distance: { label: 'Distancia', unit: 'm' },
  speed: { label: 'Velocidad', unit: 'm/s' },
  heart_rate: { label: 'FC media', unit: 'ppm' },
  height: { label: 'Altura', unit: 'cm' },
  calories: { label: 'Calorías', unit: 'kcal' },
  rounds: { label: 'Rondas', unit: '' },
  side: { label: 'Lado', unit: '' },
  custom: { label: 'Nota', unit: '' },
};

export function isMetric(x: string): x is Metric {
  return (METRICS as readonly string[]).includes(x);
}

/** Parses user input that may use a decimal comma ("82,5"). Returns null when empty or invalid. */
export function parseNum(v: unknown): number | null {
  const s = String(v ?? '').replace(',', '.').trim();
  if (s === '') return null;
  const n = Number.parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

/** "1:05", "4:32.5", "1:02:10" or plain seconds → seconds */
export function parseDuration(v: string): number | null {
  const s = v.trim().replace(',', '.');
  if (!s) return null;
  const parts = s.split(':');
  if (parts.length > 3 || parts.some(p => p === '' || Number.isNaN(Number(p)))) return null;
  return parts.reduce((acc, p) => acc * 60 + Number(p), 0);
}

const nf = (d: number) => new Intl.NumberFormat('es', { maximumFractionDigits: d });

/** 82.5 → "82,5" */
export const fmtNum = (n: number, digits = 2) => nf(digits).format(n);

/** seconds → "45 s", "4:05", "1:02:10" */
export function fmtDuration(sec: number): string {
  const t = Math.round(sec * 10) / 10;
  if (t < 60) return `${fmtNum(t, 1)} s`;
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = Math.round(t % 60);
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** metres → "400 m" or "5,2 km" */
export const fmtDistance = (m: number) => (m >= 1000 ? `${fmtNum(m / 1000, 2)} km` : `${fmtNum(m, 0)} m`);

/** pace in seconds per km → "4:35 /km" */
export function pacePerKm(distanceM: number, durationS: number): number | null {
  return distanceM > 0 && durationS > 0 ? (durationS / distanceM) * 1000 : null;
}
export const fmtPace = (secPerKm: number) => `${fmtDuration(secPerKm)} /km`;
