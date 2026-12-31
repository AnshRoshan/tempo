import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Plus,
  Trash2,
} from 'lucide-react';
import { generateId } from '../lib/tempoLogic';
import type { TrainingProfile } from '../lib/tempoTypes';
import {
  build2027GoalsIcs,
  buildYearPlanIcs,
  computeYearOverview,
  RESOLUTION_TEMPLATES,
  is2027Date,
  PILLAR_META,
  QUARTER_THEMES,
} from '../lib/yearPlanner';
import type { DailyPlannerData, LifePillar, YearGoal } from '../lib/yearPlanner';
import { EmptyState } from './UiPrimitives';
import { AnnualCalendar } from './AnnualCalendar';

interface Year2027PanelProps {
  profile: TrainingProfile;
  selectedDate: string;
  daysMap: Record<string, DailyPlannerData>;
  goals: YearGoal[];
  onPickDayForFocus: (dateKey: string) => void;
  onToggleHabit: (dateKey: string, habit: string, checked: boolean) => void;
  onEditHabits: () => void;
  onSaveGoal: (goal: YearGoal) => void;
  onDeleteGoal: (goalId: string) => void;
  onDownloadIcs: (content: string, filename: string) => void;
  onToast: (msg: string) => void;
}

export const Year2027Panel: React.FC<Year2027PanelProps> = ({
  profile,
  selectedDate,
  daysMap,
  goals,
  onPickDayForFocus,
  onToggleHabit,
  onEditHabits,
  onSaveGoal,
  onDeleteGoal,
  onDownloadIcs,
  onToast,
}) => {
  const [quarterFilter, setQuarterFilter] = useState<'All' | 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'Year'>('All');

  // New goal form
  const [editingGoal, setEditingGoal] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [pillar, setPillar] = useState<LifePillar>('fitness');
  const [quarter, setQuarter] = useState<YearGoal['quarter']>('Q1');
  const [targetDate, setTargetDate] = useState('2027-03-31');
  const [note, setNote] = useState('');

  const overview = useMemo(
    () => computeYearOverview(daysMap, goals, profile.logs),
    [daysMap, goals, profile.logs]
  );

  const filteredGoals = useMemo(
    () => (quarterFilter === 'All' ? goals : goals.filter((g) => g.quarter === quarterFilter)),
    [goals, quarterFilter]
  );

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean || !is2027Date(targetDate)) { onToast('Choose a goal name and a valid 2027 due date'); return; }
    onSaveGoal({
      id: editingGoal || generateId('g'),
      title: clean.slice(0, 120),
      pillar,
      quarter,
      progress: goals.find(g => g.id === editingGoal)?.progress ?? 0,
      targetDate: targetDate || '2027-12-31',
      done: goals.find(g => g.id === editingGoal)?.done ?? false,
      note: note.trim().slice(0, 300),
    });
    setEditingGoal(null);
    setQuarterFilter('All');
    setTitle('');
    setNote('');
    onToast('Resolution saved');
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
      <AnnualCalendar key={profile.id} profile={profile} selectedDate={selectedDate} daysMap={daysMap} onPickDayForFocus={onPickDayForFocus} onToggleHabit={onToggleHabit} onEditHabits={onEditHabits} />
      <div className="flex flex-wrap gap-2 justify-end">
        <button type="button" onClick={() => {
          if (!goals.length && !Object.values(daysMap).some(d=>is2027Date(d.dateKey)&&d.blocks.length)) {onToast('Add at least one planned block or resolution first');return;}
          onDownloadIcs(buildYearPlanIcs(daysMap,goals),'tempo-2027-plans.ics');
          onToast('Full-year schedule downloaded');
        }} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[var(--line)] px-3 text-xs font-semibold bg-[var(--card)] hover:bg-[var(--tint)]"><Download size={14}/> Export year schedule (.ics)</button>
      </div>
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
      <section id="resolutions" style={{ scrollMarginTop: 76 }} className="min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5 shadow-[var(--shadow)] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
              Life pillars · {quarterFilter === 'All' ? 'All 2027' : quarterFilter}
            </p>
            <h2 className="text-[22px] font-bold mt-1">2027 resolutions</h2>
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

        <div className="rounded-xl border border-[var(--line)] p-3 bg-[var(--tint)]/25">
          <p className="text-sm font-bold">Start with an idea, make it your own</p>
          <p className="text-xs text-[var(--sub)] mt-1">Choose a prompt to fill the editable form below. Nothing is added until you save it.</p>
          <div className="flex flex-wrap gap-2 mt-3">
            {RESOLUTION_TEMPLATES.map(t => <button key={t.title} type="button" onClick={() => {
              setEditingGoal(null); setTitle(t.title); setPillar(t.pillar); setQuarter('Year'); setTargetDate('2027-12-31'); setNote(t.note);
              document.getElementById('resolution-form')?.scrollIntoView({ block: 'nearest' });
            }} className="min-h-10 px-3 rounded-xl text-xs font-semibold border border-[var(--line)] bg-[var(--card)] hover:border-[var(--blue)]">{t.title}</button>)}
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
                    <button type="button" aria-label={`Edit goal ${g.title}`} onClick={() => {
                      setEditingGoal(g.id); setTitle(g.title); setPillar(g.pillar); setQuarter(g.quarter); setTargetDate(g.targetDate); setNote(g.note || '');
                      document.getElementById('resolution-form')?.scrollIntoView({ block: 'nearest' });
                    }} className="min-h-8 px-2 rounded-lg text-xs font-semibold border border-[var(--line)]">Edit</button>
                    <button
                      type="button"
                      onClick={() => { if (window.confirm('Remove this resolution?')) onDeleteGoal(g.id); }}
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
        <form id="resolution-form" onSubmit={handleAddGoal} className="pt-4 border-t border-[var(--line)] grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            aria-label="Resolution title"
            required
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
            {editingGoal ? 'Save edit' : 'Add goal'}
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
            min="2027-01-01" max="2027-12-31" required
            aria-label="Goal target date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className="sm:col-span-3 min-h-[38px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[12.5px] tabular-nums"
          />
          {editingGoal && <button type="button" onClick={() => {setEditingGoal(null);setTitle('');setNote('');}} className="sm:col-span-12 text-xs font-semibold underline text-[var(--sub)]">Cancel edit</button>}
        </form>
      </section>
    </div>
  );
};
