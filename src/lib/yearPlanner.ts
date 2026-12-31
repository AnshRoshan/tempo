import type { TrainingProfile } from './tempoTypes';
import { generateId, isValidDateKey, pad2, parseDate } from './tempoLogic';

export type BlockCategory = 'work' | 'focus' | 'study' | 'fitness' | 'health' | 'personal' | 'rest';
export type TaskPriority = 'high' | 'medium' | 'low';
export type LifePillar = 'fitness' | 'career' | 'learning' | 'personal' | 'finance';

export interface TimeBlock {
  id: string;
  start: string; // HH:MM
  end: string; // HH:MM
  title: string;
  category: BlockCategory;
  done: boolean;
  note?: string;
}

export interface PlannerTask {
  id: string;
  title: string;
  priority: TaskPriority;
  category: BlockCategory;
  done: boolean;
  isTop3: boolean;
  estMins: number;
}

export interface DailyPlannerData {
  dateKey: string;
  intention: string;
  focusMinutes: number;
  pomodorosDone: number;
  blocks: TimeBlock[];
  tasks: PlannerTask[];
}

export interface YearGoal {
  id: string;
  title: string;
  pillar: LifePillar;
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'Year';
  progress: number; // 0..100
  targetDate: string; // YYYY-MM-DD
  done: boolean;
  note?: string;
}

export interface YearPlannerState {
  version: 1;
  year: number;
  daysByProfile: Record<string, Record<string, DailyPlannerData>>;
  goalsByProfile: Record<string, YearGoal[]>;
}

export const PLANNER_STORAGE_KEY = 'tempo.year.planner.v1';

export const BLOCK_CATEGORY_META: Record<
  BlockCategory,
  { label: string; colorClass: string; dotColor: string }
> = {
  focus: { label: 'Deep focus', colorClass: 'bg-[var(--pale)] text-[var(--blue)] border-[var(--hero-line)]', dotColor: '#176149' },
  work: { label: 'Work', colorClass: 'bg-[var(--tint)] text-[var(--ink)] border-[var(--line)]', dotColor: '#4a5c5f' },
  study: { label: 'Study', colorClass: 'bg-[var(--tint)] text-[var(--ink)] border-[var(--line)]', dotColor: '#3a6073' },
  fitness: { label: 'Fitness', colorClass: 'bg-[var(--mint)] text-[var(--mint-ink)] border-[var(--hero-line)]', dotColor: '#236b4a' },
  health: { label: 'Health / Meals', colorClass: 'bg-[var(--tint)] text-[var(--ink)] border-[var(--line)]', dotColor: '#3b7370' },
  personal: { label: 'Personal', colorClass: 'bg-[var(--tint)] text-[var(--ink)] border-[var(--line)]', dotColor: '#8c6b45' },
  rest: { label: 'Rest / Sleep', colorClass: 'bg-[var(--tint)] text-[var(--sub)] border-[var(--line)]', dotColor: '#66757a' },
};

export const PILLAR_META: Record<LifePillar, { label: string; color: string }> = {
  fitness: { label: 'Health & Fitness', color: '#236b4a' },
  career: { label: 'Work & Career', color: '#4a5c5f' },
  learning: { label: 'Learning & Focus', color: '#3a6073' },
  personal: { label: 'Life & Relationships', color: '#8c6b45' },
  finance: { label: 'Finance & Order', color: '#176149' },
};

export const MONTHS_2027 = Array.from({ length: 12 }, (_, idx) => {
  const monthNum = idx + 1;
  const d = new Date(2027, idx, 1, 12, 0, 0);
  const daysInMonth = new Date(2027, idx + 1, 0, 12, 0, 0).getDate();
  return {
    idx,
    key: `2027-${pad2(monthNum)}-01`,
    short: d.toLocaleDateString('en-GB', { month: 'short' }),
    name: d.toLocaleDateString('en-GB', { month: 'long' }),
    daysInMonth,
    quarter: `Q${Math.floor(idx / 3) + 1}` as 'Q1' | 'Q2' | 'Q3' | 'Q4',
  };
});

