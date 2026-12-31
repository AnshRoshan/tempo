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
    <div className="space-y-4">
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
