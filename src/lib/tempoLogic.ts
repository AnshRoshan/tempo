import { accountStorageKey } from './accountStorage';
import type {
  CoreExercise,
  CustomExercise,
  DayLog,
  DayPair,
  DayPlanInfo,
  EnergyLevel,
  GoalType,
  LevelType,
  LocalStoreState,
  PhaseInfo,
  RoutineStyle,
  SafetyAnswer,
  SessionStatus,
  ThemeMode,
  TimelineSlot,
  TrainingProfile,
} from './tempoTypes';

export const ID_REGEX = /^[a-zA-Z0-9_-]{1,70}$/;
export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const MAX_NAME_LEN = 42;
export const MAX_HABITS = 6;
export const MAX_HABIT_LEN = 36;
export const MAX_NOTES_LEN = 1200;
export const MAX_CUSTOM_EXERCISES = 12;
export const MAX_EX_NAME_LEN = 48;
export const MAX_EX_TIP_LEN = 240;
export const MAX_EX_RANGE_LEN = 20;

export const LOCAL_STORAGE_KEY = 'tempo.personal.journal.v2';

export const PHASES: PhaseInfo[] = [
  {
    num: '01',
    title: 'Foundation',
    range: 'Days 1–14',
    body: 'One easy set of 5–8, twice a week. Keep several repetitions in reserve. Learn the movement before adding volume.',
  },
  {
    num: '02',
    title: 'Find a rhythm',
    range: 'Days 15–42',
    body: 'If the first fortnight was comfortable, try 1–2 sets of 6–10. An optional third nonconsecutive session is available in Profile.',
  },
  {
    num: '03',
    title: 'Build capacity',
    range: 'Days 43–70',
    body: 'When recovered, work toward 2 sets of 6–12. Change one thing at a time: a repetition, a set, or walking time.',
  },
  {
    num: '04',
    title: 'Stay consistent',
    range: 'Days 71–90',
    body: 'Repeat a comfortable dose, or try 2–3 sets of 6–12 if well recovered. No test day, catch-up workouts or gym required.',
  },
];

export const CORE_EXERCISES: CoreExercise[] = [
  {
    key: 'squat',
    name: 'Chair squat',
    tip: 'Sit back toward a sturdy chair or do a shallow squat. Keep knees tracking comfortably over feet.',
    glyphPath: 'M10 5a2 2 0 1 0 .1 0 M11 9l3 5 5 1-1 6 M14 14l-6 2-2 5 M10 10l-3 4 5 1',
  },
  {
    key: 'pushup',
    name: 'Wall press-up',
    tip: 'Hands on a solid wall at chest height. Keep a straight line, bend elbows and gently press away.',
    glyphPath: 'M19 3v19 M12 4a2 2 0 1 0 .1 0 M12 8l-3 7-5 6 M11 9l4 3 4-3',
  },
  {
    key: 'bridge',
    name: 'Glute bridge',
    tip: 'Lie on your back, feet flat. Lift your hips gently without arching your lower back.',
    glyphPath: 'M3 16a2 2 0 1 0 .1 0 M5 19l8-7 4-1 3 8h3 M6 19h3',
  },
  {
    key: 'back',
    name: 'Prone W / shoulder squeeze',
    tip: 'Lie face-down and draw elbows into a W, or stand and gently draw shoulder blades together. Keep your neck relaxed.',
    glyphPath: 'M12 4a2 2 0 1 0 .1 0 M12 8v12 M12 11l-5 4-4-7 M12 11l5 4 4-7',
  },
  {
    key: 'birddog',
    name: 'Bird dog',
    tip: 'Start on hands and knees. Reach opposite arm and leg without twisting. Do the listed repetitions on each side.',
    glyphPath: 'M16 5a2 2 0 1 0 .1 0 M15 9l-6 3-6-3 M13 10l8-1 M14 11l2 8h3 M9 12l-1 7H4',
    perSide: true,
  },
  {
    key: 'calf',
    name: 'Calf raise',
    tip: 'Hold a wall lightly if needed. Rise onto your toes, pause, then lower slowly.',
    glyphPath: 'M12 4a2 2 0 1 0 .1 0 M12 8v7l2 5 5 1 M12 10l-5 2-2-2 M12 15l-3 5-4 1',
  },
];

