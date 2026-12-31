import React from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Dumbbell, Pencil } from 'lucide-react';
import { addDays, computeDayPlan, formatDate, PHASES } from '../lib/tempoLogic';
import type { DayPlanInfo, ScheduleSubTab, TrainingProfile } from '../lib/tempoTypes';
import type { DailyPlannerData, YearGoal } from '../lib/yearPlanner';
import { CalendarCard } from './CalendarCard';
import { DayFocusPanel } from './DayFocusPanel';
import { Year2027Panel } from './Year2027Panel';

interface PlanViewProps {
  profile: TrainingProfile;
  picked: string;
  monthKey: string;
  dayPlan: DayPlanInfo;
  subTab: ScheduleSubTab;
  onChangeSubTab: (tab: ScheduleSubTab) => void;
  plannerDate: string;
  onChangePlannerDate: (dateKey: string) => void;
  plannerDay: DailyPlannerData;
  plannerDaysMap: Record<string, DailyPlannerData>;
  yearGoals: YearGoal[];
  onUpdatePlannerDay: (
    dateKey: string,
    updater: (prev: DailyPlannerData) => DailyPlannerData,
    toastMsg?: string
  ) => void;
  onSaveGoal: (goal: YearGoal) => void;
  onToggleYearHabit: (date: string, habit: string, checked: boolean) => void;
  onDeleteGoal: (goalId: string) => void;
  onDownloadIcs: (content: string, filename: string) => void;
  onToast: (msg: string) => void;
  onSelectDay: (dayKey: string) => void;
  onOpenDayInToday: (dayKey: string) => void;
  onChangeMonth: (delta: number) => void;
  onEditPlan: () => void;
}

const WALKING_PHASES = [
  'Begin with short, easy walks on level ground.',
  'Repeat a comfortable distance. Add a few minutes only when ready.',
  'Keep an easy conversational pace; choose more time only if it feels comfortable.',
  'Keep the routine sustainable. Compare comfort, not speed.',
];

const SCHEDULE_TABS: Array<{ id: ScheduleSubTab; label: string; mobileLabel: string; Icon: React.FC<{ className?: string }> }> = [
  { id: 'day', label: 'Day Focus', mobileLabel: 'Day Focus', Icon: Clock },
  { id: 'year', label: '2027 Calendar', mobileLabel: 'Year', Icon: CalendarDays },
  { id: 'fitness', label: '90-Day Fitness', mobileLabel: 'Fitness', Icon: Dumbbell },
];