export const QUARTER_THEMES: Array<{ q: 'Q1' | 'Q2' | 'Q3' | 'Q4'; months: string; title: string; focus: string }> = [
  { q: 'Q1', months: 'Jan – Mar 2027', title: 'Foundation & Rhythm', focus: 'Build consistent mornings, sleep, 90-day fitness start & focused work blocks.' },
  { q: 'Q2', months: 'Apr – Jun 2027', title: 'Momentum & Depth', focus: 'Deepen career/study projects, progress workouts & protect recovery days.' },
  { q: 'Q3', months: 'Jul – Sep 2027', title: 'Strength & Balance', focus: 'Sustain outdoor activity, recharge mid-year & refine daily systems.' },
  { q: 'Q4', months: 'Oct – Dec 2027', title: 'Finish Strong & Review', focus: 'Complete annual goals, lock in healthy habits & plan ahead for 2028.' },
];

export const DEFAULT_2027_GOALS = (): YearGoal[] => [
  {
    id: generateId('g'),
    title: 'Complete first 90-day strength & walking plan',
    pillar: 'fitness',
    quarter: 'Q1',
    progress: 0,
    targetDate: '2027-03-31',
    done: false,
  },
  {
    id: generateId('g'),
    title: 'Protect 2 hours of deep focus work daily',
    pillar: 'career',
    quarter: 'Year',
    progress: 0,
    targetDate: '2027-12-31',
    done: false,
  },
  {
    id: generateId('g'),
    title: 'Consistent 7+ hour sleep & hydration routine',
    pillar: 'fitness',
    quarter: 'Year',
    progress: 0,
    targetDate: '2027-12-31',
    done: false,
  },
];

export const blankDailyPlanner = (dateKey: string): DailyPlannerData => ({
  dateKey,
  intention: '',
  focusMinutes: 0,
  pomodorosDone: 0,
  blocks: [],
  tasks: [],
});

export const defaultYearPlannerState = (): YearPlannerState => ({
  version: 1,
  year: 2027,
  daysByProfile: {},
  goalsByProfile: {},
});

export const loadYearPlannerState = (): YearPlannerState => {
  try {
    const raw = localStorage.getItem(PLANNER_STORAGE_KEY);
    if (!raw) return defaultYearPlannerState();
    const p = JSON.parse(raw) as Partial<YearPlannerState>;
    return {
      version: 1,
      year: 2027,
      daysByProfile: p.daysByProfile && typeof p.daysByProfile === 'object' ? p.daysByProfile : {},
      goalsByProfile: p.goalsByProfile && typeof p.goalsByProfile === 'object' ? p.goalsByProfile : {},
    };
  } catch {
    return defaultYearPlannerState();
  }
};

export const saveYearPlannerState = (state: YearPlannerState): void => {
  try {
    localStorage.setItem(PLANNER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
};

export const toMinutes = (hhmm: string): number => {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!m) return 0;
  return Number(m[1]) * 60 + Number(m[2]);
};

export const fromMinutes = (total: number): string => {
  const clamped = Math.max(0, Math.min(1439, Math.round(total)));
  return `${pad2(Math.floor(clamped / 60))}:${pad2(clamped % 60)}`;
};

export const blockDurationMins = (b: Pick<TimeBlock, 'start' | 'end'>): number => {
  const diff = toMinutes(b.end) - toMinutes(b.start);
  return diff > 0 ? diff : 0;
};

export const sortTimeBlocks = (blocks: TimeBlock[]): TimeBlock[] =>
  [...blocks].sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));

