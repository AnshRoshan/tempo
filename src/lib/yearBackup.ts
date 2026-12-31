import { importBackupPayload, exportProfileBackup, isValidDateKey, sanitizeText, generateId } from './tempoLogic';
import type { TrainingProfile } from './tempoTypes';
import { BLOCK_CATEGORY_META, PILLAR_META, is2027Date } from './yearPlanner';
import type { DailyPlannerData, YearGoal, BlockCategory, TaskPriority, LifePillar } from './yearPlanner';

export type PlannerBackup = { days: Record<string, DailyPlannerData>; goals: YearGoal[] };
const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid planner backup object.');
  return value as Record<string, unknown>;
};
const num = (value: unknown, max: number) => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max) throw new Error('Invalid number in planner backup.');
  return Math.round(value);
};
const txt = (value: unknown, max: number) => {
  if (typeof value !== 'string') throw new Error('Invalid text in planner backup.');
  return sanitizeText(value,max);
};
const optional = (value: unknown, max: number) => value === undefined ? '' : txt(value,max);
const id = (value: unknown) => {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(value) || ['__proto__','constructor','prototype'].includes(value)) throw new Error('Invalid planner identifier.');
  return value;
};
const flag = (value: unknown) => {
  if (typeof value !== 'boolean') throw new Error('Invalid planner checkbox.');
  return value;
};
const category = (value: unknown) => {
  if (typeof value !== 'string' || !Object.hasOwn(BLOCK_CATEGORY_META,value)) throw new Error('Unknown planner category.');
  return value as BlockCategory;
};
const list = (value: unknown, limit: number): unknown[] => {
  if (!Array.isArray(value) || value.length > limit) throw new Error('Planner backup has too many entries or an invalid list.');
  return value;
};
const unique = <T extends {id:string}>(entries:T[]):T[] => {
  if (new Set(entries.map(e=>e.id)).size !== entries.length) throw new Error('Planner backup contains duplicate IDs.');
  return entries;
};
const time = (value: unknown) => {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new Error('Invalid time in planner backup.');
  return value;
};

export function exportYearProfile(profile: TrainingProfile, days: Record<string,DailyPlannerData>, goals: YearGoal[]) {
  return {...exportProfileBackup(profile), planner2027: {version:1, days, goals}};
}

export function readYearProfile(payload: unknown): {profile: TrainingProfile; planner: PlannerBackup} {
  const source = object(payload);
  // Always import a copy, never overwrite an existing profile by ID.
  const profile = {...importBackupPayload(payload),id:generateId('imp')};
  if (source.planner2027 === undefined) return {profile,planner:{days:{},goals:[]}};
  const planner = object(source.planner2027);
  if (planner.version !== 1) throw new Error('Unsupported planner backup version.');
  const rawDays = Object.entries(object(planner.days));
  if (rawDays.length > 2500) throw new Error('Planner backup has too many days.');
  const days: Record<string, DailyPlannerData> = {};
  for (const [date, value] of rawDays) {
    const d = object(value);
    if (!isValidDateKey(date) || d.dateKey !== date) throw new Error('Invalid planner date.');
    days[date] = {
      dateKey: date, intention: txt(d.intention,240), focusMinutes:num(d.focusMinutes,1440), pomodorosDone:num(d.pomodorosDone,100),
      blocks: unique(list(d.blocks,40).map(value => {
        const b=object(value);
        const start=time(b.start),end=time(b.end);
        if (start >= end) throw new Error('Planner block ends before it starts.');
        return {id:id(b.id),start,end,title:txt(b.title,120),category:category(b.category),done:flag(b.done),note:optional(b.note,300)};
      })),
      tasks: unique(list(d.tasks,60).map(value => {
        const t=object(value);
        if (typeof t.priority !== 'string' || !['high','medium','low'].includes(t.priority)) throw new Error('Unknown task priority.');
        return {id:id(t.id),title:txt(t.title,120),priority:t.priority as TaskPriority,category:category(t.category),done:flag(t.done),isTop3:flag(t.isTop3),estMins:num(t.estMins,1440)};
      }))
    };
  }
  const goals: YearGoal[] = unique(list(planner.goals,200).map(value => {
    const g=object(value);
    if (typeof g.pillar!=='string' || !Object.hasOwn(PILLAR_META,g.pillar)) throw new Error('Unknown resolution category.');
    if (typeof g.quarter!=='string' || !['Q1','Q2','Q3','Q4','Year'].includes(g.quarter)) throw new Error('Unknown resolution quarter.');
    if (typeof g.targetDate!=='string' || !is2027Date(g.targetDate)) throw new Error('Resolution target must be in 2027.');
    const progress=num(g.progress,100);
    return {id:id(g.id),title:txt(g.title,120),pillar:g.pillar as LifePillar,quarter:g.quarter as YearGoal['quarter'],targetDate:g.targetDate,progress,done:progress===100,note:optional(g.note,300)};
  }));
  return {profile,planner:{days,goals}};
}