export const CORE_EX_KEYS = CORE_EXERCISES.map((e) => e.key);

export const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));

export const pad2 = (n: number): string => String(n).padStart(2, '0');

export const parseDate = (key: string): Date => new Date(`${key}T12:00:00`);

export const toDayKey = (d: Date): string =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

export const todayKey = (): string => toDayKey(new Date());

export const isValidDateKey = (k: unknown): k is string => {
  if (typeof k !== 'string' || !DATE_REGEX.test(k)) return false;
  if (k < '2000-01-01' || k > '2100-12-31') return false;
  return toDayKey(parseDate(k)) === k;
};

export const addDays = (key: string, delta: number): string => {
  const d = parseDate(key);
  d.setDate(d.getDate() + delta);
  return toDayKey(d);
};

export const diffDays = (a: string, b: string): number =>
  Math.round((parseDate(a).getTime() - parseDate(b).getTime()) / 86400000);

export const formatDate = (
  key: string,
  opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }
): string => parseDate(key).toLocaleDateString('en-GB', opts);

export const generateId = (prefix = 'p'): string => {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().replace(/[^a-zA-Z0-9-]/g, '').slice(0, 20)
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
};

export const sanitizeText = (v: unknown, maxLen: number): string =>
  typeof v === 'string' ? v.slice(0, maxLen) : '';

export const sanitizeNumString = (v: unknown, min: number, max: number): string => {
  if (v === '' || v === null || v === undefined || typeof v === 'boolean') return '';
  const n = Number(v);
  if (!Number.isFinite(n)) return '';
  return String(clamp(n, min, max));
};

export const sanitizeEnum = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;

export const sanitizeTime = (v: unknown, fallback: string): string =>
  typeof v === 'string' && TIME_REGEX.test(v) ? v : fallback;

export const blankDayLog = (): DayLog => ({
  sets: {},
  mins: '',
  walk: '',
  breaks: 0,
  energy: '',
  status: '',
  notes: '',
  weight: '',
  waist: '',
  habits: {},
});

export const defaultProfile = (overrides: Partial<TrainingProfile> = {}): TrainingProfile => ({
  id: overrides.id || 'home',
  name: overrides.name || 'My training plan',
  start: overrides.start && isValidDateKey(overrides.start) ? overrides.start : todayKey(),
  age: overrides.age ?? '',
  weight: overrides.weight ?? '',
  height: overrides.height ?? '',
  goal: overrides.goal ?? 'consistency',
  level: overrides.level ?? 'returning',
  routine: overrides.routine ?? 'strength',
  safety: overrides.safety ?? 'unscreened',
  pair: overrides.pair ?? '1,5',
  third: overrides.third ?? false,
  workStart: overrides.workStart ?? '09:00',
  workEnd: overrides.workEnd ?? '17:30',
  mob: overrides.mob ?? '13:00',
  train: overrides.train ?? '18:00',
  walking: overrides.walking ?? 10,
  study: overrides.study ?? false,
  gate: overrides.gate ?? false,
  habits: overrides.habits ?? ['Take a short walk', 'Break up sitting'],
  customExercises: overrides.customExercises ?? [],
  logs: overrides.logs ?? {},
});

export const sanitizeHabits = (habits: unknown): string[] => {
  if (!Array.isArray(habits)) return ['Take a short walk', 'Break up sitting'];
  const forbidden = new Set(['__proto__', 'constructor', 'prototype']);
  const cleaned = habits
    .filter((h): h is string => typeof h === 'string')
    .map((h) => h.trim().slice(0, MAX_HABIT_LEN))
    .filter((h) => h.length > 0 && !forbidden.has(h));
  return [...new Set(cleaned)].slice(0, MAX_HABITS);
};

