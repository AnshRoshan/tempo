import { accountStorageKey } from './accountStorage';
import type { ActivityType, TrainingProfile, UnitSystem } from './tempoTypes';
import { addDays, countLoggedSets, isMeaningfulLog, isValidDateKey, pad2 } from './tempoLogic';

export interface GpsPoint {
  lat: number;
  lng: number;
  alt?: number;
  t: number;
}

export interface ActivityRecord {
  id: string;
  dateKey: string;
  type: ActivityType;
  title: string;
  source: 'gps' | 'manual' | 'gpx' | 'google-fit';
  durationSec: number;
  distanceKm: number;
  kcal: number;
  steps?: number;
  avgPaceSecPerKm?: number;
  elevationGainM?: number;
  points?: GpsPoint[];
  createdAt: string;
}

export interface MealEntry {
  id: string;
  name: string;
  slot: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  time: string;
}

export interface DailyWellness {
  dateKey: string;
  steps: number;
  waterMl: number;
  waterGoalMl: number;
  sleepHours: number;
  sleepQuality: number; // 0..5 (0 = not logged)
  soreness: number; // 1..5 (1 = fresh, 5 = very sore)
  stress: number; // 1..5 (1 = calm, 5 = very stressed)
  motivation: number; // 1..5 (1 = low, 5 = high)
  bedTime: string;
  wakeTime: string;
  fastingActive: boolean;
  fastingStartIso: string;
  fastingHoursGoal: number;
  meals: MealEntry[];
}

export interface ExtrasStore {
  version: 1;
  units: UnitSystem;
  calorieGoal: number;
  proteinGoal: number;
  waterGoalMl: number;
  stepGoal: number;
  pinHash: string;
  pinSalt: string;
  wellnessByProfile: Record<string, Record<string, DailyWellness>>;
  activitiesByProfile: Record<string, ActivityRecord[]>;
}

export const EXTRAS_STORAGE_KEY = 'tempo.fitness.extras.v1';

export const ACTIVITY_META: Record<
  ActivityType,
  { label: string; met: number; color: string; stepsPerKm: number }
> = {
  walk: { label: 'Walk', met: 3.5, color: '#2b6cb0', stepsPerKm: 1320 },
  run: { label: 'Run', met: 9.0, color: '#c05621', stepsPerKm: 1050 },
  cycle: { label: 'Cycle', met: 7.5, color: '#2f855a', stepsPerKm: 0 },
  hiit: { label: 'HIIT', met: 8.5, color: '#b83280', stepsPerKm: 0 },
  yoga: { label: 'Yoga / Mobility', met: 2.8, color: '#6b46c1', stepsPerKm: 0 },
  swim: { label: 'Swim', met: 7.0, color: '#0987a0', stepsPerKm: 0 },
  sport: { label: 'Sport / Game', met: 7.2, color: '#975a16', stepsPerKm: 900 },
  other: { label: 'Activity', met: 4.5, color: '#4a5568', stepsPerKm: 600 },
};

export interface GoalTemplate {
  id: string;
  title: string;
  tag: string;
  description: string;
  goal: TrainingProfile['goal'];
  level: TrainingProfile['level'];
  routine: TrainingProfile['routine'];
  pair: TrainingProfile['pair'];
  walking: number;
  third: boolean;
  habits: string[];
  exercises: Array<{ name: string; tip: string; sets: number; repsRange: string; perSide: boolean }>;
}

