import { accountStorageKey } from './accountStorage';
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
  fitness: { label: 'Health & Fitness', color: '#237c55' },
  career: { label: 'Work & Career', color: '#315fb4' },
  learning: { label: 'Learning & Focus', color: '#7957b5' },
  personal: { label: 'Life & Relationships', color: '#a56428' },
  finance: { label: 'Finance & Order', color: '#236c8c' },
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

/** Calendar dates are local civil dates, never UTC timestamps. */
export const is2027Date = (key: unknown): boolean =>
  isValidDateKey(key) && key.startsWith('2027-');

export const clamp2027Date = (key: string): string =>
  is2027Date(key) ? key : key > '2027-12-31' ? '2027-12-31' : '2027-01-01';

export const monthDateCells = (monthIdx: number): Array<string | null> => {
  const month = MONTHS_2027[monthIdx];
  if (!month) return [];
  const offset = (new Date(2027, monthIdx, 1, 12).getDay() + 6) % 7;
  const dates: Array<string | null> = Array(offset).fill(null);
  for (let day = 1; day <= month.daysInMonth; day++) dates.push(
    `2027-${pad2(monthIdx + 1)}-${pad2(day)}`
  );
  while (dates.length < 42) dates.push(null);
  return dates;
};

type YearActivityLog = { status?: string; mins?: string; walk?: string; habits?: Record<string, boolean>; sets?: Record<string, number[]> };
export const hasPlannedDay = (day?: DailyPlannerData): boolean => Boolean(
  day && (day.blocks.length || day.tasks.length || day.focusMinutes > 0 || day.intention.trim())
);
export const hasFitnessActivity = (log?: YearActivityLog): boolean => Boolean(
  log && (log.status === 'Complete' || log.status === 'Partial' || Number(log.mins) > 0 ||
    Number(log.walk) > 0 || Object.values(log.sets || {}).some(reps => reps.some(n => n > 0)))
);
export const yearHabitStats = (logs: Record<string, YearActivityLog>, habits: string[], through: string) => {
  const cutoff = through > '2027-12-31' ? '2027-12-31' : through;
  const days = Object.entries(logs).filter(([date]) => is2027Date(date) && date <= cutoff);
  const completed = habits.map(habit => ({
    habit,
    days: days.filter(([, log]) => log.habits?.[habit] === true).length,
  }));
  return {
    completed,
    activeDays: days.filter(([, log]) => habits.some(habit => log.habits?.[habit] === true)).length,
    checkIns: completed.reduce((s, h) => s + h.days, 0),
  };
};

export const RESOLUTION_TEMPLATES: Array<{ title: string; pillar: LifePillar; note: string }> = [
  { title: 'Build a consistent movement routine', pillar: 'fitness', note: 'Start small; choose an achievable weekly movement goal.' },
  { title: 'Read 12 books in 2027', pillar: 'learning', note: 'Read a few pages most days and record each finished book.' },
  { title: 'Finish one meaningful project', pillar: 'career', note: 'Define the outcome, then break it into monthly milestones.' },
  { title: 'Make time for people I care about', pillar: 'personal', note: 'Schedule a small, recurring moment to reconnect.' },
  { title: 'Build an emergency savings fund', pillar: 'finance', note: 'Choose a realistic target and review it monthly.' },
];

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

