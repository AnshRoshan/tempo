import React, { useEffect, useState } from 'react';
import { ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Clock, Droplets, Footprints, Moon, Navigation, Pencil, Utensils } from 'lucide-react';
import {
  addDays,
  CORE_EXERCISES,
  countLoggedSets,
  formatDate,
  pad2,
  PHASES,
} from '../lib/tempoLogic';
import type { DailyWellness } from '../lib/fitnessTools';
import { findNextBlock } from '../lib/yearPlanner';
import type { DailyPlannerData } from '../lib/yearPlanner';
import type { DayLog, DayPlanInfo, EnergyLevel, ScheduleSubTab, SessionStatus, TrackSubTab, TrainingProfile } from '../lib/tempoTypes';
import { ExerciseGlyph, HeroTrackArt } from './Brand';
import { CalendarCard } from './CalendarCard';
import { HabitsCard } from './HabitsCard';
import { RestTimer } from './RestTimer';
import { TimelineCard } from './TimelineCard';

interface TodayViewProps {
  profile: TrainingProfile;
  picked: string;
  monthKey: string;
  dayPlan: DayPlanInfo;
  log: DayLog;
  onSelectDay: (dayKey: string) => void;
  onChangeMonth: (delta: number) => void;
  onOpenSetDialog: (exerciseKey: string, setIndex: number, name: string, range: string, perSide: boolean, maxCap: number) => void;
  onSaveCheckin: (updated: Partial<DayLog>) => void;
  onAdjustBreaks: (delta: number) => void;
  onToggleHabit: (habit: string, checked: boolean) => void;
  onEditProfile: () => void;
  onOpenCustomExercise: () => void;
  wellness: DailyWellness;
  stepGoal: number;
  calorieGoal: number;
  onQuickAddWater: (ml: number) => void;
  onOpenTrackTab: (tab: TrackSubTab) => void;
  plannerDay: DailyPlannerData;
  onTogglePlannerTask: (taskId: string) => void;
  onOpenScheduleTab: (tab: ScheduleSubTab) => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  profile,
  picked,
  monthKey,
  dayPlan,
  log,
  onSelectDay,
  onChangeMonth,
  onOpenSetDialog,
  onSaveCheckin,
  onAdjustBreaks,
  onToggleHabit,
  onEditProfile,
  onOpenCustomExercise,
  wellness,
  stepGoal,
  calorieGoal,
  onQuickAddWater,
  onOpenTrackTab,
  plannerDay,
  onTogglePlannerTask,
  onOpenScheduleTab,
}) => {
  const [status, setStatus] = useState<SessionStatus>(log.status);
  const [energy, setEnergy] = useState<EnergyLevel>(log.energy);
  const [mins, setMins] = useState(log.mins);
  const [walk, setWalk] = useState(log.walk);
  const [notes, setNotes] = useState(log.notes);
  const [weight, setWeight] = useState(log.weight);
  const [waist, setWaist] = useState(log.waist);

  useEffect(() => {
    setStatus(log.status);
    setEnergy(log.energy);
    setMins(log.mins);
    setWalk(log.walk);
    setNotes(log.notes);
    setWeight(log.weight);
    setWaist(log.waist);
  }, [picked, log.status, log.energy, log.mins, log.walk, log.notes, log.weight, log.waist]);

  const planEnd = addDays(profile.start, 89);
  const activeMinutes = (Number(log.mins) || 0) + (Number(log.walk) || 0);
  const totalSetsLogged = countLoggedSets(log);

  const heroTitle = {
    strength: profile.routine === 'custom' ? 'Custom\nsession.' : 'Strength,\nat home.',
    walk: 'Walk &\nreset.',
    hold: 'Pause &\ncheck in.',
    protected: 'Room for\nrest.',
  }[dayPlan.kind];

  const heroDesc = {
    strength:
      profile.routine === 'custom'
        ? 'Your personal exercise list for today. Keep reps smooth and controlled.'
        : 'A short, equipment-free circuit. Finish feeling like you could do a little more.',
    walk: 'Take an easy walk at a pace that leaves room for conversation.',
    hold: 'No exercise prescription while a safety question is open. Log a check-in or review your profile.',
    protected: 'An optional rest-day buffer. No make-up workout is needed.',
  }[dayPlan.kind];

  const jumpTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el.focus({ preventScroll: true });
    }
  };

  const handleSubmitCheckin = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCheckin({ status, energy, mins, walk, notes, weight, waist });
  };

  const routineExercises =
    profile.routine === 'custom' && profile.customExercises.length > 0
      ? profile.customExercises.map((ex) => ({
          key: ex.id,
          name: ex.name,
          tip: ex.tip || 'Custom movement configured in your profile.',
          sets: ex.sets,
          range: ex.repsRange,
          perSide: ex.perSide,
          glyphPath: undefined as string | undefined,
        }))
      : [
          ...CORE_EXERCISES.map((ex) => ({
            key: ex.key,
            name: ex.name,
            tip: ex.tip,
            sets: dayPlan.sets,
            range: dayPlan.range,
            perSide: Boolean(ex.perSide),
            glyphPath: ex.glyphPath,
          })),
          ...profile.customExercises.map((ex) => ({
            key: ex.id,
            name: ex.name,
            tip: ex.tip || 'Custom movement configured in your profile.',
            sets: ex.sets,
            range: ex.repsRange,
            perSide: ex.perSide,
            glyphPath: undefined as string | undefined,
          })),
        ];

  return (
    <div>
      {/* Title line + date stepper */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div className="min-w-0">
          <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
            Day {pad2(dayPlan.dayIndex)} / 90 · {formatDate(picked, { weekday: 'long', day: 'numeric', month: 'short' })}
          </p>
          <h1 className="text-[30px] sm:text-[38px] font-extrabold leading-[1.08] mt-1.5">
            Daily journal
          </h1>
          <p className="text-[14px] text-[var(--sub)] mt-1">
            Your session, breaks and check-in in one place.
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={picked <= profile.start}
            onClick={() => onSelectDay(addDays(picked, -1))}
            aria-label="Previous plan day"
            className="w-10 h-10 rounded-xl border border-[var(--line)] bg-[var(--card)] grid place-items-center hover:bg-[var(--tint)] disabled:opacity-40 disabled:cursor-not-allowed transition"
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
            className="w-10 h-10 rounded-xl border border-[var(--line)] bg-[var(--card)] grid place-items-center hover:bg-[var(--tint)] disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.72fr)_minmax(275px,0.94fr)] gap-5 items-start">
        {/* Main Column */}
        <div className="grid gap-4 min-w-0">
          {/* Hero Card — harmonized tonal surface in both Light & Dark modes */}
          <div
            className="relative overflow-hidden rounded-[20px] border border-[var(--hero-line)] text-[var(--hero-ink)] min-h-[214px] sm:min-h-[236px] flex items-center"
            style={{ background: 'linear-gradient(120deg, var(--hero-bg) 0%, var(--hero-bg-end) 100%)' }}
          >
            <HeroTrackArt />
            <div
              className="absolute inset-0 z-0 pointer-events-none"
              style={{ background: 'linear-gradient(90deg, var(--hero-bg) 28%, transparent 88%)' }}
            />
            <div className="relative z-10 w-[82%] sm:w-[68%] p-6 sm:p-7">
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.04em] text-[var(--blue)]">
                New Year 2027 · Phase {PHASES[dayPlan.phaseIndex].num} · {PHASES[dayPlan.phaseIndex].title}
              </p>
              <h2 className="text-[32px] sm:text-[42px] font-extrabold leading-[1.03] tracking-[-0.04em] whitespace-pre-line mt-2.5 mb-2 text-[var(--hero-ink)]">
                {heroTitle}
              </h2>
              <p className="text-[13.5px] text-[var(--hero-sub)] max-w-[380px] leading-relaxed">
                {heroDesc}
              </p>
              <div className="flex flex-wrap items-center gap-3 mt-5">
                <button
                  type="button"
                  onClick={() => jumpTo(dayPlan.kind === 'strength' ? 'routine' : 'checkin')}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl bg-[var(--hero-cta)] text-[var(--hero-cta-ink)] text-[13px] font-semibold hover:bg-[var(--blue-hover)] transition whitespace-nowrap"
                >
                  {dayPlan.kind === 'strength' ? 'Open routine' : 'Open check-in'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <span className="text-[12.5px] text-[var(--hero-sub)] tabular-nums">
                  {dayPlan.mins > 0 ? `About ${dayPlan.mins} min` : 'No workout target'}
                </span>
              </div>
            </div>
          </div>

          {/* 3-Metric Strip */}
          <div className="grid grid-cols-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-[var(--shadow)] py-4 divide-x divide-[var(--line)]">
            <div className="px-4 sm:px-5 min-w-0">
              <p className="font-mono-num text-[10px] font-semibold tracking-[0.05em] text-[var(--sub)] truncate">
                Plan day
              </p>
              <p className="text-[22px] sm:text-[26px] font-bold tabular-nums leading-tight mt-0.5">
                {pad2(dayPlan.dayIndex)}{' '}
                <span className="text-[12px] font-medium text-[var(--sub)]">/ 90</span>
              </p>
            </div>
            <div className="px-4 sm:px-5 min-w-0">
              <p className="font-mono-num text-[10px] font-semibold tracking-[0.05em] text-[var(--sub)] truncate">
                Active min
              </p>
              <p className="text-[22px] sm:text-[26px] font-bold tabular-nums leading-tight mt-0.5">
                {activeMinutes}{' '}
                <span className="text-[12px] font-medium text-[var(--sub)]">logged</span>
              </p>
            </div>
            <div className="px-4 sm:px-5 min-w-0">
              <p className="font-mono-num text-[10px] font-semibold tracking-[0.05em] text-[var(--sub)] truncate">
                Desk breaks
              </p>
              <p className="text-[22px] sm:text-[26px] font-bold tabular-nums leading-tight mt-0.5">
                {log.breaks || 0}{' '}
                <span className="text-[12px] font-medium text-[var(--sub)]">logged</span>
              </p>
            </div>
          </div>

          {/* Daily Wellness Pulse Strip (links directly to Track hub) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => onOpenTrackTab('gps')}
              className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3.5 py-2.5 text-left hover:border-[var(--blue)] transition"
            >
              <span className="flex items-center justify-between text-[11px] font-semibold text-[var(--sub)]">
                Steps <Footprints className="w-3.5 h-3.5 text-[var(--blue)]" />
              </span>
              <span className="block text-[16px] font-bold tabular-nums mt-0.5">
                {wellness.steps.toLocaleString()}
                <span className="text-[11px] font-normal text-[var(--sub)]"> / {(stepGoal / 1000).toFixed(0)}k</span>
              </span>
            </button>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3.5 py-2.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onOpenTrackTab('fuel')}
                className="text-left min-w-0"
              >
                <span className="flex items-center gap-1 text-[11px] font-semibold text-[var(--sub)]">
                  <Droplets className="w-3.5 h-3.5 text-[var(--blue)]" /> Water
                </span>
                <span className="block text-[16px] font-bold tabular-nums mt-0.5">
                  {(wellness.waterMl / 1000).toFixed(1)}L
                </span>
              </button>
              <button
                type="button"
                onClick={() => onQuickAddWater(250)}
                aria-label="Add 250 ml water"
                className="min-h-[30px] px-2 rounded-lg bg-[var(--pale)] text-[var(--blue)] text-[11px] font-bold hover:opacity-85 shrink-0"
              >
                +250
              </button>
            </div>
            <button
              type="button"
              onClick={() => onOpenTrackTab('recovery')}
              className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3.5 py-2.5 text-left hover:border-[var(--blue)] transition"
            >
              <span className="flex items-center justify-between text-[11px] font-semibold text-[var(--sub)]">
                Sleep <Moon className="w-3.5 h-3.5 text-[var(--blue)]" />
              </span>
              <span className="block text-[16px] font-bold tabular-nums mt-0.5">
                {wellness.sleepHours > 0 ? `${wellness.sleepHours}h` : 'Log'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenTrackTab('fuel')}
              className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3.5 py-2.5 text-left hover:border-[var(--blue)] transition"
            >
              <span className="flex items-center justify-between text-[11px] font-semibold text-[var(--sub)]">
                Fuel <Utensils className="w-3.5 h-3.5 text-[var(--blue)]" />
              </span>
              <span className="block text-[16px] font-bold tabular-nums mt-0.5">
                {wellness.meals.reduce((s, m) => s + m.kcal, 0)}
                <span className="text-[11px] font-normal text-[var(--sub)]"> / {calorieGoal}</span>
              </span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onOpenTrackTab('gps')}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border border-[var(--line)] bg-[var(--card)] text-[12px] font-semibold hover:bg-[var(--tint)] transition"
            >
              <Navigation className="w-3.5 h-3.5 text-[var(--blue)]" />
              Start GPS walk / run
            </button>
            <button
              type="button"
              onClick={() => onOpenTrackTab('workouts')}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border border-[var(--line)] bg-[var(--card)] text-[12px] font-semibold hover:bg-[var(--tint)] transition"
            >
              HIIT timer & 2027 templates
            </button>
          </div>

          {/* 2027 Focus & Schedule Quick Card */}
          {(() => {
            const now = new Date();
            const nowHHMM = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
            const nextBlock = findNextBlock(plannerDay.blocks, nowHHMM);
            const topTasks = plannerDay.tasks.filter((t) => t.isTop3).slice(0, 3);
            const fallbackTasks = topTasks.length > 0 ? topTasks : plannerDay.tasks.slice(0, 3);
            return (
              <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5 shadow-[var(--shadow)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono-num text-[10.5px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                      2027 Focus & Schedule · {plannerDay.focusMinutes} min focused today
                    </p>
                    <h2 className="text-[18px] font-bold mt-0.5">
                      {plannerDay.intention.trim() || 'Plan your day & priorities'}
                    </h2>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenScheduleTab('day')}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[var(--pale)] text-[var(--blue)] text-[12px] font-bold hover:opacity-90 transition whitespace-nowrap"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      Day planner
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenScheduleTab('year')}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border border-[var(--line)] text-[12px] font-semibold hover:bg-[var(--tint)] transition whitespace-nowrap"
                    >
                      <CalendarDays className="w-3.5 h-3.5" />
                      2027 year
                    </button>
                  </div>
                </div>

                {nextBlock && (
                  <div className="rounded-xl border border-[var(--line)] bg-[var(--tint)]/45 px-3.5 py-2 flex items-center justify-between gap-2 text-[12.5px]">
                    <span className="font-semibold truncate">Next: {nextBlock.title}</span>
                    <span className="font-mono-num text-[var(--sub)] tabular-nums shrink-0">
                      {nextBlock.start}–{nextBlock.end}
                    </span>
                  </div>
                )}

                {fallbackTasks.length > 0 ? (
                  <ul className="space-y-1.5">
                    {fallbackTasks.map((t) => (
                      <li key={t.id}>
                        <button
                          type="button"
                          onClick={() => onTogglePlannerTask(t.id)}
                          className="w-full flex items-center gap-2.5 text-left py-1 rounded-lg hover:bg-[var(--tint)]/50 px-1.5 transition"
                        >
                          <span
                            className={`w-4.5 h-4.5 rounded-md border grid place-items-center shrink-0 ${
                              t.done
                                ? 'bg-[var(--blue)] border-[var(--blue)] text-[var(--accent-ink)]'
                                : 'border-[var(--line)]'
                            }`}
                          >
                            {t.done && <Check className="w-3 h-3" />}
                          </span>
                          <span className={`text-[13px] truncate ${t.done ? 'line-through text-[var(--sub)]' : 'font-medium'}`}>
                            {t.title}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[12.5px] text-[var(--sub)]">
                    No focus blocks or Top 3 tasks set for this day yet. Open the day planner to auto-fill a balanced schedule or start a Pomodoro session.
                  </p>
                )}
              </section>
            );
          })()}

          {/* Safety Check Reminder */}
          {profile.safety === 'unscreened' && (
            <div className="rounded-xl border border-[var(--line)] bg-[var(--tint)] px-4 py-3 text-[13px] text-[var(--sub)]">
              <strong className="text-[var(--ink)]">Before your first session:</strong>{' '}
              review the{' '}
              <button
                type="button"
                onClick={onEditProfile}
                className="text-[var(--blue)] font-semibold underline underline-offset-2"
              >
                safety question in Profile
              </button>
              . Start gently after time away.
            </div>
          )}

          {/* Routine Card */}
          <section
            id="routine"
            tabIndex={-1}
            className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] scroll-mt-20 outline-none"
          >
            {dayPlan.kind !== 'strength' ? (
              <div>
                <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                  Session notes
                </p>
                <h2 className="text-[22px] font-bold mt-1">
                  {dayPlan.kind === 'walk' ? 'Easy walking' : dayPlan.title}
                </h2>
                <p className="text-[14px] text-[var(--sub)] mt-2 leading-relaxed">
                  {dayPlan.kind === 'walk'
                    ? `Start with a few easy minutes on a familiar, level route, indoors or out. The ${dayPlan.walking}-minute target is optional. Shorter is fine; record what you actually do.`
                    : dayPlan.kind === 'hold'
                      ? 'If you have pain with activity, swelling, locking, instability or a restriction, ask a clinician what movement is suitable before starting. If you are unsure, skip training today.'
                      : 'Rest, take a normal gentle stroll only if comfortable, and keep time available for what matters today. You can adjust the rest day in Profile.'}
                </p>
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => jumpTo('checkin')}
                    className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[13px] font-semibold hover:bg-[var(--tint)] transition"
                  >
                    <Pencil className="w-4 h-4" />
                    Record the day
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
                  <div>
                    <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                      Training card · {totalSetsLogged} {totalSetsLogged === 1 ? 'set' : 'sets'} logged
                    </p>
                    <h2 className="text-[22px] font-bold mt-1">Today’s routine</h2>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenCustomExercise}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-[var(--line)] text-[12px] font-semibold hover:bg-[var(--tint)] transition whitespace-nowrap"
                  >
                    + Add exercise
                  </button>
                </div>
                <p className="text-[13.5px] text-[var(--sub)] mb-4">
                  Warm up with 3–5 easy minutes. Tap a set to enter the reps you actually did.
                </p>

                <ul className="divide-y divide-[var(--line)]">
                  {routineExercises.map((ex) => {
                    const values = log.sets[ex.key] || [];
                    const slots = Math.max(ex.sets, values.length);
                    const phaseMaxCap = Math.max(ex.sets, [1, 2, 2, 3][dayPlan.phaseIndex]);
                    return (
                      <li key={ex.key} className="flex items-center gap-3 py-3.5 min-w-0">
                        <ExerciseGlyph path={ex.glyphPath} />
                        <div className="flex-1 min-w-0">
                          <p className="text-[14.5px] font-semibold leading-snug truncate">{ex.name}</p>
                          <p className="text-[12.5px] text-[var(--sub)] mt-0.5 tabular-nums">
                            {ex.sets} {ex.sets === 1 ? 'set' : 'sets'} × {ex.range}
                            {ex.perSide ? ' each side' : ' reps'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap justify-end shrink-0">
                          {Array.from({ length: slots }, (_, i) => {
                            const rep = values[i] || 0;
                            return (
                              <button
                                key={i}
                                type="button"
                                onClick={() =>
                                  onOpenSetDialog(ex.key, i, ex.name, ex.range, ex.perSide, phaseMaxCap)
                                }
                                aria-label={`${ex.name}, set ${i + 1}${rep ? `, ${rep} repetitions` : ' not logged'}`}
                                className={`min-h-[40px] min-w-[44px] px-2.5 rounded-xl text-[12px] font-semibold tabular-nums border transition ${
                                  rep
                                    ? 'bg-[var(--pale)] border-[var(--blue)] text-[var(--blue)]'
                                    : 'bg-[var(--card)] border-[var(--line)] hover:bg-[var(--tint)]'
                                }`}
                              >
                                {rep ? `✓ ${rep}` : `S${i + 1}`}
                              </button>
                            );
                          })}
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-4">
                  <RestTimer compact />
                </div>

                <details className="mt-4 pt-3 border-t border-[var(--line)]">
                  <summary className="cursor-pointer text-[13px] font-semibold select-none">
                    Technique and progression notes
                  </summary>
                  <div className="mt-2.5 space-y-2 text-[13px] text-[var(--sub)]">
                    <p>
                      Move slowly without holding your breath. Use a set dialog to add an optional extra set when well recovered.
                    </p>
                    {routineExercises.map((ex) => (
                      <p key={ex.key}>
                        <strong className="text-[var(--ink)]">{ex.name}:</strong> {ex.tip}
                      </p>
                    ))}
                  </div>
                </details>
              </div>
            )}
          </section>

          {/* Daily Check-in Form */}
          <section
            id="checkin"
            tabIndex={-1}
            className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] scroll-mt-20 outline-none"
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                  Daily log · {log.status || 'Not marked'}
                </p>
                <h2 className="text-[22px] font-bold mt-1">Check-in</h2>
              </div>
            </div>

            <form onSubmit={handleSubmitCheckin} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                  <span>Session status</span>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as SessionStatus)}
                    className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal"
                  >
                    <option value="">Not marked</option>
                    <option value="Complete">Completed planned session</option>
                    <option value="Partial">Partial / lighter day</option>
                    <option value="Rest">Rest day</option>
                    <option value="Missed">Missed session</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                  <span>How you felt</span>
                  <select
                    value={energy}
                    onChange={(e) => setEnergy(e.target.value as EnergyLevel)}
                    className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal"
                  >
                    <option value="">Not recorded</option>
                    <option value="Low">Low energy</option>
                    <option value="Steady">Steady</option>
                    <option value="Fresh">Fresh</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                  <span>Strength minutes</span>
                  <input
                    type="number"
                    min={0}
                    max={600}
                    step={1}
                    placeholder="0"
                    value={mins}
                    onChange={(e) => setMins(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal tabular-nums"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                  <span>Walking minutes</span>
                  <input
                    type="number"
                    min={0}
                    max={600}
                    step={1}
                    placeholder="0"
                    value={walk}
                    onChange={(e) => setWalk(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal tabular-nums"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-[13px] font-semibold sm:col-span-2">
                  <span>Training note · optional</span>
                  <textarea
                    rows={2}
                    maxLength={1200}
                    placeholder="What felt easy? What would you adjust?"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-[14px] font-normal resize-y"
                  />
                </label>
              </div>

              <details className="pt-3 border-t border-[var(--line)]">
                <summary className="cursor-pointer text-[13px] font-semibold select-none">
                  Optional measurements
                </summary>
                <p className="text-[12.5px] text-[var(--sub)] mt-1.5">
                  No weight-loss target. Skip measurements if they are not useful.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-3">
                  <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                    <span>Weight (kg)</span>
                    <input
                      type="number"
                      min={25}
                      max={350}
                      step={0.1}
                      placeholder="Optional"
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                      className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                    <span>Waist (cm)</span>
                    <input
                      type="number"
                      min={35}
                      max={250}
                      step={0.1}
                      placeholder="Optional"
                      value={waist}
                      onChange={(e) => setWaist(e.target.value)}
                      className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal tabular-nums"
                    />
                  </label>
                </div>
              </details>

              <div className="pt-1">
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13.5px] font-semibold hover:bg-[var(--blue-hover)] transition"
                >
                  <Check className="w-4 h-4" />
                  Save check-in
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* Side Column */}
        <div className="grid gap-4 min-w-0">
          <CalendarCard
            profile={profile}
            picked={picked}
            monthKey={monthKey}
            onSelectDay={onSelectDay}
            onChangeMonth={onChangeMonth}
          />
          <TimelineCard
            profile={profile}
            dayPlan={dayPlan}
            log={log}
            onAdjustBreaks={onAdjustBreaks}
            onEditSchedule={onEditProfile}
          />
          <HabitsCard
            profile={profile}
            log={log}
            onToggleHabit={onToggleHabit}
            onEditHabits={onEditProfile}
          />
        </div>
      </div>
    </div>
  );
};
