import React, { useMemo, useState } from 'react';
import { ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Settings2 } from 'lucide-react';
import { formatDate, todayKey } from '../lib/tempoLogic';
import type { TrainingProfile } from '../lib/tempoTypes';
import { clamp2027Date, hasFitnessActivity, hasPlannedDay, monthDateCells, MONTHS_2027, yearHabitStats } from '../lib/yearPlanner';
import type { DailyPlannerData } from '../lib/yearPlanner';

const weekdays = ['M','T','W','T','F','S','S'];
interface Props {
  profile: TrainingProfile;
  selectedDate: string;
  daysMap: Record<string, DailyPlannerData>;
  onPickDayForFocus: (date: string) => void;
  onToggleHabit: (date: string, habit: string, checked: boolean) => void;
  onEditHabits: () => void;
}

export const AnnualCalendar: React.FC<Props> = ({profile, selectedDate, daysMap, onPickDayForFocus, onToggleHabit, onEditHabits}) => {
  const [day, setDay] = useState(() => clamp2027Date(selectedDate));
  const month = Number(day.slice(5,7)) - 1;
  const today = todayKey();
  const stats = useMemo(() => yearHabitStats(profile.logs, profile.habits, today), [profile.logs, profile.habits, today]);
  const checked = profile.habits.filter(h => profile.logs[day]?.habits?.[h]).length;
  const future = day > today;
  const activity = (date: string) => {
    if (profile.habits.some(h => profile.logs[date]?.habits?.[h])) return 'habit';
    if (hasFitnessActivity(profile.logs[date])) return 'fitness';
    if (hasPlannedDay(daysMap[date])) return 'planned';
    return '';
  };
  const selectMonth = (m:number) => setDay(MONTHS_2027[m].key);
  const cellsForMonth=monthDateCells(month);
  const lastFilled=cellsForMonth.reduce((last,d,i)=>d?i:last,0);
  const visibleMonthCells=cellsForMonth.slice(0,Math.ceil((lastFilled+1)/7)*7);
  return <section className="flex flex-col gap-3" aria-label="Complete 2027 calendar">
    <div className="tempo-year-toolbar order-0">
      <div className="tempo-year-activity">
        <span className="text-sm font-bold tabular-nums">{stats.activeDays}<span className="font-normal text-[var(--sub)]"> / 365 days</span></span>
        <div className="tempo-progress-track" role="progressbar" aria-label="Days with a habit checked" aria-valuemin={0} aria-valuemax={365} aria-valuenow={stats.activeDays}><span style={{width:stats.activeDays/365*100+'%'}}/></div>
        <span className="text-xs text-[var(--sub)]">{Math.round(stats.activeDays/365*100)}%</span>
      </div>
      <div className="tempo-year-actions">
        <button type="button" onClick={() => document.getElementById('resolutions')?.scrollIntoView({block:'start'})} className="tempo-primary-action">Set a resolution <ArrowRight size={15}/></button>
        <button type="button" onClick={()=>{setDay(clamp2027Date(today));document.getElementById('year-day-detail')?.scrollIntoView({block:'start'});}} className="tempo-secondary-action">{today.startsWith('2027-')?'Daily check-in':'Plan January 1'}</button>
      </div>
    </div>
    <div className="order-2 xl:order-1 min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3 sm:p-4 shadow-[var(--shadow)]">
      <div className="flex flex-wrap justify-between items-center gap-2 mb-2">
        <h2 className="text-base font-bold">Year overview</h2>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--sub)] mb-3" aria-label="Calendar legend">
        <span className="inline-flex items-center gap-1.5"><i className="tempo-date-dot" data-activity="habit"/> Habit checked</span>
        <span className="inline-flex items-center gap-1.5"><i className="tempo-date-dot" data-activity="fitness"/> Movement</span>
        <span className="inline-flex items-center gap-1.5"><i className="tempo-date-dot" data-activity="planned"/> Plan</span>
      </div>
      <div className="tempo-year-grid">
        {MONTHS_2027.map(m => {
          const cells = monthDateCells(m.idx);
          const count = cells.filter(d => d && activity(d)).length;
          return <button type="button" key={m.key} onClick={() => {selectMonth(m.idx);document.getElementById('year-month-detail')?.scrollIntoView({block:'start'});}} aria-pressed={month === m.idx}
            aria-label={`${m.name} 2027, ${count} days recorded`} className={`tempo-mini-month ${month === m.idx ? 'active' : ''}`}>
            <span className="flex justify-between items-center text-sm font-bold"><span>{m.name}</span><span className="tempo-month-quarter">{count ? `${count} days` : m.quarter}</span></span>
            <span className="grid grid-cols-7 gap-[2px] mt-1.5 text-center" aria-hidden="true">
              {weekdays.map((w,i)=><span className="text-[9px] font-semibold text-[var(--sub)]" key={i}>{w}</span>)}
              {cells.map((d,i)=><span key={d ?? i} data-activity={d ? activity(d) : ''} className={`tempo-mini-date ${d === day ? 'selected' : ''}`}>{d ? Number(d.slice(8)) : ''}</span>)}
            </span>
          </button>;
        })}
      </div>
    </div>
    <div id="year-month-detail" style={{scrollMarginTop:76}} className="order-1 xl:order-2 grid grid-cols-1 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] gap-4">
      <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5 shadow-[var(--shadow)]">
        <div className="flex justify-between items-center gap-2 mb-4">
          <h3 className="text-lg font-bold">{MONTHS_2027[month].name} 2027</h3>
          <div className="flex gap-2">
            <button type="button" aria-label="Previous month" disabled={month===0} onClick={()=>selectMonth(month-1)} className="size-10 rounded-xl border border-[var(--line)] grid place-items-center disabled:opacity-35"><ChevronLeft size={18}/></button>
            <button type="button" aria-label="Next month" disabled={month===11} onClick={()=>selectMonth(month+1)} className="size-10 rounded-xl border border-[var(--line)] grid place-items-center disabled:opacity-35"><ChevronRight size={18}/></button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1.5 mb-2">
          {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(w=><span key={w} className="text-center text-[11px] text-[var(--sub)] font-semibold">{w}</span>)}
          {visibleMonthCells.map((d,i)=>d ? <button key={d} type="button" onClick={()=>setDay(d)} aria-pressed={d===day}
            aria-label={`Select ${d}${d===today?', today':''}`} title={activity(d) || 'No recorded activity'} data-activity={activity(d)}
            className={`tempo-day-cell ${d===day?'selected':''} ${d===today?'today':''}`}><span>{Number(d.slice(8))}</span><i className="tempo-date-dot" data-activity={activity(d)} aria-hidden="true"/></button>
            : <span key={`empty-${i}`} className="min-h-11"/>)}
        </div>
      </section>
      <section id="year-day-detail" style={{scrollMarginTop:76}} className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5 shadow-[var(--shadow)] min-w-0">
        <h3 className="text-lg font-bold">{formatDate(day)}</h3>
        <div className="flex items-center justify-between mt-5 mb-2 gap-2"><h4 className="font-bold text-sm">Daily habits <span className="font-normal text-[var(--sub)]">{checked}/{profile.habits.length}</span></h4>
          <button type="button" onClick={onEditHabits} className="inline-flex items-center gap-1 min-h-9 px-2 text-xs font-semibold rounded-lg border border-[var(--line)] hover:bg-[var(--tint)]"><Settings2 size={14}/> Edit habits</button></div>
        {future && <p className="mb-2 text-xs text-[var(--sub)]">You can plan this day now. Check off habits when the day arrives.</p>}
        <div className="space-y-2">
          {profile.habits.length ? profile.habits.map(h => {const done=profile.logs[day]?.habits?.[h] === true;return <button key={h} type="button" aria-pressed={done} disabled={future} onClick={()=>onToggleHabit(day,h,!done)} className="tempo-habit-button w-full text-left flex items-center gap-2.5 min-h-11 rounded-xl border border-[var(--line)] p-2.5 hover:bg-[var(--tint)] disabled:opacity-60">
            <span className={`size-5 rounded-md border grid place-items-center shrink-0 ${done?'bg-[var(--blue)] border-[var(--blue)] text-[var(--accent-ink)]':'border-[var(--sub)]'}`}>{done&&<Check size={14}/>}</span><span className="text-sm font-medium break-words min-w-0">{h}</span>
          </button>}) : <p className="text-sm text-[var(--sub)]">Add a habit to start your daily check-ins.</p>}
        </div>
        <div className="border-t border-[var(--line)] mt-4 pt-4">
          <p className="text-xs text-[var(--sub)]">Year to date: <strong className="text-[var(--ink)]">{stats.checkIns}</strong> habit check-ins across <strong className="text-[var(--ink)]">{stats.activeDays}</strong> days.</p>
          <button type="button" onClick={()=>onPickDayForFocus(day)} className="mt-3 w-full min-h-11 rounded-xl flex items-center justify-center gap-2 bg-[var(--blue)] text-[var(--accent-ink)] font-bold text-sm">Open day planner <ArrowRight size={16}/></button>
        </div>
      </section>
    </div>
  </section>;
};