export const loadYearPlannerState = (uid?: string): YearPlannerState => {
  try {
    const raw = localStorage.getItem(accountStorageKey(PLANNER_STORAGE_KEY, uid));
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

export const saveYearPlannerState = (state: YearPlannerState, uid?: string): boolean => {
  try {
    localStorage.setItem(accountStorageKey(PLANNER_STORAGE_KEY, uid), JSON.stringify(state));
    return true;
  } catch {
    return false;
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
  const items: TimeBlock[] = [];
  const add = (start:number,end:number,title:string,category:BlockCategory) => {
    if(end<=start)return;
    items.push({id:generateId('tb'),start:fromMinutes(start),end:fromMinutes(end),title,category,done:false});
  };
  // Subtract occupied time, rather than showing two incompatible blocks as scheduled.
  const free = (start:number,end:number): Array<[number,number]> => {
    let slots: Array<[number,number]> = [[Math.max(0,start),Math.min(1439,end)]];
    for (const occupied of items) {
      const s=toMinutes(occupied.start),e=toMinutes(occupied.end);
      slots=slots.flatMap(([a,b]) => e<=a || s>=b ? [[a,b]] : [[a,Math.min(b,s)],[Math.max(a,e),b]]);
    }
    return slots.filter(([a,b])=>b>a);
  };
  const optional = (start:number,end:number,title:string,category:BlockCategory,min=15) => {
    const slot=free(start,end).find(([a,b])=>b-a>=min);
    if(slot)add(slot[0],slot[1],title,category);
  };
  optional(mobM,mobM+45,'Meal & movement break','health');
  optional(trainM,trainM+40,profile.safety==='none' ?
    (profile.routine==='walking'?'Easy walk':'Optional training / movement') : 'Review your movement plan before exercising','fitness');
  const workWindows: Array<[number,number]> = workS<workE ? [[workS,workE]] : workS>workE ? [[0,workE],[workS,1439]] : [];
  let focusBudget=120;
  for(const [start,end] of workWindows) for(const [a,b] of free(start,end)) {
    const focus=Math.min(focusBudget,b-a);
    if(focus>0){add(a,a+focus,'Deep focus work','focus');focusBudget-=focus;}
    add(a+focus,b,'Work, collaboration & wrap-up','work');
  }
  optional(390,435,'Wake up, hydrate & morning light','health');
  optional(435,465,'Breakfast & top priorities','personal');
  if(profile.study) optional(465,525,'Protected study','study');
  const dinner=Math.max(trainM+60,19*60+30);
  optional(dinner,dinner+45,'Dinner & unplug','personal');
  optional(1320,1365,'Plan tomorrow & wind down','rest');
  optional(1365,1380,'Prepare for sleep','rest');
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
  profileLogs: Record<string, YearActivityLog>
) => {
  let plannedDays = 0;
  let totalFocusMins = 0;
  let totalPomodoros = 0;
  let completedTasks = 0;
  let completedBlocks = 0;

  for (const [k, d] of Object.entries(daysMap)) {
    if (!is2027Date(k)) continue;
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
    if (!is2027Date(k)) continue;
    if (hasFitnessActivity(l)) fitnessActiveDays2027++;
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

const slash = String.fromCharCode(92);
const crlf = String.fromCharCode(13,10);
const icsEscape = (value: string): string => value
  .replaceAll(slash,slash+slash)
  .replaceAll(crlf,slash+'n')
  .replaceAll(String.fromCharCode(13),slash+'n')
  .replaceAll(String.fromCharCode(10),slash+'n')
  .replaceAll(',',slash+',')
  .replaceAll(';',slash+';');
const icsStamp = () => new Date().toISOString().split('.')[0].replace(/[-:]/g,'')+'Z';
const icsTime = (value:string) => value.replace(':','')+'00';
const compactDate = (value:string) => value.replace(/-/g,'');
const foldLine = (line:string):string => {
  const encoder=new TextEncoder();
  let out='',part='',bytes=0;
  for(const char of line) {
    const n=encoder.encode(char).length;
    if(bytes+n>75){out+=part+crlf;part=' ';bytes=1;}
    part+=char;bytes+=n;
  }
  return out+part;
};
const calendar = (events:string[][]):string => ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Tempo//2027 Planner//EN','CALSCALE:GREGORIAN',...events.flat(),'END:VCALENDAR'].map(foldLine).join(crlf)+crlf;
const blockEvents=(dateKey:string,blocks:TimeBlock[],stamp:string,titlePrefix='Tempo'):string[][] => {
  if(!isValidDateKey(dateKey))return [];
  return sortTimeBlocks(blocks).filter(b=>blockDurationMins(b)>0).map(b=>[
    'BEGIN:VEVENT',`UID:${icsEscape(dateKey+'-'+b.id)}@tempo.app`,`DTSTAMP:${stamp}`,
    `DTSTART:${compactDate(dateKey)}T${icsTime(b.start)}`,
    `DTEND:${compactDate(dateKey)}T${icsTime(b.end)}`,
    `SUMMARY:${icsEscape(titlePrefix+': '+b.title)}`,
    `DESCRIPTION:${icsEscape('Category: '+BLOCK_CATEGORY_META[b.category].label)}`,'END:VEVENT'
  ]);
};
const goalEvents=(goals:YearGoal[],stamp:string):string[][] => goals.filter(g=>is2027Date(g.targetDate)).map(g=>{
  const next=parseDate(g.targetDate);next.setDate(next.getDate()+1);
  const endDate=`${next.getFullYear()}${pad2(next.getMonth()+1)}${pad2(next.getDate())}`;
  return ['BEGIN:VEVENT',`UID:goal-${icsEscape(g.id)}@tempo.app`,`DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compactDate(g.targetDate)}`,`DTEND;VALUE=DATE:${endDate}`,
    `SUMMARY:${icsEscape('2027 Goal: '+g.title)}`,`DESCRIPTION:${icsEscape(PILLAR_META[g.pillar].label+' ('+g.quarter+') - Progress '+g.progress+'%')}`,'END:VEVENT'];
});
export const buildDayIcs=(dateKey:string,blocks:TimeBlock[],titlePrefix='Tempo') => calendar(blockEvents(dateKey,blocks,icsStamp(),titlePrefix));
export const build2027GoalsIcs=(goals:YearGoal[]) => calendar(goalEvents(goals,icsStamp()));
export const buildYearPlanIcs=(days:Record<string,DailyPlannerData>,goals:YearGoal[]) => {
  const stamp=icsStamp();
  const events=Object.entries(days).filter(([date])=>is2027Date(date)).sort(([a],[b])=>a.localeCompare(b))
    .flatMap(([date,day])=>blockEvents(date,day.blocks,stamp));
  return calendar([...events,...goalEvents(goals,stamp)]);
};