export const sanitizeCustomExercise = (raw: unknown): CustomExercise | null => {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const name = sanitizeText(r.name, MAX_EX_NAME_LEN).trim();
  if (!name) return null;
  const rawId = typeof r.id === 'string' && ID_REGEX.test(r.id) ? r.id : generateId('ex');
  const setsNum = Number(r.sets);
  const sets = Number.isInteger(setsNum) ? clamp(setsNum, 1, 3) : 1;
  const repsRange = sanitizeText(r.repsRange, MAX_EX_RANGE_LEN).trim() || '6–10';
  return {
    id: rawId,
    name,
    tip: sanitizeText(r.tip, MAX_EX_TIP_LEN).trim(),
    sets,
    repsRange,
    perSide: r.perSide === true,
  };
};

export const cleanDayLog = (
  raw: unknown,
  habits: string[],
  extraExKeys: string[] = []
): DayLog => {
  const d = blankDayLog();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return d;
  const l = raw as Record<string, unknown>;
  d.mins = sanitizeNumString(l.mins, 0, 600);
  d.walk = sanitizeNumString(l.walk, 0, 600);
  const brk = Number(l.breaks);
  d.breaks = Number.isFinite(brk) && typeof l.breaks !== 'boolean' ? Math.round(clamp(brk, 0, 60)) : 0;
  d.energy = sanitizeEnum<EnergyLevel>(l.energy, ['', 'Low', 'Steady', 'Fresh'], '');
  d.status = sanitizeEnum<SessionStatus>(l.status, ['', 'Complete', 'Partial', 'Rest', 'Missed'], '');
  d.notes = sanitizeText(l.notes, MAX_NOTES_LEN);
  d.weight = sanitizeNumString(l.weight, 25, 350);
  d.waist = sanitizeNumString(l.waist, 35, 250);

  const allowedKeys = new Set([...CORE_EX_KEYS, ...extraExKeys]);
  if (l.sets && typeof l.sets === 'object' && !Array.isArray(l.sets)) {
    for (const [k, v] of Object.entries(l.sets as Record<string, unknown>)) {
      if (!allowedKeys.has(k) && !k.startsWith('ex-')) continue;
      if (Array.isArray(v)) {
        const cleaned = v.slice(0, 3).map((x) => {
          const n = Number(x);
          return Number.isInteger(n) && n >= 1 && n <= 99 ? n : 0;
        });
        while (cleaned.length && cleaned[cleaned.length - 1] === 0) cleaned.pop();
        if (cleaned.length) d.sets[k] = cleaned;
      }
    }
  }

  if (l.habits && typeof l.habits === 'object' && !Array.isArray(l.habits)) {
    const hMap = l.habits as Record<string, unknown>;
    for (const h of habits) {
      if (hMap[h] === true) d.habits[h] = true;
    }
  }
  return d;
};

export const cleanProfile = (raw: unknown, fallbackId = 'home'): TrainingProfile => {
  const b = defaultProfile({ id: fallbackId });
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return b;
  const v = raw as Record<string, unknown>;

  const customExercises: CustomExercise[] = Array.isArray(v.customExercises)
    ? v.customExercises
        .map(sanitizeCustomExercise)
        .filter((x): x is CustomExercise => x !== null)
        .slice(0, MAX_CUSTOM_EXERCISES)
    : [];
  const customKeys = customExercises.map((x) => x.id);
  const habits = sanitizeHabits(v.habits);

  const walkingNum = Number(v.walking);
  const profile: TrainingProfile = {
    id: typeof v.id === 'string' && ID_REGEX.test(v.id) ? v.id : fallbackId,
    name: sanitizeText(v.name, MAX_NAME_LEN).trim() || 'My training plan',
    start: isValidDateKey(v.start) ? v.start : todayKey(),
    age: sanitizeNumString(v.age, 18, 100),
    weight: sanitizeNumString(v.weight, 25, 350),
    height: sanitizeNumString(v.height, 95, 240),
    goal: sanitizeEnum<GoalType>(v.goal, ['strength', 'consistency', 'walking'], 'consistency'),
    level: sanitizeEnum<LevelType>(v.level, ['returning', 'starting', 'some'], 'returning'),
    routine: sanitizeEnum<RoutineStyle>(v.routine, ['strength', 'walking', 'custom'], 'strength'),
    safety: sanitizeEnum<SafetyAnswer>(v.safety, ['unscreened', 'none', 'flag', 'unsure'], 'unscreened'),
    pair: sanitizeEnum<DayPair>(v.pair, ['1,5', '2,6', '3,0', '1,3,5', '2,4,6'], '1,5'),
    third: v.third === true,
    workStart: sanitizeTime(v.workStart, '09:00'),
    workEnd: sanitizeTime(v.workEnd, '17:30'),
    mob: sanitizeTime(v.mob, '13:00'),
    train: sanitizeTime(v.train, '18:00'),
    walking: Number.isFinite(walkingNum) ? Math.round(clamp(walkingNum, 5, 30)) : 10,
    study: v.study === true,
    gate: v.gate === true,
    habits,
    customExercises,
    logs: {},
  };

  if (v.logs && typeof v.logs === 'object' && !Array.isArray(v.logs)) {
    for (const [k, l] of Object.entries(v.logs as Record<string, unknown>).slice(0, 2500)) {
      if (isValidDateKey(k) && l && typeof l === 'object') {
        profile.logs[k] = cleanDayLog(l, habits, customKeys);
      }
    }
  }
  return profile;
};