export const PlanView: React.FC<PlanViewProps> = ({
  profile,
  picked,
  monthKey,
  dayPlan,
  subTab,
  onChangeSubTab,
  plannerDate,
  onChangePlannerDate,
  plannerDay,
  plannerDaysMap,
  yearGoals,
  onUpdatePlannerDay,
  onSaveGoal,
  onToggleYearHabit,
  onDeleteGoal,
  onDownloadIcs,
  onToast,
  onSelectDay,
  onOpenDayInToday,
  onChangeMonth,
  onEditPlan,
}) => {
  const planEnd = addDays(profile.start, 89);
  const upcomingCount = Math.min(7, Math.max(0, 90 - dayPlan.dayIndex + 1));

  return (
    <div className="space-y-5">
      <div className={subTab==='year' ? 'sr-only' : 'flex flex-wrap items-end justify-between gap-4'}>
        <div>
          <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
            {subTab === 'fitness'
              ? `Fitness program · Day ${dayPlan.dayIndex} of 90`
              : 'Healthy 2027 · Work, Focus & Fitness'}
          </p>
          <h1 className="text-[30px] sm:text-[38px] font-extrabold leading-[1.08] mt-1.5">
            2027 planner
          </h1>
          <p className="text-[14px] text-[var(--sub)] mt-1">
            Organize your whole day, focus deeply, and plan all 12 months alongside your health.
          </p>
        </div>

        {/* Date stepper matches active tab */}
        {subTab === 'day' && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onChangePlannerDate(addDays(plannerDate, -1))}
              aria-label="Previous day"
              className="w-10 h-10 rounded-xl border border-[var(--line)] bg-[var(--card)] grid place-items-center hover:bg-[var(--tint)]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <label className="flex items-center border border-[var(--line)] bg-[var(--card)] px-3 min-h-[40px] rounded-xl cursor-pointer">
              <input
                type="date"
                aria-label="Selected schedule date"
                min="2026-12-01"
                max="2028-12-31"
                value={plannerDate}
                onChange={(e) => e.target.value && onChangePlannerDate(e.target.value)}
                className="bg-transparent text-[13px] font-medium tabular-nums outline-none w-[128px]"
              />
            </label>
            <button
              type="button"
              onClick={() => onChangePlannerDate(addDays(plannerDate, 1))}
              aria-label="Next day"
              className="w-10 h-10 rounded-xl border border-[var(--line)] bg-[var(--card)] grid place-items-center hover:bg-[var(--tint)]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {subTab === 'fitness' && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={picked <= profile.start}
              onClick={() => onSelectDay(addDays(picked, -1))}
              aria-label="Previous plan day"
              className="w-10 h-10 rounded-xl border border-[var(--line)] bg-[var(--card)] grid place-items-center hover:bg-[var(--tint)] disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <label className="flex items-center border border-[var(--line)] bg-[var(--card)] px-3 min-h-[40px] rounded-xl cursor-pointer">
              <input
                type="date"
                aria-label="Selected plan day"
                min={profile.start}
                max={planEnd}
                value={picked}
                onChange={(e) => e.target.value && onSelectDay(e.target.value)}
                className="bg-transparent text-[13px] font-medium tabular-nums outline-none w-[128px]"
              />
            </label>
            <button
              type="button"
              disabled={picked >= planEnd}
              onClick={() => onSelectDay(addDays(picked, 1))}
              aria-label="Next plan day"
              className="w-10 h-10 rounded-xl border border-[var(--line)] bg-[var(--card)] grid place-items-center hover:bg-[var(--tint)] disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Segmented sub-tabs matching TrackView */}
      <div
        role="tablist"
        aria-label="Schedule sections"
        className="tempo-section-tabs grid grid-cols-3 gap-1.5 sm:gap-2 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-1.5 min-w-0"
      >
        {SCHEDULE_TABS.map(({ id, label, mobileLabel, Icon }) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => onChangeSubTab(id)}
              className={`flex items-center justify-center gap-1.5 sm:gap-2 min-w-0 min-h-[42px] px-1.5 sm:px-3 rounded-xl text-[12px] sm:text-[13px] font-semibold transition whitespace-nowrap overflow-hidden ${
                active
                  ? 'bg-[var(--blue)] text-[var(--accent-ink)]'
                  : 'text-[var(--sub)] hover:bg-[var(--tint)] hover:text-[var(--ink)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="sm:hidden truncate">{mobileLabel}</span>
              <span className="hidden sm:inline truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'day' && (
        <DayFocusPanel
          profile={profile}
          dateKey={plannerDate}
          day={plannerDay}
          onUpdateDay={(updater, msg) => onUpdatePlannerDay(plannerDate, updater, msg)}
          onDownloadIcs={onDownloadIcs}
          onToast={onToast}
        />
      )}

      {subTab === 'year' && (
        <Year2027Panel
          key={profile.id}
          profile={profile}
          selectedDate={plannerDate}
          daysMap={plannerDaysMap}
          goals={yearGoals}
          onToggleHabit={onToggleYearHabit}
          onEditHabits={onEditPlan}
          onPickDayForFocus={(dateKey) => {
            onChangePlannerDate(dateKey);
            onChangeSubTab('day');
            window.scrollTo(0, 0);
          }}
          onSaveGoal={onSaveGoal}
          onDeleteGoal={onDeleteGoal}
          onDownloadIcs={onDownloadIcs}
          onToast={onToast}
        />
      )}

      {subTab === 'fitness' && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.72fr)_minmax(275px,0.94fr)] gap-5 items-start">
          <div className="grid gap-4 min-w-0">
            <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)]">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                    Your progression · Day {dayPlan.dayIndex}
                  </p>
                  <h2 className="text-[22px] font-bold mt-1">Four phases</h2>
                </div>
              </div>

              <div className="space-y-3">
                {PHASES.map((phase, idx) => {
                  const isActive = idx === dayPlan.phaseIndex;
                  const bodyText =
                    profile.safety === 'flag' || profile.safety === 'unsure'
                      ? 'Paused pending individual guidance.'
                      : profile.routine === 'walking' || profile.goal === 'walking'
                        ? WALKING_PHASES[idx]
                        : phase.body;
                  return (
                    <div
                      key={phase.num}
                      className={`rounded-xl border p-4 transition ${
                        isActive
                          ? 'bg-[var(--pale)] border-[var(--blue)]'
                          : 'bg-transparent border-[var(--line)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--sub)] font-medium">
                        <span className="font-mono-num font-semibold">
                          Phase {phase.num}{isActive ? ' · Current' : ''}
                        </span>
                        <span className="tabular-nums">{phase.range}</span>
                      </div>
                      <h3 className="text-[18px] font-bold mt-1.5">{phase.title}</h3>
                      <p className="text-[13.5px] text-[var(--sub)] mt-1 leading-relaxed">
                        {bodyText}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)]">
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                Next seven days
              </p>
              <h2 className="text-[22px] font-bold mt-1 mb-3">Session planner</h2>
              <div className="divide-y divide-[var(--line)]">
                {Array.from({ length: upcomingCount }, (_, n) => {
                  const k = addDays(picked, n);
                  const d = computeDayPlan(k, profile);
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => onOpenDayInToday(k)}
                      className="w-full min-h-[50px] flex items-center justify-between gap-3 py-2.5 text-left hover:text-[var(--blue)] transition"
                    >
                      <span className="font-semibold text-[14px] tabular-nums">{formatDate(k)}</span>
                      <span className="inline-flex items-center gap-1.5 text-[13.5px] text-[var(--sub)]">
                        {d.title}
                        <ChevronRight className="w-4 h-4" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          <div className="grid gap-4 min-w-0">
            <CalendarCard
              profile={profile}
              picked={picked}
              monthKey={monthKey}
              onSelectDay={onSelectDay}
              onChangeMonth={onChangeMonth}
            />
            <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-3">
              <div>
                <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                  Guardrails
                </p>
                <h2 className="text-[20px] font-bold mt-1">Adjust, don’t catch up</h2>
              </div>
              <p className="text-[14px] text-[var(--sub)] leading-relaxed">
                Only add repetitions or a set if your last session felt comfortable and you recovered. Rest or repeat a previous dose when tired. Don’t double the next workout.
              </p>
              <p className="text-[14px] text-[var(--sub)] leading-relaxed">
                Walking comes first. Running is not required. After inactivity, check with a clinician before beginning vigorous exercise.
              </p>
              <button
                type="button"
                onClick={onEditPlan}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[13px] font-semibold hover:bg-[var(--tint)] transition"
              >
                <Pencil className="w-4 h-4" />
                Adjust my plan
              </button>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
