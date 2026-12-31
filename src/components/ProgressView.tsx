import React, { useState } from 'react';
import { Award, Calculator, ChevronRight, Download, FileSpreadsheet, Flame, Trophy } from 'lucide-react';
import {
  calculateBmrTdee,
  calculateHrZones,
  computeMilestones,
  computeStreaks,
  estimateOneRepMax,
  formatDistance,
} from '../lib/fitnessTools';
import type { ActivityRecord, DailyWellness } from '../lib/fitnessTools';
import {
  addDays,
  blankDayLog,
  computeProgressStats,
  CORE_EXERCISES,
  formatDate,
  isMeaningfulLog,
  lastSevenDaysSeries,
} from '../lib/tempoLogic';
import type { TrainingProfile, UnitSystem } from '../lib/tempoTypes';

interface ProgressViewProps {
  profile: TrainingProfile;
  picked: string;
  units: UnitSystem;
  activities: ActivityRecord[];
  wellnessMap: Record<string, DailyWellness>;
  onOpenDay: (dayKey: string) => void;
  onExportJson: () => void;
  onExportCsv: () => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  profile,
  picked,
  units,
  activities,
  wellnessMap,
  onOpenDay,
  onExportJson,
  onExportCsv,
}) => {
  const stats = computeProgressStats(profile);
  const streaks = computeStreaks(profile, picked);
  const milestones = computeMilestones(profile, activities, wellnessMap);
  const unlockedCount = milestones.filter((m) => m.unlocked).length;
  const totalDistanceKm = activities.reduce((s, a) => s + (a.distanceKm || 0), 0);
  const totalSteps = Object.values(wellnessMap).reduce((s, w) => s + (w.steps || 0), 0);

  const sevenDays = lastSevenDaysSeries(profile, picked);
  const peak = Math.max(1, ...sevenDays.map((d) => d.minutes));
  const recentMeasurements = [...stats.entries]
    .reverse()
    .filter(([, l]) => l.weight || l.waist);

  const weightPoints = [...stats.entries]
    .filter(([, l]) => Number(l.weight) > 0)
    .slice(-14)
    .map(([k, l]) => ({ key: k, value: Number(l.weight) }));

  // Compute Personal Records (best reps in a single set per exercise)
  const prs: Array<{ name: string; bestReps: number; totalReps: number }> = [];
  const allExDefs = [
    ...CORE_EXERCISES.map((e) => ({ key: e.key, name: e.name })),
    ...profile.customExercises.map((e) => ({ key: e.id, name: e.name })),
  ];
  for (const ex of allExDefs) {
    let best = 0;
    let total = 0;
    for (const [, l] of stats.entries) {
      for (const r of l.sets[ex.key] || []) {
        if (r > best) best = r;
        total += r;
      }
    }
    if (best > 0) prs.push({ name: ex.name, bestReps: best, totalReps: total });
  }

  // Interactive Calculators
  const [calcAge, setCalcAge] = useState(profile.age || '30');
  const [calcWeight, setCalcWeight] = useState(profile.weight || '70');
  const [calcHeight, setCalcHeight] = useState(profile.height || '172');
  const [calcSex, setCalcSex] = useState<'male' | 'female' | 'neutral'>('neutral');
  const [calcFactor, setCalcFactor] = useState('1.375');
  const [ormWeight, setOrmWeight] = useState('40');
  const [ormReps, setOrmReps] = useState('8');

  const bmr = calculateBmrTdee({
    weightKg: Number(calcWeight),
    heightCm: Number(calcHeight),
    age: Number(calcAge),
    sex: calcSex,
    activityFactor: Number(calcFactor),
  });
  const hrZones = calculateHrZones(Number(calcAge));
  const orm = estimateOneRepMax(Number(ormWeight), Number(ormReps));

  return (
    <div className="space-y-5">
      <div className="tempo-view-intro flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
            Journal · Insights · 2027 goals
          </p>
          <h1 className="text-[30px] sm:text-[38px] font-extrabold leading-[1.08] mt-1.5">
            Progress & calculators
          </h1>
          <p className="text-[14px] text-[var(--sub)] mt-1">
            Real streaks, milestones, personal records, GPS totals and body-energy calculators.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[13px] font-semibold hover:bg-[var(--tint)] transition whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[13px] font-semibold hover:bg-[var(--tint)] transition whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            JSON backup
          </button>
        </div>
      </div>

      {/* Summary metrics */}
      <div className="tempo-metric-strip grid grid-cols-2 lg:grid-cols-4">
        <div className="px-4 sm:px-5">
          <p className="font-mono-num text-[10px] font-semibold tracking-[0.05em] text-[var(--sub)]">
            Days logged
          </p>
          <p className="text-[24px] sm:text-[28px] font-bold tabular-nums mt-0.5">
            {stats.daysLogged} <span className="text-[12px] font-medium text-[var(--sub)]">/ 90</span>
          </p>
        </div>
        <div className="px-4 sm:px-5">
          <p className="font-mono-num text-[10px] font-semibold tracking-[0.05em] text-[var(--sub)] flex items-center gap-1">
            <Flame className="w-3 h-3 text-[var(--blue)]" /> Streak
          </p>
          <p className="text-[24px] sm:text-[28px] font-bold tabular-nums mt-0.5">
            {streaks.current} <span className="text-[12px] font-medium text-[var(--sub)]">best {streaks.best}</span>
          </p>
        </div>
        <div className="px-4 sm:px-5 border-t md:border-t-0 border-[var(--line)] pt-3 md:pt-0 mt-3 md:mt-0">
          <p className="font-mono-num text-[10px] font-semibold tracking-[0.05em] text-[var(--sub)]">
            GPS distance
          </p>
          <p className="text-[22px] sm:text-[26px] font-bold tabular-nums mt-0.5">
            {formatDistance(totalDistanceKm, units)}
          </p>
        </div>
        <div className="px-4 sm:px-5 border-t md:border-t-0 border-[var(--line)] pt-3 md:pt-0 mt-3 md:mt-0">
          <p className="font-mono-num text-[10px] font-semibold tracking-[0.05em] text-[var(--sub)]">
            Steps tracked
          </p>
          <p className="text-[22px] sm:text-[26px] font-bold tabular-nums mt-0.5">
            {totalSteps.toLocaleString()}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 7-day bar chart */}
        <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)]">
          <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
            Last 7 days
          </p>
          <h2 className="text-[22px] font-bold mt-1">Activity minutes</h2>
          <p className="text-[13px] text-[var(--sub)] mt-1">
            Strength + walking minutes through {formatDate(picked)}. ({stats.totalMinutes} total · avg {stats.avgMinutes} min/day)
          </p>

          {sevenDays.every(d=>d.minutes===0) ? <div className="tempo-chart-empty"><div><p className="font-bold text-[var(--ink)]">Your first check-in starts this chart.</p><p className="text-[13px] text-[var(--sub)] mt-1">Record a walk or workout to see your activity here.</p><button type="button" className="mt-3 px-3 min-h-10 rounded-lg border border-[var(--line)] bg-[var(--card)] text-sm font-semibold text-[var(--blue)]" onClick={()=>onOpenDay(picked)}>Open journal</button></div></div> : <div className="h-[140px] flex items-end gap-2 sm:gap-3 mt-5 pt-2">
            {sevenDays.map((d) => {
              const barPct = Math.max(4, Math.round((d.minutes / peak) * 100));
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => onOpenDay(d.key)}
                  aria-label={`${formatDate(d.key)}: ${d.minutes} minutes`}
                  className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group"
                >
                  <span className="text-[11px] font-semibold tabular-nums text-[var(--sub)] group-hover:text-[var(--blue)]">
                    {d.minutes}
                  </span>
                  <span className="w-full max-w-[38px] flex-1 flex items-end">
                    <span
                      className={`w-full rounded-t-md transition-colors ${
                        d.minutes > 0 ? 'bg-[var(--blue)] group-hover:opacity-85' : 'bg-[var(--line)]'
                      }`}
                      style={{ height: `${barPct}%` }}
                    />
                  </span>
                  <span className="text-[11px] text-[var(--sub)] font-medium">{d.label}</span>
                </button>
              );
            })}
          </div>}
        </section>

        {/* 90-day overview grid */}
        <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)]">
          <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
            90-day overview
          </p>
          <h2 className="text-[22px] font-bold mt-1">Your training footprint</h2>
          <p className="text-[13px] text-[var(--sub)] mt-1 mb-4">
            Tap any square to open that day in your journal.
          </p>

          <div
            className="grid grid-cols-[repeat(15,minmax(0,1fr))] gap-1.5"
            role="group"
            aria-label={`${stats.daysLogged} of 90 days have an entry`}
          >
            {Array.from({ length: 90 }, (_, i) => {
              const k = addDays(profile.start, i);
              const done = isMeaningfulLog(profile.logs[k] || blankDayLog());
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => onOpenDay(k)}
                  title={`${formatDate(k)}${done ? ' · Logged' : ''}`}
                  aria-label={`${formatDate(k)}${done ? ', entry recorded' : ', no entry'}`}
                  className={`aspect-square rounded-[4px] border transition ${
                    done
                      ? 'bg-[var(--blue)] border-[var(--blue)]'
                      : 'bg-[var(--chip)] border-[var(--line)] hover:border-[var(--blue)]'
                  }`}
                />
              );
            })}
          </div>
          <p className="text-[12px] text-[var(--sub)] mt-3">
            Filled square: has a journal entry · Empty square: no entry yet.
          </p>
        </section>

        {/* Milestone Badges */}
        <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] md:col-span-2">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                New Year milestones · {unlockedCount} / {milestones.length} unlocked
              </p>
              <h2 className="text-[22px] font-bold mt-1">Achievements</h2>
            </div>
            <Award className="w-5 h-5 text-[var(--blue)]" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {milestones.map((m) => (
              <div
                key={m.id}
                className={`rounded-xl border p-3.5 transition ${
                  m.unlocked
                    ? 'border-[var(--blue)] bg-[var(--pale)]'
                    : 'border-[var(--line)] bg-[var(--tint)]/45 opacity-80'
                }`}
              >
                <p className="text-[13px] font-bold leading-snug">{m.title}</p>
                <p className="text-[11.5px] text-[var(--sub)] mt-1 leading-snug">{m.detail}</p>
                <p className="font-mono-num text-[10.5px] font-semibold text-[var(--blue)] mt-2 tabular-nums">
                  {m.unlocked ? 'Unlocked' : m.progressText}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Personal Records */}
        <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)]">
          <div className="flex items-start justify-between mb-3">
            <div>
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                Best recorded sets · {stats.totalSets} sets total
              </p>
              <h2 className="text-[22px] font-bold mt-1">Personal records</h2>
            </div>
            <Trophy className="w-5 h-5 text-[var(--blue)]" />
          </div>
          {prs.length > 0 ? (
            <div className="divide-y divide-[var(--line)]">
              {prs.map((pr) => (
                <div key={pr.name} className="flex items-center justify-between py-2.5 text-[13.5px]">
                  <span className="font-semibold">{pr.name}</span>
                  <span className="text-[var(--sub)] tabular-nums">
                    Best {pr.bestReps} reps · {pr.totalReps} total
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[13.5px] text-[var(--sub)] py-3">
              Log your first exercise set on Today to track automatic personal records.
            </p>
          )}
        </section>

        {/* Optional Measurements */}
        <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)]">
          <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
            Optional
          </p>
          <h2 className="text-[22px] font-bold mt-1 mb-3">Body measurements</h2>

          {weightPoints.length >= 2 && (
            <div className="mb-4 rounded-xl bg-[var(--tint)]/60 p-3">
              <WeightSparkline points={weightPoints} />
            </div>
          )}

          {recentMeasurements.length > 0 ? (
            <div className="divide-y divide-[var(--line)]">
              {recentMeasurements.slice(0, 6).map(([k, l]) => (
                <div key={k} className="flex items-center justify-between gap-3 py-2.5 text-[13.5px]">
                  <span className="font-semibold tabular-nums">{formatDate(k)}</span>
                  <span className="text-[var(--sub)] tabular-nums">
                    {[l.weight ? `${l.weight} kg` : '', l.waist ? `${l.waist} cm waist` : '']
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[13.5px] text-[var(--sub)] py-3">
              No measurements logged. Consistency matters more than the scale.
            </p>
          )}
        </section>

        {/* Calculators: BMI, BMR/TDEE, Heart Rate Zones, 1RM */}
        <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] md:col-span-2 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                Reference tools · estimates only
              </p>
              <h2 className="text-[22px] font-bold mt-1">Fitness & health calculators</h2>
            </div>
            <Calculator className="w-5 h-5 text-[var(--blue)]" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <label className="flex flex-col gap-1 text-[12px] font-semibold">
              <span>Age</span>
              <input type="number" min={15} max={100} value={calcAge} onChange={(e) => setCalcAge(e.target.value)} className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 tabular-nums" />
            </label>
            <label className="flex flex-col gap-1 text-[12px] font-semibold">
              <span>Weight (kg)</span>
              <input type="number" min={25} max={350} value={calcWeight} onChange={(e) => setCalcWeight(e.target.value)} className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 tabular-nums" />
            </label>
            <label className="flex flex-col gap-1 text-[12px] font-semibold">
              <span>Height (cm)</span>
              <input type="number" min={95} max={240} value={calcHeight} onChange={(e) => setCalcHeight(e.target.value)} className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 tabular-nums" />
            </label>
            <label className="flex flex-col gap-1 text-[12px] font-semibold">
              <span>Reference</span>
              <select value={calcSex} onChange={(e) => setCalcSex(e.target.value as 'male' | 'female' | 'neutral')} className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5">
                <option value="neutral">Average</option>
                <option value="male">Male formula</option>
                <option value="female">Female formula</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[12px] font-semibold col-span-2 sm:col-span-1">
              <span>Activity</span>
              <select value={calcFactor} onChange={(e) => setCalcFactor(e.target.value)} className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5">
                <option value="1.2">Sedentary</option>
                <option value="1.375">Light (1–3d)</option>
                <option value="1.55">Moderate (3–5d)</option>
                <option value="1.725">Active (6–7d)</option>
              </select>
            </label>
          </div>

          {bmr && (
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-[var(--tint)] p-3">
                <p className="text-[10.5px] font-semibold text-[var(--sub)]">BMR (rest)</p>
                <p className="text-[20px] font-bold tabular-nums">{bmr.bmr} kcal</p>
              </div>
              <div className="rounded-xl bg-[var(--tint)] p-3">
                <p className="text-[10.5px] font-semibold text-[var(--sub)]">Daily TDEE</p>
                <p className="text-[20px] font-bold tabular-nums">{bmr.tdee} kcal</p>
              </div>
              <div className="rounded-xl bg-[var(--tint)] p-3">
                <p className="text-[10.5px] font-semibold text-[var(--sub)]">BMI</p>
                <p className="text-[20px] font-bold tabular-nums">
                  {bmr.bmi}{' '}
                  <span className="hidden sm:inline text-[11px] font-normal text-[var(--sub)]">{bmr.bmiCategory}</span>
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[var(--line)]">
            <div>
              <p className="text-[13px] font-bold mb-2">Heart rate zones (est. max {220 - Math.max(15, Number(calcAge) || 30)} bpm)</p>
              <div className="grid grid-cols-5 gap-1.5 text-center">
                {hrZones.map((z) => (
                  <div key={z.zone} className="rounded-lg bg-[var(--tint)] p-2">
                    <p className="font-mono-num text-[10px] font-bold text-[var(--blue)]">{z.zone}</p>
                    <p className="text-[11px] font-semibold tabular-nums mt-0.5">{z.min}–{z.max}</p>
                    <p className="text-[9.5px] text-[var(--sub)] truncate">{z.label}</p>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[13px] font-bold mb-2">1-Rep Max estimator (Epley)</p>
              <div className="flex items-end gap-2">
                <label className="flex-1 flex flex-col gap-1 text-[11.5px] font-semibold">
                  <span>Weight ({units === 'imperial' ? 'lb' : 'kg'})</span>
                  <input type="number" min={1} max={500} value={ormWeight} onChange={(e) => setOrmWeight(e.target.value)} className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 tabular-nums" />
                </label>
                <label className="flex-1 flex flex-col gap-1 text-[11.5px] font-semibold">
                  <span>Reps</span>
                  <input type="number" min={1} max={30} value={ormReps} onChange={(e) => setOrmReps(e.target.value)} className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 tabular-nums" />
                </label>
                <div className="rounded-lg bg-[var(--pale)] px-3.5 py-2 text-center min-w-[96px]">
                  <p className="text-[10px] font-semibold text-[var(--blue)]">Est. 1RM</p>
                  <p className="text-[16px] font-bold text-[var(--blue)] tabular-nums">
                    {orm} {units === 'imperial' ? 'lb' : 'kg'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Recent History */}
        <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] md:col-span-2">
          <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
            Journal history
          </p>
          <h2 className="text-[22px] font-bold mt-1 mb-3">Recent entries</h2>
          {stats.entries.length > 0 ? (
            <div className="divide-y divide-[var(--line)]">
              {[...stats.entries]
                .reverse()
                .slice(0, 10)
                .map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => onOpenDay(k)}
                    className="w-full min-h-[46px] flex items-center justify-between gap-3 py-2 text-left hover:text-[var(--blue)] transition"
                  >
                    <span className="font-semibold text-[14px] tabular-nums">{formatDate(k)}</span>
                    <span className="inline-flex items-center gap-1.5 text-[13px] text-[var(--sub)]">
                      {l.status || 'Entry saved'}
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </button>
                ))}
            </div>
          ) : (
            <p className="text-[13.5px] text-[var(--sub)] py-2">
              No entries yet. Save your first check-in and it will appear here.
            </p>
          )}
        </section>
      </div>
    </div>
  );
};

const WeightSparkline: React.FC<{ points: Array<{ key: string; value: number }> }> = ({ points }) => {
  const vals = points.map((p) => p.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = Math.max(0.5, max - min);
  const w = 280;
  const h = 58;
  const pad = 6;
  const coords = points.map((p, i) => {
    const x = pad + (i / Math.max(1, points.length - 1)) * (w - pad * 2);
    const y = h - pad - ((p.value - min) / span) * (h - pad * 2);
    return { x, y, ...p };
  });
  const d = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[64px]" aria-label="Weight trend">
        <path d={d} fill="none" stroke="var(--blue)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        {coords.map((c) => (
          <circle key={c.key} cx={c.x} cy={c.y} r="3" fill="var(--blue)" />
        ))}
      </svg>
      <div className="flex justify-between text-[11px] text-[var(--sub)] tabular-nums mt-1">
        <span>{min.toFixed(1)} kg min</span>
        <span>{max.toFixed(1)} kg max</span>
      </div>
    </div>
  );
};