export const inPlanRange = (dayKey: string, profile: TrainingProfile): boolean => {
  if (!isValidDateKey(profile.start) || !isValidDateKey(dayKey)) return false;
  return dayKey >= profile.start && dayKey <= addDays(profile.start, 89);
};

export const activePlanDay = (profile: TrainingProfile, today = todayKey()): string => {
  if (inPlanRange(today, profile)) return today;
  return today < profile.start ? profile.start : addDays(profile.start, 89);
};

export const phaseOfDay = (dayIndex: number): number => {
  if (dayIndex <= 14) return 0;
  if (dayIndex <= 42) return 1;
  if (dayIndex <= 70) return 2;
  return 3;
};

export const computeDayPlan = (dayKey: string, profile: TrainingProfile): DayPlanInfo => {
  const dayIndex = clamp(diffDays(dayKey, profile.start) + 1, 1, 90);
  const phaseIndex = phaseOfDay(dayIndex);
  const wd = parseDate(dayKey).getDay();
  const scheduledDays = profile.pair.split(',').map(Number);
  const extraDay = profile.pair === '1,5' ? 3 : profile.pair === '2,6' ? 4 : profile.pair === '3,0' ? 5 : -1;

  let kind: DayPlanInfo['kind'] = 'walk';
  if (profile.gate && dayKey === '2027-02-07') {
    kind = 'protected';
  } else if (profile.safety === 'flag' || profile.safety === 'unsure') {
    kind = 'hold';
  } else if (profile.routine === 'walking' || profile.goal === 'walking') {
    kind = 'walk';
  } else if (
    scheduledDays.includes(wd) ||
    (dayIndex > 14 && profile.third && extraDay !== -1 && wd === extraDay)
  ) {
    kind = 'strength';
  } else {
    kind = 'walk';
  }

  const sets = [1, 1, 2, 2][phaseIndex];
  const range = ['5–8', '6–10', '6–12', '6–12'][phaseIndex];
  const walking = Math.min(30, profile.walking + (profile.level === 'some' ? 2 : 0) + phaseIndex * 2);
  const mins =
    kind === 'strength'
      ? [15, 18, 20, 22][phaseIndex]
      : kind === 'walk'
        ? walking
        : 0;
  const titleMap: Record<DayPlanInfo['kind'], string> = {
    strength: profile.routine === 'custom' ? 'Custom training' : 'Foundation strength',
    walk: 'Walk & reset',
    hold: 'Recovery check-in',
    protected: 'Protected rest day',
  };

  return {
    dayIndex,
    phaseIndex,
    kind,
    sets,
    range,
    walking,
    mins,
    title: titleMap[kind],
  };
};

export const countLoggedSets = (log: DayLog): number =>
  Object.values(log.sets || {}).reduce(
    (sum, arr) => sum + arr.filter((n) => typeof n === 'number' && n > 0).length,
    0
  );