export const NEW_YEAR_TEMPLATES: GoalTemplate[] = [
  {
    id: 'ny-reset-2027',
    title: '2027 Beginner Reset',
    tag: 'New Year',
    description: 'Gentle full-body strength twice a week, daily walks, hydration and sleep check-ins.',
    goal: 'consistency',
    level: 'starting',
    routine: 'strength',
    pair: '1,5',
    walking: 12,
    third: false,
    habits: ['Walk 10+ minutes', 'Drink 2L water', 'Sleep 7+ hours', 'Break up sitting'],
    exercises: [
      { name: 'Morning cat-cow stretch', tip: 'Move slowly with your breath for smooth spine mobility.', sets: 1, repsRange: '8–10', perSide: false },
    ],
  },
  {
    id: 'ny-strength-build',
    title: 'Home Strength Builder',
    tag: 'Strength',
    description: '3 non-consecutive strength days a week using bodyweight & optional dumbbells.',
    goal: 'strength',
    level: 'some',
    routine: 'strength',
    pair: '1,3,5',
    walking: 15,
    third: true,
    habits: ['Hit protein target', 'Drink 2.5L water', 'Log workout sets', 'Stretch 5 min'],
    exercises: [
      { name: 'Incline or floor push-up', tip: 'Keep ribs down and elbows ~45° from torso.', sets: 2, repsRange: '8–12', perSide: false },
      { name: 'Split squat', tip: 'Hold a wall if needed for balance; control the descent.', sets: 2, repsRange: '6–10', perSide: true },
      { name: 'Backpack / band row', tip: 'Squeeze shoulder blades together at the top.', sets: 2, repsRange: '8–12', perSide: false },
    ],
  },
  {
    id: 'ny-walk-lean',
    title: 'Daily Walking & Lean Habits',
    tag: 'Cardio',
    description: 'Low-impact daily walking plan focused on step count, water and regular meals.',
    goal: 'walking',
    level: 'returning',
    routine: 'walking',
    pair: '2,6',
    walking: 25,
    third: false,
    habits: ['8,000+ steps', '20 min outdoor walk', 'Drink 2.5L water', 'Balanced dinner'],
    exercises: [],
  },
  {
    id: 'ny-couch-5k',
    title: 'Walk-to-5K Foundation',
    tag: 'Running',
    description: 'Run-walk intervals 3x weekly tracked with GPS pace, distance and splits.',
    goal: 'walking',
    level: 'returning',
    routine: 'custom',
    pair: '1,3,5',
    walking: 20,
    third: true,
    habits: ['Log GPS route', '5 min ankle warm-up', 'Hydrate before run', 'Easy recovery walk'],
    exercises: [
      { name: 'Run/walk interval', tip: 'Alternate 1 min easy jog with 2 min brisk walk.', sets: 3, repsRange: '5–8 min', perSide: false },
      { name: 'Single-leg calf raise', tip: 'Build resilient tendons for running.', sets: 2, repsRange: '10–12', perSide: true },
      { name: 'Side plank', tip: 'Keep hips lifted and neck neutral.', sets: 2, repsRange: '20–30 s', perSide: true },
    ],
  },
  {
    id: 'ny-desk-mobility',
    title: 'Desk Posture & Mobility',
    tag: 'Mobility',
    description: 'Short posture, hip, and thoracic resets designed for long desk or study days.',
    goal: 'consistency',
    level: 'returning',
    routine: 'custom',
    pair: '2,4,6',
    walking: 10,
    third: false,
    habits: ['Hourly stand break', 'Open chest stretch', 'Screen break at 13:00', 'Evening wind-down'],
    exercises: [
      { name: 'Thoracic wall rotation', tip: 'Keep hips square while opening chest gently.', sets: 2, repsRange: '6–8', perSide: true },
      { name: '90/90 hip switch', tip: 'Smooth controlled rotation across both hips.', sets: 2, repsRange: '6–10', perSide: false },
      { name: 'Chin tuck hold', tip: 'Draw chin straight back without tilting head down.', sets: 2, repsRange: '8–10', perSide: false },
    ],
  },
  {
    id: 'ny-hiit-core',
    title: 'Express HIIT & Core',
    tag: 'Energy',
    description: 'Short 15-minute circuits paired with the built-in Tabata & EMOM interval timer.',
    goal: 'strength',
    level: 'some',
    routine: 'custom',
    pair: '1,3,5',
    walking: 15,
    third: true,
    habits: ['Use interval timer', 'Cool-down breathing', 'Drink 2.5L water', 'Protein after workout'],
    exercises: [
      { name: 'Step-back burpee / sprawl', tip: 'Step back quietly to protect joints; raise speed as fit.', sets: 3, repsRange: '30–40 s', perSide: false },
      { name: 'Dead bug', tip: 'Press lower back gently into the floor as limbs extend.', sets: 2, repsRange: '8–10', perSide: true },
      { name: 'Mountain climber', tip: 'Drive knees smoothly without bouncing hips.', sets: 3, repsRange: '30 s', perSide: false },
    ],
  },
];

