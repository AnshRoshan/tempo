import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Clock,
  Download,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Star,
  Target,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  formatDate,
  generateId,
  playChime,
  triggerHaptic,
} from '../lib/tempoLogic';
import type { TrainingProfile } from '../lib/tempoTypes';
import {
  BLOCK_CATEGORY_META,
  blockDurationMins,
  buildBalancedDayBlocks,
  buildDayIcs,
  computeDayScheduleStats,
  sortTimeBlocks,
} from '../lib/yearPlanner';
import type {
  BlockCategory,
  DailyPlannerData,
  PlannerTask,
  TaskPriority,
  TimeBlock,
} from '../lib/yearPlanner';
import { EmptyState } from './UiPrimitives';

interface DayFocusPanelProps {
  profile: TrainingProfile;
  dateKey: string;
  day: DailyPlannerData;
  onUpdateDay: (updater: (prev: DailyPlannerData) => DailyPlannerData, toastMsg?: string) => void;
  onDownloadIcs: (content: string, filename: string) => void;
  onToast: (msg: string) => void;
}

const FOCUS_PRESETS = [
  { id: '25', label: '25 / 5', focus: 25, brk: 5 },
  { id: '50', label: '50 / 10', focus: 50, brk: 10 },
  { id: '15', label: '15 / 3', focus: 15, brk: 3 },
  { id: '90', label: '90m Deep', focus: 90, brk: 15 },
];

const PRIORITY_RANK: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };
const PRIORITY_LABEL: Record<TaskPriority, string> = { high: 'High', medium: 'Normal', low: 'Low' };