export const isMeaningfulLog = (log?: DayLog): boolean => {
  if (!log) return false;
  return Boolean(
    log.status ||
      log.mins ||
      log.walk ||
      log.breaks > 0 ||
      log.energy ||
      log.notes.trim() ||
      log.weight ||
      log.waist ||
      countLoggedSets(log) > 0 ||
      Object.values(log.habits || {}).some(Boolean)
  );
};

export const getRecordedEntries = (profile: TrainingProfile): Array<[string, DayLog]> =>
  Object.entries(profile.logs)
    .filter(([k, l]) => inPlanRange(k, profile) && isMeaningfulLog(l))
    .sort(([a], [b]) => a.localeCompare(b));

export const computeProgressStats = (profile: TrainingProfile) => {
  const entries = getRecordedEntries(profile);
  const totalMinutes = entries.reduce(
    (acc, [, l]) => acc + (Number(l.mins) || 0) + (Number(l.walk) || 0),
    0
  );
  const totalSets = entries.reduce((acc, [, l]) => acc + countLoggedSets(l), 0);
  const totalBreaks = entries.reduce((acc, [, l]) => acc + (l.breaks || 0), 0);
  const avgMinutes = entries.length > 0 ? Math.round(totalMinutes / entries.length) : 0;
  return {
    daysLogged: entries.length,
    totalMinutes,
    totalSets,
    totalBreaks,
    avgMinutes,
    entries,
  };
};

export const lastSevenDaysSeries = (
  profile: TrainingProfile,
  endDayKey: string
): Array<{ key: string; label: string; minutes: number }> =>
  Array.from({ length: 7 }, (_, i) => {
    const key = addDays(endDayKey, i - 6);
    const l = profile.logs[key] || blankDayLog();
    const minutes = (Number(l.mins) || 0) + (Number(l.walk) || 0);
    return {
      key,
      label: formatDate(key, { weekday: 'short' }),
      minutes,
    };
  });

export const computeProteinRange = (weightKg: string | number): { low: number; high: number } | null => {
  const w = Number(weightKg);
  if (!Number.isFinite(w) || w < 25 || w > 350) return null;
  return { low: Math.round(w * 1.2), high: Math.round(w * 1.6) };
};

export const buildTimelineSlots = (profile: TrainingProfile, dayPlan: DayPlanInfo): TimelineSlot[] => {
  const slots: TimelineSlot[] = [];
  if (profile.study) {
    slots.push(
      { time: '07:30', title: 'Morning study', subtitle: 'Protected until 08:30', muted: true },
      { time: '09:00', title: 'Deep focus study', subtitle: 'Protected until 11:00', muted: true }
    );
  }
  slots.push(
    { time: profile.workStart, title: 'Work begins', subtitle: 'Scheduled work block', muted: true },
    { time: profile.mob, title: 'Movement break', subtitle: 'Up to 10 minutes · optional', muted: false },
    {
      time: profile.train,
      title:
        dayPlan.kind === 'strength'
          ? profile.routine === 'custom'
            ? 'Custom session'
            : 'Strength session'
          : dayPlan.kind === 'walk'
            ? 'Easy walk'
            : 'Rest / check-in',
      subtitle:
        dayPlan.kind === 'strength'
          ? `About ${dayPlan.mins} minutes · at home`
          : dayPlan.kind === 'walk'
            ? `${dayPlan.walking} minutes · easy pace`
            : 'No workout target',
      muted: false,
    },
    { time: profile.workEnd, title: 'Work ends', subtitle: 'Keep the evening open', muted: true }
  );
  slots.sort((a, b) => a.time.localeCompare(b.time));
  return slots;
};

export const validateProfileDraft = (
  draft: Pick<TrainingProfile, 'name' | 'workStart' | 'workEnd' | 'start'>,
  step: number
): string | null => {
  if (!draft.name.trim()) return 'Choose a profile name with at least one character.';
  if (!isValidDateKey(draft.start)) return 'Choose a valid start date between 2000 and 2099.';
  if (step === 1 && draft.workStart === draft.workEnd) {
    return 'Choose different start and end times for your work shift.';
  }
  return null;
};