/** Generates a calm, balanced whole-day schedule around the user's Tempo profile hours. */
export const buildBalancedDayBlocks = (profile: TrainingProfile): TimeBlock[] => {
  const workS = toMinutes(profile.workStart || '09:00');
  const workE = toMinutes(profile.workEnd || '17:30');
  const mobM = toMinutes(profile.mob || '13:00');
  const trainM = toMinutes(profile.train || '18:00');

  const items: TimeBlock[] = [
    {
      id: generateId('tb'),
      start: '06:30',
      end: '07:15',
      title: 'Wake up, hydrate & morning light',
      category: 'health',
      done: false,
    },
    {
      id: generateId('tb'),
      start: '07:15',
      end: '07:45',
      title: 'Breakfast & set top 3 priorities',
      category: 'personal',
      done: false,
    },
  ];

  if (profile.study) {
    items.push({
      id: generateId('tb'),
      start: '07:45',
      end: '08:45',
      title: 'Protected morning study',
      category: 'study',
      done: false,
    });
  }

  // Morning deep focus inside work block
  const deepEnd = Math.min(workE, workS + 120);
  items.push({
    id: generateId('tb'),
    start: fromMinutes(workS),
    end: fromMinutes(deepEnd),
    title: 'Deep focus work (Priority #1)',
    category: 'focus',
    done: false,
  });

  if (deepEnd < mobM - 15) {
    items.push({
      id: generateId('tb'),
      start: fromMinutes(deepEnd),
      end: fromMinutes(mobM),
      title: 'Collaboration, email & meetings',
      category: 'work',
      done: false,
    });
  }

  items.push({
    id: generateId('tb'),
    start: fromMinutes(mobM),
    end: fromMinutes(Math.min(1430, mobM + 45)),
    title: 'Lunch & 10-min movement break',
    category: 'health',
    done: false,
  });

  const pmStart = Math.min(1430, mobM + 45);
  if (pmStart < workE - 15) {
    items.push({
      id: generateId('tb'),
      start: fromMinutes(pmStart),
      end: fromMinutes(workE),
      title: 'Afternoon execution & wrap-up',
      category: 'work',
      done: false,
    });
  }

  items.push(
    {
      id: generateId('tb'),
      start: fromMinutes(trainM),
      end: fromMinutes(Math.min(1430, trainM + 40)),
      title: profile.routine === 'walking' ? 'Easy outdoor walk' : 'Training / movement session',
      category: 'fitness',
      done: false,
    },
    {
      id: generateId('tb'),
      start: fromMinutes(Math.min(1380, Math.max(trainM + 60, 19 * 60 + 30))),
      end: fromMinutes(Math.min(1425, Math.max(trainM + 105, 20 * 60 + 15))),
      title: 'Dinner & unplug',
      category: 'personal',
      done: false,
    },
    {
      id: generateId('tb'),
      start: '22:00',
      end: '22:45',
      title: 'Plan tomorrow & screen-free wind-down',
      category: 'rest',
      done: false,
    },
    {
      id: generateId('tb'),
      start: '22:45',
      end: '23:00',
      title: 'Lights out (target 7.5+ hrs sleep)',
      category: 'rest',
      done: false,
    }
  );

  return sortTimeBlocks(items);
};

export const findNextBlock = (blocks: TimeBlock[], nowHHMM: string): TimeBlock | null => {
  const sorted = sortTimeBlocks(blocks);
  return sorted.find((b) => !b.done && b.end > nowHHMM) || sorted.find((b) => !b.done) || null;
};

export const computeDayScheduleStats = (day: DailyPlannerData) => {
  const totalScheduledMins = day.blocks.reduce((s, b) => s + blockDurationMins(b), 0);
  const doneBlocks = day.blocks.filter((b) => b.done).length;
  const doneTasks = day.tasks.filter((t) => t.done).length;
  const top3 = day.tasks.filter((t) => t.isTop3).slice(0, 3);
  return {
    totalScheduledMins,
    blockCount: day.blocks.length,
    doneBlocks,
    taskCount: day.tasks.length,
    doneTasks,
    top3,
  };
};