const formatClock = (totalSec: number) => {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export const DayFocusPanel: React.FC<DayFocusPanelProps> = ({
  profile,
  dateKey,
  day,
  onUpdateDay,
  onDownloadIcs,
  onToast,
}) => {
  // Intention draft (save on submit/blur to avoid spamming cloud writes)
  const [intentionDraft, setIntentionDraft] = useState(day.intention);
  useEffect(() => {
    setIntentionDraft(day.intention);
  }, [dateKey, day.intention]);

  // Focus Timer state
  const [focusMins, setFocusMins] = useState(25);
  const [breakMins, setBreakMins] = useState(5);
  const [customMins, setCustomMins] = useState('45');
  const [phase, setPhase] = useState<'focus' | 'break'>('focus');
  const [remainingSec, setRemainingSec] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [activeTaskId, setActiveTaskId] = useState('');

  // Task form state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');
  const [taskCategory, setTaskCategory] = useState<BlockCategory>('work');
  const [taskEstMins, setTaskEstMins] = useState('25');
  const [taskTop3, setTaskTop3] = useState(false);

  // Time block form state
  const [blockStart, setBlockStart] = useState('09:00');
  const [blockEnd, setBlockEnd] = useState('10:00');
  const [blockTitle, setBlockTitle] = useState('');
  const [blockCategory, setBlockCategory] = useState<BlockCategory>('focus');

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setRunning(false);
          triggerHaptic(140);
          if (soundOn) playChime();
          if (phase === 'focus') {
            onUpdateDay(
              (p) => ({
                ...p,
                focusMinutes: p.focusMinutes + focusMins,
                pomodorosDone: p.pomodorosDone + 1,
              }),
              `Focus complete · +${focusMins} min logged`
            );
            setPhase('break');
            return breakMins * 60;
          }
          onToast('Break complete — ready for your next focus block');
          setPhase('focus');
          return focusMins * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, soundOn, phase, focusMins, breakMins, onUpdateDay, onToast]);

  const applyPreset = (f: number, b: number) => {
    setRunning(false);
    setFocusMins(f);
    setBreakMins(b);
    setPhase('focus');
    setRemainingSec(f * 60);
  };

  const applyCustomFocus = () => {
    const val = Math.min(180, Math.max(5, Math.round(Number(customMins) || 25)));
    setCustomMins(String(val));
    applyPreset(val, Math.max(3, Math.round(val / 5)));
  };

  const handleSaveIntention = () => {
    const clean = intentionDraft.trim();
    if (clean === day.intention) return;
    onUpdateDay((p) => ({ ...p, intention: clean }), clean ? 'Daily intention saved' : 'Intention cleared');
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const title = taskTitle.trim();
    if (!title) return;
    const top3Count = day.tasks.filter((t) => t.isTop3).length;
    const wantTop3 = taskTop3 && top3Count < 3;
    const nextTask: PlannerTask = {
      id: generateId('tk'),
      title: title.slice(0, 120),
      priority: taskPriority,
      category: taskCategory,
      done: false,
      isTop3: wantTop3,
      estMins: Math.min(480, Math.max(5, Math.round(Number(taskEstMins) || 25))),
    };
    onUpdateDay((p) => ({ ...p, tasks: [nextTask, ...p.tasks].slice(0, 60) }), 'Task added');
    setTaskTitle('');
    setTaskTop3(false);
    if (taskTop3 && top3Count >= 3) {
      onToast('Top 3 is already full — task added to your list');
    }
  };

  const handleToggleTaskDone = (id: string) => {
    triggerHaptic(10);
    onUpdateDay((p) => ({
      ...p,
      tasks: p.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    }));
  };

  const handleToggleTop3 = (id: string) => {
    const target = day.tasks.find((t) => t.id === id);
    if (!target) return;
    if (!target.isTop3 && day.tasks.filter((t) => t.isTop3).length >= 3) {
      onToast('Keep Top 3 focused — unstar one first');
      return;
    }
    onUpdateDay((p) => ({
      ...p,
      tasks: p.tasks.map((t) => (t.id === id ? { ...t, isTop3: !t.isTop3 } : t)),
    }));
  };

  const handleDeleteTask = (id: string) => {
    if (activeTaskId === id) setActiveTaskId('');
    onUpdateDay((p) => ({ ...p, tasks: p.tasks.filter((t) => t.id !== id) }), 'Task removed');
  };

  const handleAddBlock = (e: React.FormEvent) => {
    e.preventDefault();
    const title = blockTitle.trim();
    if (!title) return;
    if (blockEnd <= blockStart) {
      onToast('End time must be after start time');
      return;
    }
    const next: TimeBlock = {
      id: generateId('tb'),
      start: blockStart,
      end: blockEnd,
      title: title.slice(0, 100),
      category: blockCategory,
      done: false,
    };
    onUpdateDay(
      (p) => ({ ...p, blocks: sortTimeBlocks([...p.blocks, next]).slice(0, 40) }),
      'Time block added'
    );
    setBlockTitle('');
    setBlockStart(blockEnd);
    const [h, m] = blockEnd.split(':').map(Number);
    const nextEndTotal = Math.min(23 * 60 + 55, (h || 9) * 60 + (m || 0) + 60);
    setBlockEnd(
      `${String(Math.floor(nextEndTotal / 60)).padStart(2, '0')}:${String(nextEndTotal % 60).padStart(2, '0')}`
    );
  };

  const handleAutoFillDay = () => {
    if (day.blocks.length && !window.confirm('Replace existing time blocks (including completed blocks) with a new suggested schedule?')) return;
    const generated = buildBalancedDayBlocks(profile);
    onUpdateDay((p) => ({ ...p, blocks: generated }), 'Balanced 2027 day scheduled');
  };

  const handleExportDayIcs = () => {
    if (day.blocks.length === 0) {
      onToast('Add or auto-fill schedule blocks first');
      return;
    }
    onDownloadIcs(buildDayIcs(dateKey, day.blocks), `tempo-day-${dateKey}.ics`);
    onToast('Day schedule downloaded (.ics)');
  };

  const stats = useMemo(() => computeDayScheduleStats(day), [day]);
  const sortedBlocks = useMemo(() => sortTimeBlocks(day.blocks), [day.blocks]);
  const sortedTasks = useMemo(
    () =>
      [...day.tasks].sort(
        (a, b) =>
          Number(a.done) - Number(b.done) ||
          Number(b.isTop3) - Number(a.isTop3) ||
          PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
      ),
    [day.tasks]
  );

  const openTasks = day.tasks.filter((t) => !t.done);
  const totalPhaseSec = (phase === 'focus' ? focusMins : breakMins) * 60;
  const pctElapsed = totalPhaseSec > 0 ? Math.min(100, ((totalPhaseSec - remainingSec) / totalPhaseSec) * 100) : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.55fr)_minmax(290px,1fr)] gap-5 items-start min-w-0">
      {/* Main Column: Intention + Hour-by-hour Time-Blocker */}
      <div className="grid grid-cols-1 gap-4 min-w-0">
        {/* Daily Intention */}
        <section className="min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5 shadow-[var(--shadow)]">
          <div className="flex items-start justify-between gap-3 mb-2.5">
            <div>
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                Daily anchor · {formatDate(dateKey, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}
              </p>
              <h2 className="text-[20px] font-bold mt-1">What makes today a win?</h2>
            </div>
            <Target className="w-5 h-5 text-[var(--blue)] shrink-0 mt-1" />
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              maxLength={200}
              value={intentionDraft}
              onChange={(e) => setIntentionDraft(e.target.value)}
              onBlur={handleSaveIntention}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSaveIntention();
                }
              }}
              placeholder="e.g. Ship project draft, protect 2h focus, take a 30-min walk"
              className="flex-1 min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--tint)]/40 px-3.5 text-[14px] outline-none focus:border-[var(--blue)]"
            />
            <button
              type="button"
              onClick={handleSaveIntention}
              className="min-h-[42px] px-4 rounded-xl border border-[var(--line)] bg-[var(--tint)] text-[var(--ink)] text-[13px] font-semibold hover:bg-[var(--pale)] hover:text-[var(--blue)] transition whitespace-nowrap"
            >
              Save
            </button>
          </div>
        </section>

        {/* Hour-by-Hour Day Time-Blocker */}
        <section className="min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5 shadow-[var(--shadow)] space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                Day schedule · {stats.doneBlocks}/{stats.blockCount} done · {(stats.totalScheduledMins / 60).toFixed(1)}h planned
              </p>
              <h2 className="text-[22px] font-bold mt-1">Time-blocked agenda</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {sortedBlocks.length > 0 && (
                <button
                  type="button"
                  onClick={handleAutoFillDay}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-[var(--line)] bg-[var(--tint)] text-[var(--ink)] text-[12.5px] font-semibold hover:bg-[var(--pale)] hover:text-[var(--blue)] transition whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Auto-fill balanced day
                </button>
              )}
              <button
                type="button"
                onClick={handleExportDayIcs}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[12.5px] font-semibold hover:bg-[var(--tint)] transition whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                .ics
              </button>
            </div>
          </div>

          {sortedBlocks.length === 0 ? (
            <EmptyState
              icon={<CalendarPlus className="w-6 h-6" />}
              title="No blocks planned yet"
              description="Build a calm work, deep-focus, meals, fitness and sleep schedule around your Profile hours in one tap."
              actionLabel="Auto-fill balanced day"
              onAction={handleAutoFillDay}
            />
          ) : (
            <ul className="space-y-2">
              {sortedBlocks.map((b) => {
                const meta = BLOCK_CATEGORY_META[b.category];
                const dur = blockDurationMins(b);
                return (
                  <li
                    key={b.id}
                    className={`flex items-center gap-2.5 sm:gap-3 rounded-xl border px-2.5 sm:px-3.5 py-2.5 min-w-0 transition ${
                      b.done
                        ? 'border-[var(--line)] bg-[var(--tint)]/45 opacity-65'
                        : 'border-[var(--line)] bg-[var(--card)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(8);
                        onUpdateDay((p) => ({
                          ...p,
                          blocks: p.blocks.map((item) =>
                            item.id === b.id ? { ...item, done: !item.done } : item
                          ),
                        }));
                      }}
                      aria-label={`Mark "${b.title}" ${b.done ? 'incomplete' : 'done'}`}
                      className={`w-6 h-6 rounded-lg border grid place-items-center shrink-0 transition ${
                        b.done
                          ? 'bg-[var(--blue)] border-[var(--blue)] text-[var(--accent-ink)]'
                          : 'border-[var(--line)] hover:border-[var(--blue)]'
                      }`}
                    >
                      {b.done && <Check className="w-3.5 h-3.5" />}
                    </button>

                    <div className="w-[74px] sm:w-[92px] shrink-0">
                      <p className="font-mono-num text-[11px] sm:text-[12px] font-semibold tabular-nums leading-tight">
                        {b.start}–{b.end}
                      </p>
                      <p className="text-[10.5px] sm:text-[11px] text-[var(--sub)] tabular-nums">{dur} min</p>
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className={`text-[13px] sm:text-[14px] font-semibold leading-snug line-clamp-2 sm:truncate ${b.done ? 'line-through' : ''}`}>
                        {b.title}
                      </p>
                      <p className="text-[11.5px] text-[var(--sub)] mt-0.5 tabular-nums flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: meta.dotColor }}
                        />
                        <span className="truncate">{meta.label}</span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDay(
                          (p) => ({ ...p, blocks: p.blocks.filter((item) => item.id !== b.id) }),
                          'Block removed'
                        )
                      }
                      aria-label={`Delete block ${b.title}`}
                      className="w-8 h-8 rounded-lg grid place-items-center text-[var(--sub)] hover:bg-[var(--tint)] hover:text-[var(--warn)] shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Add Time Block Form (2-row layout prevents time & category truncation) */}
          <form onSubmit={handleAddBlock} className="pt-3 border-t border-[var(--line)] space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                maxLength={100}
                placeholder="Add schedule block…"
                value={blockTitle}
                onChange={(e) => setBlockTitle(e.target.value)}
                className="sm:col-span-8 min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[13.5px]"
              />
              <select
                aria-label="Block category"
                value={blockCategory}
                onChange={(e) => setBlockCategory(e.target.value as BlockCategory)}
                className="sm:col-span-4 min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[13px]"
              >
                {(Object.keys(BLOCK_CATEGORY_META) as BlockCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {BLOCK_CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="time"
                aria-label="Block start time"
                value={blockStart}
                onChange={(e) => setBlockStart(e.target.value)}
                className="flex-1 min-w-[132px] min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[13px] tabular-nums"
              />
              <span className="text-[12px] text-[var(--sub)]" aria-hidden="true">to</span>
              <input
                type="time"
                aria-label="Block end time"
                value={blockEnd}
                onChange={(e) => setBlockEnd(e.target.value)}
                className="flex-1 min-w-[132px] min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[13px] tabular-nums"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 min-h-[40px] px-4 rounded-xl border border-[var(--line)] bg-[var(--tint)] text-[var(--ink)] text-[13px] font-semibold hover:bg-[var(--pale)] hover:text-[var(--blue)] transition whitespace-nowrap ml-auto"
              >
                <Plus className="w-4 h-4" />
                Add block
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Side Column: Deep Focus / Pomodoro Timer + Top 3 Tasks */}
      <div className="grid grid-cols-1 gap-4 min-w-0">
        {/* Focus / Pomodoro Timer — harmonized with active theme */}
        <section
          className="min-w-0 rounded-2xl border border-[var(--hero-line)] text-[var(--hero-ink)] p-4 sm:p-5 shadow-[var(--shadow)] space-y-4"
          style={{ background: 'linear-gradient(160deg, var(--hero-bg) 0%, var(--hero-bg-end) 100%)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.04em] text-[var(--blue)]">
                {phase === 'focus' ? 'Deep focus timer' : 'Recharge break'}
              </p>
              <p className="text-[12px] text-[var(--hero-sub)] mt-0.5 tabular-nums">
                Today: {day.focusMinutes} min · {day.pomodorosDone} {day.pomodorosDone === 1 ? 'session' : 'sessions'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSoundOn((s) => !s)}
              aria-label={soundOn ? 'Mute focus chime' : 'Enable focus chime'}
              className="w-9 h-9 rounded-xl bg-[var(--hero-control)] border border-[var(--hero-line)] text-[var(--hero-ink)] grid place-items-center hover:bg-[var(--tint)] transition"
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-[var(--hero-sub)]" />}
            </button>
          </div>

          <div className="text-center py-2">
            <div className="font-mono-num text-[52px] font-extrabold leading-none tracking-[-0.04em] tabular-nums text-[var(--hero-ink)]">
              {formatClock(remainingSec)}
            </div>
            <div className="h-1.5 rounded-full bg-[var(--hero-line)]/70 overflow-hidden mt-3">
              <div
                className="h-full bg-[var(--hero-cta)] transition-all duration-500"
                style={{ width: `${pctElapsed}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {FOCUS_PRESETS.map((p) => {
              const selected = focusMins === p.focus && phase === 'focus';
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.focus, p.brk)}
                  className={`min-h-[36px] rounded-lg text-[11.5px] font-semibold transition border ${
                    selected
                      ? 'bg-[var(--hero-cta)] border-[var(--hero-cta)] text-[var(--hero-cta-ink)]'
                      : 'bg-[var(--hero-control)] border-[var(--hero-line)] text-[var(--hero-sub)] hover:text-[var(--hero-ink)]'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {openTasks.length > 0 && (
            <label className="block">
              <span className="sr-only">Task to focus on</span>
              <select
                value={activeTaskId}
                onChange={(e) => setActiveTaskId(e.target.value)}
                className="w-full min-h-[38px] rounded-xl bg-[var(--hero-control)] border border-[var(--hero-line)] px-3 text-[12.5px] text-[var(--hero-ink)] outline-none"
              >
                <option value="">Link a task (optional)</option>
                {openTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (remainingSec === 0) setRemainingSec((phase === 'focus' ? focusMins : breakMins) * 60);
                setRunning((r) => !r);
              }}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-[var(--hero-cta)] text-[var(--hero-cta-ink)] text-[13.5px] font-semibold hover:bg-[var(--blue-hover)] transition"
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {running ? 'Pause' : phase === 'focus' ? 'Start focus' : 'Start break'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setRemainingSec((phase === 'focus' ? focusMins : breakMins) * 60);
              }}
              aria-label="Reset focus timer"
              className="w-11 h-11 rounded-xl bg-[var(--hero-control)] border border-[var(--hero-line)] text-[var(--hero-ink)] grid place-items-center hover:bg-[var(--tint)] transition"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--hero-line)] text-[12px]">
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={5}
                max={180}
                value={customMins}
                onChange={(e) => setCustomMins(e.target.value)}
                aria-label="Custom focus minutes"
                className="w-14 min-h-[32px] rounded-lg bg-[var(--hero-control)] border border-[var(--hero-line)] px-2 text-center tabular-nums text-[var(--hero-ink)]"
              />
              <button
                type="button"
                onClick={applyCustomFocus}
                className="min-h-[32px] px-2.5 rounded-lg bg-[var(--hero-control)] border border-[var(--hero-line)] text-[var(--hero-ink)] hover:bg-[var(--tint)] font-semibold"
              >
                Set min
              </button>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateDay(
                  (p) => ({
                    ...p,
                    focusMinutes: p.focusMinutes + focusMins,
                    pomodorosDone: p.pomodorosDone + 1,
                  }),
                  `Logged +${focusMins} focus min`
                )
              }
              className="text-[var(--blue)] font-semibold hover:underline"
            >
              + Log {focusMins}m
            </button>
          </div>
        </section>

        {/* Top 3 Priorities & Tasks */}
        <section className="min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5 shadow-[var(--shadow)] space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                Daily tasks · {stats.doneTasks}/{stats.taskCount} done
              </p>
              <h2 className="text-[20px] font-bold mt-1">Top 3 & to-dos</h2>
            </div>
            <Clock className="w-4 h-4 text-[var(--sub)] mt-1.5" />
          </div>

          <form onSubmit={handleAddTask} className="space-y-2">
            <input
              type="text"
              maxLength={120}
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Add a priority or task…"
              className="w-full min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[13.5px]"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                aria-label="Task priority"
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                className="min-h-[36px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 text-[12px]"
              >
                <option value="high">High</option>
                <option value="medium">Normal</option>
                <option value="low">Low</option>
              </select>
              <select
                aria-label="Task category"
                value={taskCategory}
                onChange={(e) => setTaskCategory(e.target.value as BlockCategory)}
                className="min-h-[36px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 text-[12px]"
              >
                {(Object.keys(BLOCK_CATEGORY_META) as BlockCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {BLOCK_CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={5}
                max={480}
                value={taskEstMins}
                onChange={(e) => setTaskEstMins(e.target.value)}
                aria-label="Estimated minutes"
                title="Estimated minutes"
                className="min-h-[36px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 text-[12px] tabular-nums"
              />
            </div>
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <label className="inline-flex items-center gap-1.5 text-[12px] font-medium cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={taskTop3}
                  onChange={(e) => setTaskTop3(e.target.checked)}
                  className="accent-[var(--blue)] w-4 h-4"
                />
                Pin to Top 3
              </label>
              <button
                type="submit"
                className="inline-flex items-center gap-1 min-h-[36px] px-3.5 rounded-lg border border-[var(--line)] bg-[var(--tint)] text-[var(--ink)] text-[12.5px] font-semibold hover:bg-[var(--pale)] hover:text-[var(--blue)] transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Add task
              </button>
            </div>
          </form>

          {sortedTasks.length === 0 ? (
            <p className="text-[13px] text-[var(--sub)] text-center py-3">
              Add up to 3 must-win tasks for today.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--line)]">
              {sortedTasks.map((t) => {
                const meta = BLOCK_CATEGORY_META[t.category];
                return (
                  <li key={t.id} className="flex items-start gap-2.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => handleToggleTaskDone(t.id)}
                      aria-label={`Mark "${t.title}" ${t.done ? 'incomplete' : 'done'}`}
                      className={`mt-0.5 w-5 h-5 rounded-md border grid place-items-center shrink-0 transition ${
                        t.done
                          ? 'bg-[var(--blue)] border-[var(--blue)] text-[var(--accent-ink)]'
                          : 'border-[var(--line)] hover:border-[var(--blue)]'
                      }`}
                    >
                      {t.done && <Check className="w-3 h-3" />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className={`text-[13.5px] font-semibold leading-snug ${t.done ? 'line-through text-[var(--sub)]' : ''}`}>
                        {t.title}
                      </p>
                      <p className="text-[11px] text-[var(--sub)] mt-0.5">
                        {PRIORITY_LABEL[t.priority]} · {meta.label} · {t.estMins}m
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleTop3(t.id)}
                      aria-label={t.isTop3 ? 'Remove from Top 3' : 'Pin to Top 3'}
                      className={`w-7 h-7 rounded-lg grid place-items-center shrink-0 ${
                        t.isTop3 ? 'text-[var(--blue)]' : 'text-[var(--sub)] hover:bg-[var(--tint)]'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${t.isTop3 ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTask(t.id)}
                      aria-label={`Delete task ${t.title}`}
                      className="w-7 h-7 rounded-lg grid place-items-center text-[var(--sub)] hover:bg-[var(--tint)] hover:text-[var(--warn)] shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
