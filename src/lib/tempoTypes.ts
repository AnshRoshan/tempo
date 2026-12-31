export type GoalType = 'strength' | 'consistency' | 'walking';
export type LevelType = 'returning' | 'starting' | 'some';
export type RoutineStyle = 'strength' | 'walking' | 'custom';
export type SafetyAnswer = 'unscreened' | 'none' | 'flag' | 'unsure';
export type DayPair = '1,5' | '2,6' | '3,0' | '1,3,5' | '2,4,6';
export type EnergyLevel = '' | 'Low' | 'Steady' | 'Fresh';
export type SessionStatus = '' | 'Complete' | 'Partial' | 'Rest' | 'Missed';
export type ViewName = 'Today' | '90-day plan' | 'Track' | 'Progress' | 'Field guide' | 'Profile';
export type ThemeMode = 'light' | 'dark' | 'amoled';
export type UnitSystem = 'metric' | 'imperial';
export type ActivityType = 'walk' | 'run' | 'cycle' | 'hiit' | 'yoga' | 'swim' | 'sport' | 'other';
export type TrackSubTab = 'gps' | 'workouts' | 'fuel' | 'recovery';
export type ScheduleSubTab = 'day' | 'year' | 'fitness';

export interface CoreExercise {
  key: string;
  name: string;
  tip: string;
  glyphPath: string;
  perSide?: boolean;
}

export interface CustomExercise {
  id: string;
  name: string;
  tip: string;
  sets: number;
  repsRange: string;
  perSide: boolean;
}

export interface DayLog {
  sets: Record<string, number[]>;
  mins: string;
  walk: string;
  breaks: number;
  energy: EnergyLevel;
  status: SessionStatus;
  notes: string;
  weight: string;
  waist: string;
  habits: Record<string, boolean>;
}

export interface TrainingProfile {
  id: string;
  name: string;
  start: string;
  age: string;
  weight: string;
  height: string;
  goal: GoalType;
  level: LevelType;
  routine: RoutineStyle;
  safety: SafetyAnswer;
  pair: DayPair;
  third: boolean;
  workStart: string;
  workEnd: string;
  mob: string;
  train: string;
  walking: number;
  study: boolean;
  gate: boolean;
  habits: string[];
  customExercises: CustomExercise[];
  logs: Record<string, DayLog>;
}

export interface LocalStoreState {
  version: 2;
  active: string;
  theme: ThemeMode;
  profiles: Record<string, TrainingProfile>;
}

export interface DayPlanInfo {
  dayIndex: number;
  phaseIndex: number;
  kind: 'strength' | 'walk' | 'hold' | 'protected';
  sets: number;
  range: string;
  walking: number;
  mins: number;
  title: string;
}

export interface PhaseInfo {
  num: string;
  title: string;
  range: string;
  body: string;
}

export interface TimelineSlot {
  time: string;
  title: string;
  subtitle: string;
  muted: boolean;
}

export interface UserAccountInfo {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
}