export const computeYearOverview = (
  daysMap: Record<string, DailyPlannerData>,
  goals: YearGoal[],
  profileLogs: Record<string, { status?: string; mins?: string; walk?: string }>
) => {
  let plannedDays = 0;
  let totalFocusMins = 0;
  let totalPomodoros = 0;
  let completedTasks = 0;
  let completedBlocks = 0;

  for (const [k, d] of Object.entries(daysMap)) {
    if (!k.startsWith('2027-')) continue;
    if (d.blocks.length > 0 || d.tasks.length > 0 || d.focusMinutes > 0 || d.intention.trim()) {
      plannedDays++;
    }
    totalFocusMins += d.focusMinutes || 0;
    totalPomodoros += d.pomodorosDone || 0;
    completedTasks += d.tasks.filter((t) => t.done).length;
    completedBlocks += d.blocks.filter((b) => b.done).length;
  }

  let fitnessActiveDays2027 = 0;
  for (const [k, l] of Object.entries(profileLogs)) {
    if (!k.startsWith('2027-')) continue;
    if (l.status || Number(l.mins) > 0 || Number(l.walk) > 0) fitnessActiveDays2027++;
  }

  const goalsDone = goals.filter((g) => g.done || g.progress >= 100).length;
  const avgGoalProgress =
    goals.length > 0
      ? Math.round(goals.reduce((s, g) => s + Math.min(100, Math.max(0, g.progress)), 0) / goals.length)
      : 0;

  return {
    plannedDays,
    totalFocusMins,
    totalPomodoros,
    completedTasks,
    completedBlocks,
    fitnessActiveDays2027,
    goalsCount: goals.length,
    goalsDone,
    avgGoalProgress,
  };
};

export const buildDayIcs = (dateKey: string, blocks: TimeBlock[], titlePrefix = 'Tempo'): string => {
  const safeDate = isValidDateKey(dateKey) ? dateKey.replace(/-/g, '') : '20270101';
  const toIcsTime = (hhmm: string) => `${hhmm.replace(':', '')}00`;
  const events = sortTimeBlocks(blocks).map((b) => {
    const cleanTitle = b.title.replace(/[,;\\\r\n]/g, ' ');
    return [
      'BEGIN:VEVENT',
      `UID:${b.id}@tempo.app`,
      `DTSTART:${safeDate}T${toIcsTime(b.start)}`,
      `DTEND:${safeDate}T${toIcsTime(b.end)}`,
      `SUMMARY:${titlePrefix}: ${cleanTitle}`,
      `DESCRIPTION:Category: ${BLOCK_CATEGORY_META[b.category].label}`,
      'END:VEVENT',
    ].join('\r\n');
  });
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tempo//2027 Life & Focus Scheduler//EN',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');
};

export const build2027GoalsIcs = (goals: YearGoal[]): string => {
  const events = goals.map((g) => {
    const safeDate = isValidDateKey(g.targetDate) ? g.targetDate.replace(/-/g, '') : '20271231';
    const nextD = parseDate(isValidDateKey(g.targetDate) ? g.targetDate : '2027-12-31');
    nextD.setDate(nextD.getDate() + 1);
    const endDate = `${nextD.getFullYear()}${pad2(nextD.getMonth() + 1)}${pad2(nextD.getDate())}`;
    return [
      'BEGIN:VEVENT',
      `UID:${g.id}@tempo.app`,
      `DTSTART;VALUE=DATE:${safeDate}`,
      `DTEND;VALUE=DATE:${endDate}`,
      `SUMMARY:2027 Goal: ${g.title.replace(/[,;\\\r\n]/g, ' ')}`,
      `DESCRIPTION:${PILLAR_META[g.pillar].label} (${g.quarter}) · Progress ${g.progress}%`,
      'END:VEVENT',
    ].join('\r\n');
  });
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tempo//2027 Annual Goals//EN',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');
};