export interface TimerPreset {
  id: string;
  name: string;
  workSec: number;
  restSec: number;
  rounds: number;
  note: string;
}

export const WORKOUT_TIMER_PRESETS: TimerPreset[] = [
  { id: 'ny7', name: 'New Year 7-Min', workSec: 30, restSec: 15, rounds: 9, note: 'Full-body wake-up circuit' },
  { id: 'tabata', name: 'Tabata 20/10', workSec: 20, restSec: 10, rounds: 8, note: 'Classic 4-min burst' },
  { id: 'emom10', name: 'EMOM 10', workSec: 45, restSec: 15, rounds: 10, note: 'Steady minute-on-the-minute' },
  { id: 'hiit40', name: 'Conditioning 40/20', workSec: 40, restSec: 20, rounds: 6, note: 'Cardio & core stamina' },
  { id: 'mob5', name: 'Mobility Flow', workSec: 45, restSec: 15, rounds: 5, note: 'Easy joints & posture' },
];

export const blankWellness = (dateKey: string, waterGoalMl = 2500): DailyWellness => ({
  dateKey,
  steps: 0,
  waterMl: 0,
  waterGoalMl,
  sleepHours: 0,
  sleepQuality: 0,
  soreness: 2,
  stress: 2,
  motivation: 4,
  bedTime: '23:00',
  wakeTime: '07:00',
  fastingActive: false,
  fastingStartIso: '',
  fastingHoursGoal: 16,
  meals: [],
});

export const defaultExtrasStore = (): ExtrasStore => ({
  version: 1,
  units: 'metric',
  calorieGoal: 2100,
  proteinGoal: 120,
  waterGoalMl: 2500,
  stepGoal: 8000,
  pinHash: '',
  pinSalt: '',
  wellnessByProfile: {},
  activitiesByProfile: {},
});

export const loadExtrasStore = (uid?: string): ExtrasStore => {
  try {
    const raw = localStorage.getItem(accountStorageKey(EXTRAS_STORAGE_KEY, uid));
    if (!raw) return defaultExtrasStore();
    const p = JSON.parse(raw) as Partial<ExtrasStore>;
    return {
      version: 1,
      units: p.units === 'imperial' ? 'imperial' : 'metric',
      calorieGoal: clampInt(p.calorieGoal, 1000, 6000, 2100),
      proteinGoal: clampInt(p.proteinGoal, 30, 400, 120),
      waterGoalMl: clampInt(p.waterGoalMl, 500, 8000, 2500),
      stepGoal: clampInt(p.stepGoal, 1000, 50000, 8000),
      pinHash: typeof p.pinHash === 'string' ? p.pinHash.slice(0, 128) : '',
      pinSalt: typeof p.pinSalt === 'string' ? p.pinSalt.slice(0, 64) : '',
      wellnessByProfile:
        p.wellnessByProfile && typeof p.wellnessByProfile === 'object' ? p.wellnessByProfile : {},
      activitiesByProfile:
        p.activitiesByProfile && typeof p.activitiesByProfile === 'object' ? p.activitiesByProfile : {},
    };
  } catch {
    return defaultExtrasStore();
  }
};

export const saveExtrasStore = (extras: ExtrasStore, uid?: string): void => {
  try {
    localStorage.setItem(accountStorageKey(EXTRAS_STORAGE_KEY, uid), JSON.stringify(extras));
  } catch {
    // Ignore storage quota issues
  }
};

function clampInt(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/** Great-circle Haversine distance in kilometers. */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return R * c;
}

