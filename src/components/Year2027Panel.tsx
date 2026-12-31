import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Download,
  Plus,
  Trash2,
} from 'lucide-react';
import { generateId, pad2 } from '../lib/tempoLogic';
import type { TrainingProfile } from '../lib/tempoTypes';
import {
  build2027GoalsIcs,
  computeYearOverview,
  MONTHS_2027,
  PILLAR_META,
  QUARTER_THEMES,
} from '../lib/yearPlanner';
import type { DailyPlannerData, LifePillar, YearGoal } from '../lib/yearPlanner';
import { EmptyState } from './UiPrimitives';

interface Year2027PanelProps {
  profile: TrainingProfile;
  selectedDate: string;
  daysMap: Record<string, DailyPlannerData>;
  goals: YearGoal[];
  onPickDayForFocus: (dateKey: string) => void;
  onSaveGoal: (goal: YearGoal) => void;
  onDeleteGoal: (goalId: string) => void;
  onDownloadIcs: (content: string, filename: string) => void;
  onToast: (msg: string) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const Year2027Panel: React.FC<Year2027PanelProps> = ({
  profile,
  selectedDate,
  daysMap,
  goals,
  onPickDayForFocus,
  onSaveGoal,
  onDeleteGoal,
  onDownloadIcs,
  onToast,
}) => {
  const initialMonthIdx = selectedDate.startsWith('2027-')
    ? Math.max(0, Math.min(11, Number(selectedDate.slice(5, 7)) - 1))
    : 0;
  const [activeMonthIdx, setActiveMonthIdx] = useState(initialMonthIdx);
  const [quarterFilter, setQuarterFilter] = useState<'All' | 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'Year'>('All');

  // New goal form
  const [title, setTitle] = useState('');
  const [pillar, setPillar] = useState<LifePillar>('fitness');
  const [quarter, setQuarter] = useState<YearGoal['quarter']>('Q1');
  const [targetDate, setTargetDate] = useState('2027-03-31');
  const [note, setNote] = useState('');

  const overview = useMemo(
    () => computeYearOverview(daysMap, goals, profile.logs),
    [daysMap, goals, profile.logs]
  );

  const monthInfo = MONTHS_2027[activeMonthIdx];

  // Build calendar cells (Mon-start) for active 2027 month
  const calendarCells = useMemo(() => {
    const firstDay = new Date(2027, monthInfo.idx, 1, 12, 0, 0).getDay(); // 0=Sun..6=Sat
    const mondayOffset = (firstDay + 6) % 7;
    const cells: Array<{ dateKey: string | null; dayNum: number }> = [];
    for (let i = 0; i < mondayOffset; i++) cells.push({ dateKey: null, dayNum: 0 });
    for (let d = 1; d <= monthInfo.daysInMonth; d++) {
      const k = `2027-${pad2(monthInfo.idx + 1)}-${pad2(d)}`;
      cells.push({ dateKey: k, dayNum: d });
    }
    return cells;
  }, [monthInfo]);

  const monthCounts = useMemo(
    () =>
      MONTHS_2027.map((m) => {
        const prefix = `2027-${pad2(m.idx + 1)}-`;
        let planned = 0;
        let fitness = 0;
        for (const [k, d] of Object.entries(daysMap)) {
          if (k.startsWith(prefix) && (d.blocks.length > 0 || d.tasks.length > 0 || d.focusMinutes > 0)) {
            planned++;
          }
        }
        for (const [k, l] of Object.entries(profile.logs)) {
          if (k.startsWith(prefix) && (l.status || Number(l.mins) > 0 || Number(l.walk) > 0)) {
            fitness++;
          }
        }
        return { planned, fitness };
      }),
    [daysMap, profile.logs]
  );

  const filteredGoals = useMemo(
    () => (quarterFilter === 'All' ? goals : goals.filter((g) => g.quarter === quarterFilter)),
    [goals, quarterFilter]
  );

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    onSaveGoal({
      id: generateId('g'),
      title: clean.slice(0, 120),
      pillar,
      quarter,
      progress: 0,
      targetDate: targetDate || '2027-12-31',
      done: false,
      note: note.trim().slice(0, 300),
    });
    setTitle('');
    setNote('');
    onToast('2027 goal added');
  };