export const exportProfileBackup = (profile: TrainingProfile) => ({
  format: 'tempo-profile',
  version: 2,
  exported: new Date().toISOString(),
  profile,
});

export const importBackupPayload = (payload: unknown): TrainingProfile => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Choose a Tempo v2 profile backup or a Strong90 v1 JSON backup.');
  }
  const v = payload as Record<string, unknown>;

  if (
    v.format === 'tempo-profile' &&
    v.version === 2 &&
    v.profile &&
    typeof v.profile === 'object' &&
    !Array.isArray(v.profile)
  ) {
    const p = v.profile as Record<string, unknown>;
    if (typeof p.name !== 'string' || !isValidDateKey(p.start)) {
      throw new Error('Backup is missing a valid profile name or start date.');
    }
    return cleanProfile(p, generateId('imp'));
  }

  // Legacy Strong90 v1 import
  if (v.version === 1 && v.logs && typeof v.logs === 'object' && !Array.isArray(v.logs)) {
    const b = defaultProfile({
      id: generateId('leg'),
      name: 'Legacy journal',
      start: '2027-01-01',
    });
    const legacyLogs = v.logs as Record<string, unknown>;
    const statusMap: Record<string, SessionStatus> = {
      strength: 'Complete',
      walk: 'Complete',
      partial: 'Partial',
      rest: 'Rest',
      missed: 'Missed',
    };
    for (const [k, rawL] of Object.entries(legacyLogs).slice(0, 2500)) {
      if (!isValidDateKey(k) || !rawL || typeof rawL !== 'object') continue;
      const l = rawL as Record<string, unknown>;
      const notesList: string[] = [];
      for (const field of ['sleep', 'energy', 'effort', 'protein', 'hydration', 'study']) {
        if (l[field] !== undefined && l[field] !== '') {
          notesList.push(`${field}: ${String(l[field]).slice(0, 40)}`);
        }
      }
      const exObj = (l.exercises && typeof l.exercises === 'object'
        ? l.exercises
        : {}) as Record<string, unknown>;
      for (const x of CORE_EX_KEYS) {
        const oldVal = exObj[x];
        if (typeof oldVal === 'string' && oldVal.trim()) {
          notesList.push(`Legacy ${x}: ${oldVal.slice(0, 64)}`);
        } else if (oldVal === true) {
          notesList.push(`Legacy ${x}: marked complete (reps unknown)`);
        }
      }
      if (typeof l.notes === 'string' && l.notes.trim()) notesList.push(l.notes);
      b.logs[k] = cleanDayLog(
        {
          mins: l.minutes,
          walk: l.walk,
          breaks: l.breaks,
          status: typeof l.status === 'string' ? statusMap[l.status] || '' : '',
          notes: notesList.join('\n'),
        },
        b.habits
      );
    }

    if (v.measurements && typeof v.measurements === 'object' && !Array.isArray(v.measurements)) {
      for (const [k, rawM] of Object.entries(v.measurements as Record<string, unknown>).slice(0, 2500)) {
        if (!isValidDateKey(k) || !rawM || typeof rawM !== 'object') continue;
        const m = rawM as Record<string, unknown>;
        const existing = b.logs[k] || blankDayLog();
        existing.weight = sanitizeNumString(m.weight, 25, 350);
        existing.waist = sanitizeNumString(m.waist, 35, 250);
        b.logs[k] = existing;
      }
    }
    return b;
  }

  throw new Error('Choose a Tempo v2 profile backup or a Strong90 v1 JSON backup.');
};

const csvCell = (val: unknown): string => {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
};

export const exportProfileToCsv = (profile: TrainingProfile): string => {
  const header = [
    'Date',
    'Plan Day',
    'Status',
    'Energy',
    'Strength Minutes',
    'Walking Minutes',
    'Total Sets',
    'Desk Breaks',
    'Weight (kg)',
    'Waist (cm)',
    'Notes',
  ];
  const rows = getRecordedEntries(profile).map(([k, l]) => [
    k,
    diffDays(k, profile.start) + 1,
    l.status,
    l.energy,
    l.mins,
    l.walk,
    countLoggedSets(l),
    l.breaks,
    l.weight,
    l.waist,
    l.notes.replace(/\r?\n/g, ' '),
  ]);
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
};