export function totalRouteDistanceKm(points: GpsPoint[]): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const seg = haversineKm(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng);
    // Filter tiny GPS jitter (< 2m) and impossible jumps (> 2km in a single sample)
    if (seg >= 0.002 && seg <= 2) {
      total += seg;
    }
  }
  return total;
}

export function computeElevationGainM(points: GpsPoint[]): number {
  let gain = 0;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1].alt;
    const curr = points[i].alt;
    if (typeof prev === 'number' && typeof curr === 'number' && curr > prev + 0.5 && curr - prev < 50) {
      gain += curr - prev;
    }
  }
  return Math.round(gain);
}

/** Estimate calories burned using MET × weight(kg) × hours. */
export function estimateKcal(type: ActivityType, durationSec: number, weightKg = 70): number {
  const safeWeight = Number.isFinite(weightKg) && weightKg >= 25 && weightKg <= 350 ? weightKg : 70;
  const hours = Math.max(0, durationSec) / 3600;
  const met = ACTIVITY_META[type]?.met ?? 4.0;
  return Math.round(met * safeWeight * hours);
}

export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(sec)}` : `${pad2(m)}:${pad2(sec)}`;
}

export function formatDistance(km: number, units: UnitSystem = 'metric'): string {
  if (units === 'imperial') return `${(km * 0.621371).toFixed(2)} mi`;
  return `${km.toFixed(2)} km`;
}

export function formatPace(secPerKm: number | undefined, units: UnitSystem = 'metric'): string {
  if (!secPerKm || !Number.isFinite(secPerKm) || secPerKm <= 0 || secPerKm > 3600) {
    return units === 'imperial' ? '— /mi' : '— /km';
  }
  const perUnit = units === 'imperial' ? secPerKm / 0.621371 : secPerKm;
  const m = Math.floor(perUnit / 60);
  const s = Math.round(perUnit % 60);
  return `${m}:${pad2(s)} ${units === 'imperial' ? '/mi' : '/km'}`;
}

export function computeSleepHours(bedTime: string, wakeTime: string): number {
  const m1 = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(bedTime);
  const m2 = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(wakeTime);
  if (!m1 || !m2) return 0;
  const startMin = Number(m1[1]) * 60 + Number(m1[2]);
  const endMin = Number(m2[1]) * 60 + Number(m2[2]);
  let diff = endMin - startMin;
  if (diff <= 0) diff += 1440;
  return Math.round((diff / 60) * 10) / 10;
}

/** Compute daily readiness score (0..100) from sleep, soreness, stress, motivation. */
export function computeReadinessScore(w: Pick<DailyWellness, 'sleepHours' | 'sleepQuality' | 'soreness' | 'stress' | 'motivation'>): {
  score: number;
  label: string;
  guidance: string;
} {
  const sleepPts = w.sleepHours > 0 ? Math.min(35, Math.round((w.sleepHours / 8) * 35)) : 22;
  const qualPts = w.sleepQuality > 0 ? Math.round((w.sleepQuality / 5) * 20) : 12;
  const sorenessPts = Math.round(((6 - Math.min(5, Math.max(1, w.soreness))) / 5) * 15);
  const stressPts = Math.round(((6 - Math.min(5, Math.max(1, w.stress))) / 5) * 15);
  const motPts = Math.round((Math.min(5, Math.max(1, w.motivation)) / 5) * 15);
  const score = Math.min(100, Math.max(0, sleepPts + qualPts + sorenessPts + stressPts + motPts));
  if (score >= 78) {
    return {
      score,
      label: 'Ready to push',
      guidance: 'Great recovery signals. Good day for full sets or an extra brisk walk.',
    };
  }
  if (score >= 55) {
    return {
      score,
      label: 'Steady day',
      guidance: 'Stick with your planned session at a comfortable, smooth effort.',
    };
  }
  return {
    score,
    label: 'Go gentle',
    guidance: 'Prioritize sleep, hydration, mobility, or an easy conversation-pace walk today.',
  };
}

/** Mifflin-St Jeor BMR & TDEE estimator. */
export function calculateBmrTdee(params: {
  weightKg: number;
  heightCm: number;
  age: number;
  sex: 'male' | 'female' | 'neutral';
  activityFactor: number;
}): { bmr: number; tdee: number; bmi: number; bmiCategory: string } | null {
  const { weightKg, heightCm, age, sex, activityFactor } = params;
  if (
    !Number.isFinite(weightKg) ||
    !Number.isFinite(heightCm) ||
    !Number.isFinite(age) ||
    weightKg < 25 ||
    heightCm < 95 ||
    age < 15
  ) {
    return null;
  }
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  const offset = sex === 'male' ? 5 : sex === 'female' ? -161 : -78;
  const bmr = Math.round(base + offset);
  const tdee = Math.round(bmr * Math.min(2.2, Math.max(1.2, activityFactor)));
  const hM = heightCm / 100;
  const bmi = Math.round((weightKg / (hM * hM)) * 10) / 10;
  const bmiCategory =
    bmi < 18.5 ? 'Below typical range' : bmi < 25 ? 'Typical range' : bmi < 30 ? 'Elevated range' : 'High range';
  return { bmr, tdee, bmi, bmiCategory };
}

/** Epley 1-Rep Max estimate. */
export function estimateOneRepMax(weight: number, reps: number): number {
  if (!Number.isFinite(weight) || !Number.isFinite(reps) || weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weight * 10) / 10;
  return Math.round(weight * (1 + Math.min(30, reps) / 30) * 10) / 10;
}

/** Estimated heart rate zones using 220 - age. */
export function calculateHrZones(age: number): Array<{ zone: string; label: string; min: number; max: number }> {
  const safeAge = Number.isFinite(age) && age >= 15 && age <= 100 ? age : 30;
  const maxHr = 220 - safeAge;
  return [
    { zone: 'Z1', label: 'Recovery', min: Math.round(maxHr * 0.5), max: Math.round(maxHr * 0.6) },
    { zone: 'Z2', label: 'Aerobic base', min: Math.round(maxHr * 0.6), max: Math.round(maxHr * 0.7) },
    { zone: 'Z3', label: 'Tempo', min: Math.round(maxHr * 0.7), max: Math.round(maxHr * 0.8) },
    { zone: 'Z4', label: 'Threshold', min: Math.round(maxHr * 0.8), max: Math.round(maxHr * 0.9) },
    { zone: 'Z5', label: 'Max effort', min: Math.round(maxHr * 0.9), max: maxHr },
  ];
}

export function generateGpx(activity: ActivityRecord): string {
  const safeTitle = activity.title.replace(/[<>&"']/g, ' ');
  const pts = (activity.points || [])
    .map(
      (p) =>
        `      <trkpt lat="${p.lat.toFixed(6)}" lon="${p.lng.toFixed(6)}">${
          typeof p.alt === 'number' ? `<ele>${p.alt.toFixed(1)}</ele>` : ''
        }<time>${new Date(p.t).toISOString()}</time></trkpt>`
    )
    .join('\n');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Tempo Fitness Journal" xmlns="http://www.topografix.com/GPX/1/1">',
    '  <trk>',
    `    <name>${safeTitle}</name>`,
    `    <type>${activity.type}</type>`,
    '    <trkseg>',
    pts,
    '    </trkseg>',
    '  </trk>',
    '</gpx>',
  ].join('\n');
}

/** Downsample GPS points cleanly so routes stay fast & fit easily inside Firestore/localStorage. */
export function downsamplePoints(points: GpsPoint[], maxPoints = 180): GpsPoint[] {
  if (points.length <= maxPoints) return points;
  const step = (points.length - 1) / (maxPoints - 1);
  const out: GpsPoint[] = [];
  for (let i = 0; i < maxPoints; i++) {
    out.push(points[Math.round(i * step)]);
  }
  return out;
}

/** Safe regex-based GPX parser compatible with Google Fit, Health Connect, Strava & Garmin exports. */
export function parseGpxPoints(xmlText: string): { title: string; points: GpsPoint[]; dateKey: string | null } {
  const nameMatch = /<name[^>]*>([^<]{1,80})<\/name>/i.exec(xmlText);
  const title = nameMatch ? nameMatch[1].trim() : 'Imported GPX route';
  const points: GpsPoint[] = [];
  const trkptRegex = /<trkpt\b([^>]*)>([\s\S]*?)<\/trkpt>/gi;
  let match: RegExpExecArray | null;
  let count = 0;
  while ((match = trkptRegex.exec(xmlText)) !== null && count < 10000) {
    const attrs = match[1];
    const body = match[2];
    const latM = /lat=["'](-?\d+(?:\.\d+)?)["']/i.exec(attrs);
    const lonM = /lon=["'](-?\d+(?:\.\d+)?)["']/i.exec(attrs);
    if (!latM || !lonM) continue;
    const lat = Number(latM[1]);
    const lng = Number(lonM[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
    const eleM = /<ele>(-?\d+(?:\.\d+)?)<\/ele>/i.exec(body);
    const timeM = /<time>([^<]+)<\/time>/i.exec(body);
    const t = timeM ? Date.parse(timeM[1]) : Date.now() + count * 1000;
    points.push({
      lat,
      lng,
      alt: eleM ? Number(eleM[1]) : undefined,
      t: Number.isFinite(t) ? t : Date.now() + count * 1000,
    });
    count++;
  }
  const dateKey = points.length > 0 ? new Date(points[0].t).toISOString().slice(0, 10) : null;
  return { title, points, dateKey: dateKey && isValidDateKey(dateKey) ? dateKey : null };
}

export interface ImportedFitRow {
  dateKey: string;
  steps: number;
  distanceKm: number;
  kcal: number;
  activeMinutes: number;
}

/** Parse Google Fit Takeout "Daily activity metrics.csv" safely. */
export function parseGoogleFitCsv(csvText: string): ImportedFitRow[] {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const header = splitCsvLine(lines[0]).map((h) => h.toLowerCase().trim());
  const dateIdx = header.findIndex((h) => h.includes('date'));
  const stepsIdx = header.findIndex((h) => h.includes('step'));
  const distIdx = header.findIndex((h) => h.includes('distance'));
  const calIdx = header.findIndex((h) => h.includes('calorie'));
  const minIdx = header.findIndex((h) => h.includes('move minute') || h.includes('active minute') || h.includes('minutes'));
  if (dateIdx === -1) return [];

  const rows: ImportedFitRow[] = [];
  for (let i = 1; i < Math.min(lines.length, 400); i++) {
    const cols = splitCsvLine(lines[i]);
    const rawDate = (cols[dateIdx] || '').trim().slice(0, 10);
    if (!isValidDateKey(rawDate)) continue;
    const steps = stepsIdx >= 0 ? Math.max(0, Math.round(Number(cols[stepsIdx]) || 0)) : 0;
    const rawDist = distIdx >= 0 ? Number(cols[distIdx]) || 0 : 0;
    // Google Fit CSV exports distance in meters when header includes (m)
    const distKm = header[distIdx]?.includes('(m') || rawDist > 200 ? rawDist / 1000 : rawDist;
    const kcal = calIdx >= 0 ? Math.max(0, Math.round(Number(cols[calIdx]) || 0)) : 0;
    const activeMinutes = minIdx >= 0 ? Math.max(0, Math.round(Number(cols[minIdx]) || 0)) : 0;
    if (steps || distKm || kcal || activeMinutes) {
      rows.push({
        dateKey: rawDate,
        steps,
        distanceKm: Math.round(distKm * 100) / 100,
        kcal,
        activeMinutes,
      });
    }
  }
  return rows;
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

/** Real streak computation based strictly on recorded logs. */
export function computeStreaks(profile: TrainingProfile, upToKey: string): { current: number; best: number } {
  let best = 0;
  let running = 0;
  for (let i = 0; i < 90; i++) {
    const k = addDays(profile.start, i);
    if (isMeaningfulLog(profile.logs[k])) {
      running++;
      if (running > best) best = running;
    } else {
      running = 0;
    }
  }
  let current = 0;
  let cursor = upToKey;
  if (!isMeaningfulLog(profile.logs[cursor])) {
    // Allow yesterday to still hold an active streak before today's log is saved
    const yest = addDays(cursor, -1);
    if (isMeaningfulLog(profile.logs[yest])) cursor = yest;
  }
  while (cursor >= profile.start && isMeaningfulLog(profile.logs[cursor])) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, best };
}

export interface MilestoneBadge {
  id: string;
  title: string;
  detail: string;
  unlocked: boolean;
  progressText: string;
}

export function computeMilestones(
  profile: TrainingProfile,
  activities: ActivityRecord[],
  wellnessMap: Record<string, DailyWellness>
): MilestoneBadge[] {
  const logs = Object.values(profile.logs).filter(isMeaningfulLog);
  const daysLogged = logs.length;
  const totalMins = logs.reduce((s, l) => s + (Number(l.mins) || 0) + (Number(l.walk) || 0), 0);
  const totalSets = logs.reduce((s, l) => s + countLoggedSets(l), 0);
  const waterGoalDays = Object.values(wellnessMap).filter(
    (w) => w.waterMl >= Math.max(500, w.waterGoalMl)
  ).length;
  const gpsCount = activities.filter((a) => a.distanceKm > 0.05).length;
  const totalSteps = Object.values(wellnessMap).reduce((s, w) => s + (w.steps || 0), 0);

  return [
    {
      id: 'first-step',
      title: 'Day One Started',
      detail: 'Save your first daily check-in.',
      unlocked: daysLogged >= 1,
      progressText: `${Math.min(1, daysLogged)}/1 day`,
    },
    {
      id: 'week-one',
      title: '7-Day Spark',
      detail: 'Log 7 days in your 90-day plan.',
      unlocked: daysLogged >= 7,
      progressText: `${Math.min(7, daysLogged)}/7 days`,
    },
    {
      id: 'mins-100',
      title: '100 Active Minutes',
      detail: 'Record 100 minutes of training or walking.',
      unlocked: totalMins >= 100,
      progressText: `${Math.min(100, totalMins)}/100 min`,
    },
    {
      id: 'sets-25',
      title: 'Strength Builder',
      detail: 'Log 25 strength sets across sessions.',
      unlocked: totalSets >= 25,
      progressText: `${Math.min(25, totalSets)}/25 sets`,
    },
    {
      id: 'first-route',
      title: 'Route Explorer',
      detail: 'Track or import a GPS/cardio route.',
      unlocked: gpsCount >= 1,
      progressText: `${Math.min(1, gpsCount)}/1 route`,
    },
    {
      id: 'hydration-3',
      title: 'Hydration Habit',
      detail: 'Hit your water goal on 3 days.',
      unlocked: waterGoalDays >= 3,
      progressText: `${Math.min(3, waterGoalDays)}/3 days`,
    },
    {
      id: 'steps-50k',
      title: '50K Steps Club',
      detail: 'Sync or log 50,000 total steps.',
      unlocked: totalSteps >= 50000,
      progressText: `${Math.min(50000, totalSteps).toLocaleString()}/50,000`,
    },
    {
      id: 'finisher-90',
      title: '90-Day Finisher',
      detail: 'Complete 60+ logged days in one plan.',
      unlocked: daysLogged >= 60,
      progressText: `${Math.min(60, daysLogged)}/60 days`,
    },
  ];
}

export async function hashPin(pin: string, saltHex?: string): Promise<{ hash: string; salt: string }> {
  const enc = new TextEncoder();
  const saltBytes = saltHex
    ? hexToBytes(saltHex)
    : globalThis.crypto.getRandomValues(new Uint8Array(16));
  const salt = bytesToHex(saltBytes);
  const data = enc.encode(`${salt}:${pin}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return { hash: bytesToHex(new Uint8Array(digest)), salt };
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(Math.floor(hex.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}