  const handleExportGoals = () => {
    if (goals.length === 0) {
      onToast('Add a 2027 goal first');
      return;
    }
    onDownloadIcs(build2027GoalsIcs(goals), 'tempo-2027-goals.ics');
    onToast('2027 goals downloaded (.ics)');
  };

  return (
    <div className="space-y-5 min-w-0">
      {/* 2027 Year Overview Strip */}
      <div className="min-w-0 grid grid-cols-2 sm:grid-cols-5 rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-[var(--shadow)] py-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--line)]">
        <div className="px-4 py-1 sm:py-0">
          <p className="font-mono-num text-[10px] font-semibold tracking-[0.05em] text-[var(--sub)]">
            Planned days
          </p>
          <p className="text-[24px] font-bold tabular-nums mt-0.5">
            {overview.plannedDays} <span className="text-[12px] font-normal text-[var(--sub)]">/ 365</span>
          </p>
        </div>
        <div className="px-4 py-1 sm:py-0">
          <p className="font-mono-num text-[10px] font-semibold tracking-[0.05em] text-[var(--sub)]">
            Focus hours
          </p>
          <p className="text-[24px] font-bold tabular-nums mt-0.5">
            {(overview.totalFocusMins / 60).toFixed(1)}
            <span className="text-[12px] font-normal text-[var(--sub)]"> h</span>
          </p>
        </div>
        <div className="px-4 py-1 sm:py-0">
          <p className="font-mono-num text-[10px] font-semibold tracking-[0.05em] text-[var(--sub)]">
            Tasks done
          </p>
          <p className="text-[24px] font-bold tabular-nums mt-0.5">{overview.completedTasks}</p>
        </div>
        <div className="px-4 py-1 sm:py-0">
          <p className="font-mono-num text-[10px] font-semibold tracking-[0.05em] text-[var(--sub)]">
            Fitness days
          </p>
          <p className="text-[24px] font-bold tabular-nums mt-0.5">{overview.fitnessActiveDays2027}</p>
        </div>
        <div className="px-4 py-1 sm:py-0 col-span-2 sm:col-span-1">
          <p className="font-mono-num text-[10px] font-semibold tracking-[0.05em] text-[var(--sub)]">
            Goals avg
          </p>
          <p className="text-[24px] font-bold tabular-nums mt-0.5">
            {overview.avgGoalProgress}%
            <span className="text-[12px] font-normal text-[var(--sub)]"> ({overview.goalsDone}/{overview.goalsCount})</span>
          </p>
        </div>
      </div>

      {/* 12-Month Interactive 2027 Calendar */}
      <section className="min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5 shadow-[var(--shadow)] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
              Whole-year planner · 365 days
            </p>
            <h2 className="text-[22px] font-bold mt-1">2027 calendar</h2>
            <p className="text-[13px] text-[var(--sub)] mt-0.5">
              Select any month, then tap any day to plan tasks, time blocks and focus sessions.
            </p>
          </div>
          <Calendar className="w-5 h-5 text-[var(--blue)] shrink-0 mt-1" />
        </div>

        {/* 12-month switcher */}
        <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-12 gap-1.5">
          {MONTHS_2027.map((m, idx) => {
            const active = idx === activeMonthIdx;
            const c = monthCounts[idx];
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => setActiveMonthIdx(idx)}
                className={`min-h-[48px] rounded-xl border px-2 py-1.5 text-center transition ${
                  active
                    ? 'bg-[var(--blue)] border-[var(--blue)] text-[var(--accent-ink)]'
                    : 'bg-[var(--tint)]/35 border-[var(--line)] hover:border-[var(--blue)]'
                }`}
              >
                <span className="block text-[12.5px] font-bold leading-tight">{m.short}</span>
                <span className={`block text-[10px] mt-0.5 tabular-nums ${active ? 'opacity-85' : 'text-[var(--sub)]'}`}>
                  {c.planned + c.fitness > 0 ? `${c.planned + c.fitness} logs` : m.quarter}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Month Grid */}
        <div className="rounded-xl border border-[var(--line)] bg-[var(--tint)]/25 p-3 sm:p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[17px] font-bold">
              {monthInfo.name} 2027
              <span className="ml-2 text-[12px] font-medium text-[var(--sub)]">{monthInfo.quarter}</span>
            </h3>
            <div className="flex items-center gap-3 text-[11px] text-[var(--sub)]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[var(--dot-schedule)]" /> Schedule
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[var(--dot-fitness)]" /> Fitness
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-1">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="text-center text-[10.5px] font-semibold text-[var(--sub)] py-1">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell, i) => {
              if (!cell.dateKey) return <div key={`empty-${i}`} className="h-[44px]" />;
              const k = cell.dateKey;
              const isSelected = k === selectedDate;
              const d = daysMap[k];
              const hasSchedule = Boolean(
                d && (d.blocks.length > 0 || d.tasks.length > 0 || d.focusMinutes > 0 || d.intention.trim())
              );
              const l = profile.logs[k];
              const hasFitness = Boolean(l && (l.status || Number(l.mins) > 0 || Number(l.walk) > 0));
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => onPickDayForFocus(k)}
                  aria-label={`Plan ${k}`}
                  className={`h-[44px] rounded-xl border flex flex-col items-center justify-center gap-1 transition ${
                    isSelected
                      ? 'bg-[var(--pale)] border-[var(--blue)] font-bold text-[var(--blue)]'
                      : 'bg-[var(--card)] border-[var(--line)] hover:border-[var(--blue)]'
                  }`}
                >
                  <span className="text-[12.5px] tabular-nums leading-none">{cell.dayNum}</span>
                  <span className="flex items-center gap-1 h-1.5">
                    {hasSchedule && <span className="w-1.5 h-1.5 rounded-full bg-[var(--dot-schedule)]" />}
                    {hasFitness && <span className="w-1.5 h-1.5 rounded-full bg-[var(--dot-fitness)]" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Quarterly Roadmap */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {QUARTER_THEMES.map((qt) => {
          const qGoals = goals.filter((g) => g.quarter === qt.q);
          const avg =
            qGoals.length > 0
              ? Math.round(qGoals.reduce((s, g) => s + g.progress, 0) / qGoals.length)
              : 0;
          const active = quarterFilter === qt.q;
          return (
            <button
              key={qt.q}
              type="button"
              onClick={() => setQuarterFilter(active ? 'All' : qt.q)}
              className={`text-left rounded-2xl border p-4 shadow-[var(--shadow)] transition ${
                active
                  ? 'bg-[var(--pale)] border-[var(--blue)]'
                  : 'bg-[var(--card)] border-[var(--line)] hover:border-[var(--blue)]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono-num font-semibold text-[var(--sub)]">
                <span>{qt.q} · {qt.months}</span>
                <span>{qGoals.length} {qGoals.length === 1 ? 'goal' : 'goals'}</span>
              </div>
              <h3 className="text-[16px] font-bold mt-1.5">{qt.title}</h3>
              <p className="text-[12.5px] text-[var(--sub)] mt-1 leading-relaxed">{qt.focus}</p>
              <div className="h-1.5 rounded-full bg-[var(--tint)] overflow-hidden mt-3">
                <div className="h-full bg-[var(--blue)] transition-all" style={{ width: `${avg}%` }} />
              </div>
            </button>
          );
        })}
      </section>

      {/* 2027 Annual Goals & Pillars */}
      <section className="min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5 shadow-[var(--shadow)] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
              Life pillars · {quarterFilter === 'All' ? 'All 2027' : quarterFilter}
            </p>
            <h2 className="text-[22px] font-bold mt-1">2027 annual goals</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(['All', 'Q1', 'Q2', 'Q3', 'Q4', 'Year'] as const).map((qf) => (
              <button
                key={qf}
                type="button"
                onClick={() => setQuarterFilter(qf)}
                className={`min-h-[34px] px-3 rounded-lg text-[12px] font-semibold border transition ${
                  quarterFilter === qf
                    ? 'bg-[var(--blue)] border-[var(--blue)] text-[var(--accent-ink)]'
                    : 'border-[var(--line)] bg-[var(--card)] hover:bg-[var(--tint)]'
                }`}
              >
                {qf}
              </button>
            ))}
            <button
              type="button"
              onClick={handleExportGoals}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg border border-[var(--line)] bg-[var(--card)] text-[12px] font-semibold hover:bg-[var(--tint)]"
            >
              <Download className="w-3.5 h-3.5" />
              .ics
            </button>
          </div>
        </div>

        {/* Goals List */}
        {filteredGoals.length === 0 ? (
          <EmptyState
            title={`No ${quarterFilter === 'All' ? '2027' : quarterFilter} goals yet`}
            description="Create a clear goal for fitness, work, learning, or personal life below, or switch back to all quarters."
            actionLabel={quarterFilter !== 'All' ? 'Show all quarters' : undefined}
            onAction={quarterFilter !== 'All' ? () => setQuarterFilter('All') : undefined}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredGoals.map((g) => {
              const pMeta = PILLAR_META[g.pillar];
              return (
                <div
                  key={g.id}
                  className="rounded-xl border border-[var(--line)] bg-[var(--tint)]/25 p-4 flex flex-col gap-3"
                >
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        onSaveGoal({
                          ...g,
                          done: !g.done,
                          progress: !g.done ? 100 : Math.min(90, g.progress),
                        })
                      }
                      aria-label={`Mark goal "${g.title}" ${g.done ? 'incomplete' : 'complete'}`}
                      className={`mt-0.5 w-6 h-6 rounded-lg border grid place-items-center shrink-0 transition ${
                        g.done
                          ? 'bg-[var(--blue)] border-[var(--blue)] text-[var(--accent-ink)]'
                          : 'border-[var(--line)] bg-[var(--card)] hover:border-[var(--blue)]'
                      }`}
                    >
                      {g.done && <Check className="w-3.5 h-3.5" />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className={`text-[14.5px] font-bold leading-snug ${g.done ? 'line-through text-[var(--sub)]' : ''}`}>
                        {g.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-[11.5px] text-[var(--sub)]">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: pMeta.color }} />
                          {pMeta.label}
                        </span>
                        <span>· {g.quarter}</span>
                        <span className="tabular-nums">· Due {g.targetDate}</span>
                      </div>
                      {g.note && (
                        <p className="text-[12px] text-[var(--sub)] mt-1 leading-relaxed">{g.note}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(g.id)}
                      aria-label={`Delete goal ${g.title}`}
                      className="w-8 h-8 rounded-lg grid place-items-center text-[var(--sub)] hover:bg-[var(--card)] hover:text-[var(--warn)] shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={g.progress}
                      aria-label={`Progress for ${g.title}`}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onSaveGoal({ ...g, progress: val, done: val >= 100 });
                      }}
                      className="flex-1 accent-[var(--blue)]"
                    />
                    <span className="font-mono-num text-[12px] font-bold tabular-nums w-10 text-right">
                      {g.progress}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Add Goal Form */}
        <form onSubmit={handleAddGoal} className="pt-4 border-t border-[var(--line)] grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="New 2027 goal (e.g. Run a 5K, read 12 books, save emergency fund)…"
            className="sm:col-span-5 min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[13.5px]"
          />
          <select
            aria-label="Goal life pillar"
            value={pillar}
            onChange={(e) => setPillar(e.target.value as LifePillar)}
            className="sm:col-span-3 min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-2.5 text-[13px]"
          >
            {(Object.keys(PILLAR_META) as LifePillar[]).map((k) => (
              <option key={k} value={k}>
                {PILLAR_META[k].label}
              </option>
            ))}
          </select>
          <select
            aria-label="Goal quarter"
            value={quarter}
            onChange={(e) => {
              const q = e.target.value as YearGoal['quarter'];
              setQuarter(q);
              const qEnd: Record<YearGoal['quarter'], string> = {
                Q1: '2027-03-31',
                Q2: '2027-06-30',
                Q3: '2027-09-30',
                Q4: '2027-12-31',
                Year: '2027-12-31',
              };
              setTargetDate(qEnd[q]);
            }}
            className="sm:col-span-2 min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-2.5 text-[13px]"
          >
            <option value="Q1">Q1</option>
            <option value="Q2">Q2</option>
            <option value="Q3">Q3</option>
            <option value="Q4">Q4</option>
            <option value="Year">Full Year</option>
          </select>
          <button
            type="submit"
            className="sm:col-span-2 inline-flex items-center justify-center gap-1 min-h-[42px] px-3 rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13px] font-semibold hover:opacity-95 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add goal
          </button>
          <input
            type="text"
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional milestone note or habit trigger…"
            className="sm:col-span-9 min-h-[38px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[12.5px]"
          />
          <input
            type="date"
            aria-label="Goal target date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className="sm:col-span-3 min-h-[38px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[12.5px] tabular-nums"
          />
        </form>
      </section>
    </div>
  );
};