export const buildScheduleIcs = (profile: TrainingProfile): string => {
  const startClean = profile.start.replace(/-/g, '');
  const toTime = (hhmm: string, plusMins = 0): string => {
    const [h, m] = hhmm.split(':').map(Number);
    const total = (h * 60 + m + plusMins) % 1440;
    return `${pad2(Math.floor(total / 60))}${pad2(total % 60)}00`;
  };
  const safeName = profile.name.replace(/[,;\\]/g, ' ');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tempo//Personal Training Journal//EN',
    'BEGIN:VEVENT',
    `UID:tempo-mob-${profile.id}@tempo.app`,
    `DTSTART:${startClean}T${toTime(profile.mob)}`,
    `DTEND:${startClean}T${toTime(profile.mob, 10)}`,
    'RRULE:FREQ=DAILY;COUNT=90',
    `SUMMARY:Tempo movement break (${safeName})`,
    'DESCRIPTION:Optional 10-minute mobility reset.',
    'BEGIN:VALARM',
    'TRIGGER:-PT5M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Tempo movement break in 5 minutes',
    'END:VALARM',
    'END:VEVENT',
    'BEGIN:VEVENT',
    `UID:tempo-train-${profile.id}@tempo.app`,
    `DTSTART:${startClean}T${toTime(profile.train)}`,
    `DTEND:${startClean}T${toTime(profile.train, 25)}`,
    'RRULE:FREQ=DAILY;COUNT=90',
    `SUMMARY:Tempo session (${safeName})`,
    'DESCRIPTION:Strength session or easy walk from your 90-day Tempo journal.',
    'BEGIN:VALARM',
    'TRIGGER:-PT10M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Tempo session in 10 minutes',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
};

export const createInitialLocalState = (): LocalStoreState => {
  const starter = defaultProfile({
    id: 'home',
    name: 'My 2027 plan',
    start: todayKey() < '2027-01-01' ? '2027-01-01' : todayKey(),
    goal: 'consistency',
    level: 'returning',
    routine: 'strength',
    safety: 'unscreened',
  });
  return {
    version: 2,
    active: 'home',
    theme: 'light',
    profiles: { home: starter },
  };
};

export const loadLocalState = (uid?: string): { state: LocalStoreState; ok: boolean; error: string } => {
  try {
    const raw = localStorage.getItem(accountStorageKey(LOCAL_STORAGE_KEY, uid));
    if (!raw) return { state: createInitialLocalState(), ok: true, error: '' };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed.version !== 2 || !parsed.profiles || typeof parsed.profiles !== 'object') {
      throw new Error('Invalid format');
    }
    const profiles: Record<string, TrainingProfile> = {};
    const forbidden = new Set(['__proto__', 'constructor', 'prototype']);
    for (const [k, p] of Object.entries(parsed.profiles as Record<string, unknown>)) {
      if (ID_REGEX.test(k) && !forbidden.has(k)) {
        profiles[k] = cleanProfile(p, k);
      }
    }
    const ids = Object.keys(profiles);
    if (!ids.length) throw new Error('Empty profiles');
    const active = typeof parsed.active === 'string' && Object.hasOwn(profiles, parsed.active)
      ? parsed.active
      : ids[0];
    const theme: ThemeMode = parsed.theme === 'dark' || parsed.theme === 'amoled' ? parsed.theme : 'light';
    return {
      state: { version: 2, active, theme, profiles },
      ok: true,
      error: '',
    };
  } catch {
    return {
      state: createInitialLocalState(),
      ok: false,
      error: 'Saved data could not be opened. This session will not overwrite it. Export before closing.',
    };
  }
};

export const saveLocalState = (state: LocalStoreState, uid?: string): boolean => {
  try {
    localStorage.setItem(accountStorageKey(LOCAL_STORAGE_KEY, uid), JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
};

export const triggerHaptic = (ms = 12): void => {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore unsupported environments
    }
  }
};

export const playChime = (): void => {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.46);
  } catch {
    // Ignore autoplay or Web Audio errors
  }
};
