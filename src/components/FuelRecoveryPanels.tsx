import React, { useEffect, useState } from 'react';
import {
  Droplets,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Utensils,
  Wind,
} from 'lucide-react';
import {
  computeReadinessScore,
  computeSleepHours,
  formatDuration,
  WORKOUT_TIMER_PRESETS,
} from '../lib/fitnessTools';
import type { DailyWellness, MealEntry } from '../lib/fitnessTools';
import { formatDate, generateId, playChime, triggerHaptic } from '../lib/tempoLogic';

/* ---------------- HIIT / Tabata / EMOM Interval Timer ---------------- */
export const IntervalTimerPanel: React.FC<{ onComplete: (mins: number, label: string) => void }> = ({
  onComplete,
}) => {
  const [presetId, setPresetId] = useState(WORKOUT_TIMER_PRESETS[0].id);
  const [workSec, setWorkSec] = useState(30);
  const [restSec, setRestSec] = useState(15);
  const [rounds, setRounds] = useState(9);

  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState<'work' | 'rest' | 'done'>('work');
  const [round, setRound] = useState(1);
  const [remaining, setRemaining] = useState(30);

  const totalSec = rounds * (workSec + restSec);

  const applyPreset = (id: string) => {
    const p = WORKOUT_TIMER_PRESETS.find((x) => x.id === id);
    if (!p) return;
    setRunning(false);
    setPresetId(p.id);
    setWorkSec(p.workSec);
    setRestSec(p.restSec);
    setRounds(p.rounds);
    setRound(1);
    setPhase('work');
    setRemaining(p.workSec);
  };

  useEffect(() => {
    if (!running || phase === 'done') return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev > 1) return prev - 1;
        triggerHaptic(80);
        playChime();
        if (phase === 'work') {
          if (restSec > 0 && round < rounds) {
            setPhase('rest');
            return restSec;
          }
          if (round >= rounds) {
            setRunning(false);
            setPhase('done');
            const name = WORKOUT_TIMER_PRESETS.find((p) => p.id === presetId)?.name || 'Interval circuit';
            onComplete(Math.max(1, Math.round(totalSec / 60)), name);
            return 0;
          }
          setRound((r) => r + 1);
          return workSec;
        } else {
          if (round >= rounds) {
            setRunning(false);
            setPhase('done');
            return 0;
          }
          setRound((r) => r + 1);
          setPhase('work');
          return workSec;
        }
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, phase, round, rounds, workSec, restSec, presetId, totalSec, onComplete]);

  const reset = () => {
    setRunning(false);
    setPhase('work');
    setRound(1);
    setRemaining(workSec);
  };

  return (
    <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-4">
      <div>
        <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
          HIIT · Tabata · EMOM · Mobility
        </p>
        <h2 className="text-[22px] font-bold mt-1">Interval workout timer</h2>
      </div>

      <div className="flex flex-wrap gap-2">
        {WORKOUT_TIMER_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => applyPreset(p.id)}
            className={`min-h-[38px] px-3 rounded-xl border text-[12.5px] font-semibold transition ${
              presetId === p.id
                ? 'bg-[var(--pale)] border-[var(--blue)] text-[var(--blue)]'
                : 'border-[var(--line)] hover:bg-[var(--tint)]'
            }`}
          >
            {p.name}
          </button>
        ))}
      </div>

      <div
        className="rounded-2xl border border-[var(--hero-line)] text-[var(--hero-ink)] p-6 text-center space-y-2"
        style={{ background: 'linear-gradient(145deg, var(--hero-bg) 0%, var(--hero-bg-end) 100%)' }}
      >
        <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--blue)]">
          {phase === 'done' ? 'Workout complete' : phase === 'work' ? `Work · Round ${round} / ${rounds}` : `Rest · Round ${round} / ${rounds}`}
        </p>
        <p className="font-mono-num text-[52px] font-extrabold leading-none tabular-nums text-[var(--hero-ink)]">
          {phase === 'done' ? 'Done!' : formatDuration(remaining)}
        </p>
        <p className="text-[12.5px] text-[var(--hero-sub)] tabular-nums">
          Total session ≈ {Math.round(totalSec / 60)} min ({workSec}s work / {restSec}s rest)
        </p>
        <div className="flex justify-center gap-2 pt-3">
          <button
            type="button"
            onClick={() => {
              if (phase === 'done') reset();
              setRunning((r) => !r);
            }}
            className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-[var(--hero-cta)] text-[var(--hero-cta-ink)] text-[13.5px] font-semibold hover:bg-[var(--blue-hover)] transition"
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {running ? 'Pause' : phase === 'done' ? 'Restart' : 'Start'}
          </button>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl border border-[var(--hero-line)] bg-[var(--hero-control)] text-[var(--hero-ink)] text-[13px] font-semibold hover:bg-[var(--tint)] transition"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <label className="flex flex-col gap-1 text-[12px] font-semibold">
          <span>Work (sec)</span>
          <input
            type="number"
            min={10}
            max={300}
            value={workSec}
            disabled={running}
            onChange={(e) => {
              const v = Math.max(10, Math.min(300, Number(e.target.value) || 30));
              setWorkSec(v);
              setRemaining(v);
            }}
            className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 tabular-nums"
          />
        </label>
        <label className="flex flex-col gap-1 text-[12px] font-semibold">
          <span>Rest (sec)</span>
          <input
            type="number"
            min={0}
            max={180}
            value={restSec}
            disabled={running}
            onChange={(e) => setRestSec(Math.max(0, Math.min(180, Number(e.target.value) || 0)))}
            className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 tabular-nums"
          />
        </label>
        <label className="flex flex-col gap-1 text-[12px] font-semibold">
          <span>Rounds</span>
          <input
            type="number"
            min={1}
            max={30}
            value={rounds}
            disabled={running}
            onChange={(e) => setRounds(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
            className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 tabular-nums"
          />
        </label>
      </div>
    </section>
  );
};

/* ---------------- Fuel, Hydration & Fasting Panel ---------------- */
interface FuelPanelProps {
  picked: string;
  wellness: DailyWellness;
  calorieGoal: number;
  proteinGoal: number;
  onUpdateWellness: (updater: (prev: DailyWellness) => DailyWellness, msg?: string) => void;
}

const QUICK_MEALS = [
  { name: '2 Eggs & toast', kcal: 310, protein: 18, carbs: 24, fat: 15, slot: 'breakfast' as const },
  { name: 'Dal, rice & curd', kcal: 480, protein: 19, carbs: 72, fat: 10, slot: 'lunch' as const },
  { name: 'Paneer / tofu bowl', kcal: 430, protein: 26, carbs: 32, fat: 22, slot: 'dinner' as const },
  { name: 'Banana & peanut butter', kcal: 210, protein: 6, carbs: 29, fat: 8, slot: 'snack' as const },
];

export const FuelPanel: React.FC<FuelPanelProps> = ({
  picked,
  wellness,
  calorieGoal,
  proteinGoal,
  onUpdateWellness,
}) => {
  const [mealName, setMealName] = useState('');
  const [slot, setSlot] = useState<MealEntry['slot']>('lunch');
  const [kcal, setKcal] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    if (!wellness.fastingActive) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, [wellness.fastingActive]);

  const waterPct = Math.min(100, Math.round((wellness.waterMl / Math.max(500, wellness.waterGoalMl)) * 100));
  const totals = wellness.meals.reduce(
    (acc, m) => ({
      kcal: acc.kcal + m.kcal,
      protein: acc.protein + m.protein,
      carbs: acc.carbs + m.carbs,
      fat: acc.fat + m.fat,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const fastingElapsedSec =
    wellness.fastingActive && wellness.fastingStartIso
      ? Math.max(0, Math.floor((nowMs - Date.parse(wellness.fastingStartIso)) / 1000))
      : 0;
  const fastingGoalSec = wellness.fastingHoursGoal * 3600;
  const fastingPct = Math.min(100, Math.round((fastingElapsedSec / Math.max(1, fastingGoalSec)) * 100));

  const addMeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mealName.trim()) return;
    const entry: MealEntry = {
      id: generateId('m'),
      name: mealName.trim().slice(0, 60),
      slot,
      kcal: Math.max(0, Math.round(Number(kcal) || 0)),
      protein: Math.max(0, Math.round(Number(protein) || 0)),
      carbs: Math.max(0, Math.round(Number(carbs) || 0)),
      fat: Math.max(0, Math.round(Number(fat) || 0)),
      time: new Date().toTimeString().slice(0, 5),
    };
    onUpdateWellness((prev) => ({ ...prev, meals: [...prev.meals, entry] }), 'Meal logged');
    setMealName('');
    setKcal('');
    setProtein('');
    setCarbs('');
    setFat('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
      {/* Hydration + Intermittent Fasting */}
      <div className="grid gap-4">
        <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                Hydration · {formatDate(picked, { day: 'numeric', month: 'short' })}
              </p>
              <h2 className="text-[24px] font-bold tabular-nums mt-0.5">
                {(wellness.waterMl / 1000).toFixed(2)} L{' '}
                <span className="text-[13px] font-medium text-[var(--sub)]">
                  / {(wellness.waterGoalMl / 1000).toFixed(1)} L
                </span>
              </h2>
            </div>
            <Droplets className="w-6 h-6 text-[var(--blue)]" />
          </div>

          <div className="h-3 w-full rounded-full bg-[var(--tint)] overflow-hidden">
            <div className="h-full bg-[var(--blue)] transition-[width] duration-300" style={{ width: `${waterPct}%` }} />
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[250, 500, 750].map((ml) => (
              <button
                key={ml}
                type="button"
                onClick={() => {
                  triggerHaptic(10);
                  onUpdateWellness(
                    (prev) => ({ ...prev, waterMl: Math.min(15000, prev.waterMl + ml) }),
                    `+${ml} ml water`
                  );
                }}
                className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--tint)] text-[13px] font-semibold tabular-nums hover:border-[var(--blue)] hover:text-[var(--blue)] transition"
              >
                +{ml} ml
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                onUpdateWellness(
                  (prev) => ({ ...prev, waterMl: Math.max(0, prev.waterMl - 250) }),
                  'Removed 250 ml'
                )
              }
              className="min-h-[42px] rounded-xl border border-[var(--line)] text-[13px] font-semibold hover:bg-[var(--tint)]"
            >
              −250
            </button>
          </div>
        </section>

        {/* Fasting Timer */}
        <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                Optional eating window
              </p>
              <h3 className="text-[19px] font-bold mt-0.5">Fasting timer ({wellness.fastingHoursGoal}:{24 - wellness.fastingHoursGoal})</h3>
            </div>
            <select
              aria-label="Fasting protocol"
              value={wellness.fastingHoursGoal}
              onChange={(e) =>
                onUpdateWellness((prev) => ({ ...prev, fastingHoursGoal: Number(e.target.value) }))
              }
              className="min-h-[36px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 text-[12.5px] font-semibold"
            >
              {[12, 14, 16, 18].map((h) => (
                <option key={h} value={h}>
                  {h}:{24 - h}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-xl bg-[var(--tint)] p-4">
            <p className="font-mono-num text-[24px] font-bold tabular-nums">
              {wellness.fastingActive ? formatDuration(fastingElapsedSec) : 'Not started'}
            </p>
            <div className="h-2 rounded-full bg-[var(--card)] overflow-hidden mt-2.5">
              <div className="h-full bg-[var(--blue)]" style={{ width: `${fastingPct}%` }} />
            </div>
            <p className="text-[12px] text-[var(--sub)] mt-1.5 tabular-nums">
              {wellness.fastingActive ? `${fastingPct}% of ${wellness.fastingHoursGoal}h window` : 'Start after your last meal if intermittent fasting works for you.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              const nextActive = !wellness.fastingActive;
              setNowMs(Date.now());
              onUpdateWellness(
                (prev) => ({
                  ...prev,
                  fastingActive: nextActive,
                  fastingStartIso: nextActive ? new Date().toISOString() : '',
                }),
                nextActive ? 'Fasting timer started' : 'Fasting timer ended'
              );
            }}
            className="min-h-[40px] px-4 rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13px] font-semibold"
          >
            {wellness.fastingActive ? 'End fast' : 'Start fast'}
          </button>
        </section>
      </div>

      {/* Meal & Macro Logger */}
      <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
              Food & macros
            </p>
            <h2 className="text-[22px] font-bold mt-0.5 tabular-nums">
              {totals.kcal} <span className="text-[13px] font-medium text-[var(--sub)]">/ {calorieGoal} kcal</span>
            </h2>
          </div>
          <Utensils className="w-5 h-5 text-[var(--blue)]" />
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-xl bg-[var(--tint)] p-2.5">
            <p className="text-[10.5px] font-semibold text-[var(--sub)]">Protein</p>
            <p className="text-[15px] font-bold tabular-nums">{totals.protein}g / {proteinGoal}g</p>
          </div>
          <div className="rounded-xl bg-[var(--tint)] p-2.5">
            <p className="text-[10.5px] font-semibold text-[var(--sub)]">Carbs</p>
            <p className="text-[15px] font-bold tabular-nums">{totals.carbs}g</p>
          </div>
          <div className="rounded-xl bg-[var(--tint)] p-2.5">
            <p className="text-[10.5px] font-semibold text-[var(--sub)]">Fat</p>
            <p className="text-[15px] font-bold tabular-nums">{totals.fat}g</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_MEALS.map((qm) => (
            <button
              key={qm.name}
              type="button"
              onClick={() =>
                onUpdateWellness(
                  (prev) => ({
                    ...prev,
                    meals: [
                      ...prev.meals,
                      { ...qm, id: generateId('m'), time: new Date().toTimeString().slice(0, 5) },
                    ],
                  }),
                  `Added ${qm.name}`
                )
              }
              className="min-h-[34px] px-2.5 rounded-lg border border-[var(--line)] text-[12px] font-medium hover:bg-[var(--tint)]"
            >
              + {qm.name}
            </button>
          ))}
        </div>

        <form onSubmit={addMeal} className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--line)]">
          <input
            type="text"
            required
            maxLength={60}
            value={mealName}
            onChange={(e) => setMealName(e.target.value)}
            placeholder="Meal name"
            className="col-span-2 min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 text-[13px]"
          />
          <select
            aria-label="Meal slot"
            value={slot}
            onChange={(e) => setSlot(e.target.value as MealEntry['slot'])}
            className="col-span-2 sm:col-span-2 min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 text-[13px]"
          >
            <option value="breakfast">Breakfast</option>
            <option value="lunch">Lunch</option>
            <option value="dinner">Dinner</option>
            <option value="snack">Snack</option>
          </select>
          <input type="number" min={0} max={5000} value={kcal} onChange={(e) => setKcal(e.target.value)} placeholder="kcal" className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 text-[13px] tabular-nums" />
          <input type="number" min={0} max={300} value={protein} onChange={(e) => setProtein(e.target.value)} placeholder="Protein g" className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 text-[13px] tabular-nums" />
          <input type="number" min={0} max={500} value={carbs} onChange={(e) => setCarbs(e.target.value)} placeholder="Carbs g" className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 text-[13px] tabular-nums" />
          <input type="number" min={0} max={300} value={fat} onChange={(e) => setFat(e.target.value)} placeholder="Fat g" className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 text-[13px] tabular-nums" />
          <button
            type="submit"
            className="col-span-2 sm:col-span-4 inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13px] font-semibold"
          >
            <Plus className="w-4 h-4" />
            Add meal
          </button>
        </form>

        {wellness.meals.length > 0 && (
          <div className="divide-y divide-[var(--line)] pt-2 border-t border-[var(--line)] max-h-[220px] overflow-y-auto">
            {wellness.meals.map((m) => (
              <div key={m.id} className="py-2 flex items-center justify-between gap-2 text-[13px]">
                <div className="min-w-0">
                  <p className="font-semibold truncate">{m.name}</p>
                  <p className="text-[11.5px] text-[var(--sub)] tabular-nums capitalize">
                    {m.slot} · {m.time} · {m.kcal} kcal · P {m.protein}g / C {m.carbs}g / F {m.fat}g
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateWellness(
                      (prev) => ({ ...prev, meals: prev.meals.filter((x) => x.id !== m.id) }),
                      'Meal removed'
                    )
                  }
                  aria-label={`Remove ${m.name}`}
                  className="w-8 h-8 rounded-lg border border-[var(--line)] grid place-items-center text-[var(--warn)] shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

/* ---------------- Sleep, Readiness & Guided Breathing Panel ---------------- */
interface RecoveryPanelProps {
  wellness: DailyWellness;
  onUpdateWellness: (updater: (prev: DailyWellness) => DailyWellness, msg?: string) => void;
}

export const RecoveryPanel: React.FC<RecoveryPanelProps> = ({ wellness, onUpdateWellness }) => {
  const readiness = computeReadinessScore(wellness);
  const [breathActive, setBreathActive] = useState(false);
  const [breathStep, setBreathStep] = useState(0);
  const [pattern, setPattern] = useState<'box' | '478'>('box');

  const steps = pattern === 'box'
    ? [
        { label: 'Inhale', sec: 4 },
        { label: 'Hold', sec: 4 },
        { label: 'Exhale', sec: 4 },
        { label: 'Hold', sec: 4 },
      ]
    : [
        { label: 'Inhale', sec: 4 },
        { label: 'Hold', sec: 7 },
        { label: 'Exhale slowly', sec: 8 },
      ];

  useEffect(() => {
    if (!breathActive) return;
    const ms = steps[breathStep % steps.length].sec * 1000;
    const id = window.setTimeout(() => {
      setBreathStep((s) => (s + 1) % steps.length);
    }, ms);
    return () => window.clearTimeout(id);
  }, [breathActive, breathStep, pattern]);

  const currentBreath = steps[breathStep % steps.length];

  const handleSleepTimeChange = (bed: string, wake: string) => {
    const hours = computeSleepHours(bed, wake);
    onUpdateWellness((prev) => ({ ...prev, bedTime: bed, wakeTime: wake, sleepHours: hours }));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
      <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
              Sleep & daily readiness
            </p>
            <h2 className="text-[22px] font-bold mt-0.5 tabular-nums">
              {readiness.score}/100 · {readiness.label}
            </h2>
          </div>
          <Sparkles className="w-5 h-5 text-[var(--blue)]" />
        </div>
        <p className="text-[13px] text-[var(--sub)] rounded-xl bg-[var(--tint)] px-3.5 py-2.5">
          {readiness.guidance}
        </p>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-[12.5px] font-semibold">
            <span>Bedtime</span>
            <input
              type="time"
              value={wellness.bedTime}
              onChange={(e) => handleSleepTimeChange(e.target.value, wellness.wakeTime)}
              className="min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1 text-[12.5px] font-semibold">
            <span>Wake time</span>
            <input
              type="time"
              value={wellness.wakeTime}
              onChange={(e) => handleSleepTimeChange(wellness.bedTime, e.target.value)}
              className="min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 tabular-nums"
            />
          </label>
        </div>
        <p className="text-[13px] text-[var(--sub)] flex items-center gap-1.5 tabular-nums">
          <Moon className="w-4 h-4 text-[var(--blue)]" />
          Sleep logged:{' '}
          <strong className="text-[var(--ink)]">
            {wellness.sleepHours > 0 ? `${wellness.sleepHours} hrs` : 'Set bedtime & wake time above'}
          </strong>
        </p>

        <div className="space-y-2.5 pt-2 border-t border-[var(--line)]">
          {[
            { label: 'Sleep quality', val: wellness.sleepQuality, set: (v: number) => onUpdateWellness((p) => ({ ...p, sleepQuality: v })) },
            { label: 'Muscle soreness (1 fresh – 5 sore)', val: wellness.soreness, set: (v: number) => onUpdateWellness((p) => ({ ...p, soreness: v })) },
            { label: 'Stress level (1 calm – 5 high)', val: wellness.stress, set: (v: number) => onUpdateWellness((p) => ({ ...p, stress: v })) },
            { label: 'Motivation (1 low – 5 fired up)', val: wellness.motivation, set: (v: number) => onUpdateWellness((p) => ({ ...p, motivation: v })) },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-semibold">{row.label}</span>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => row.set(n)}
                    className={`w-8 h-8 rounded-lg text-[12px] font-bold border transition ${
                      row.val === n
                        ? 'bg-[var(--blue)] text-[var(--accent-ink)] border-[var(--blue)]'
                        : 'border-[var(--line)] hover:bg-[var(--tint)]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Guided Breathing */}
      <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-4 text-center">
        <div className="flex items-start justify-between text-left">
          <div>
            <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
              Stress & wind-down
            </p>
            <h2 className="text-[22px] font-bold mt-0.5">Guided breathing</h2>
          </div>
          <Wind className="w-5 h-5 text-[var(--blue)]" />
        </div>

        <div className="flex justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPattern('box');
              setBreathStep(0);
            }}
            className={`min-h-[36px] px-3.5 rounded-xl border text-[12.5px] font-semibold ${
              pattern === 'box' ? 'bg-[var(--pale)] border-[var(--blue)] text-[var(--blue)]' : 'border-[var(--line)]'
            }`}
          >
            Box 4-4-4-4
          </button>
          <button
            type="button"
            onClick={() => {
              setPattern('478');
              setBreathStep(0);
            }}
            className={`min-h-[36px] px-3.5 rounded-xl border text-[12.5px] font-semibold ${
              pattern === '478' ? 'bg-[var(--pale)] border-[var(--blue)] text-[var(--blue)]' : 'border-[var(--line)]'
            }`}
          >
            Calm 4-7-8
          </button>
        </div>

        <div className="py-6 flex flex-col items-center justify-center">
          <div
            className={`w-36 h-36 rounded-full border-4 border-[var(--blue)] bg-[var(--pale)] flex flex-col items-center justify-center transition-transform duration-1000 ${
              breathActive && currentBreath.label === 'Inhale' ? 'scale-110' : breathActive && currentBreath.label.startsWith('Exhale') ? 'scale-90' : 'scale-100'
            }`}
          >
            <p className="text-[16px] font-bold text-[var(--blue)]">{breathActive ? currentBreath.label : 'Ready'}</p>
            <p className="font-mono-num text-[13px] text-[var(--sub)]">{breathActive ? `${currentBreath.sec}s` : 'Press start'}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setBreathStep(0);
            setBreathActive((a) => !a);
          }}
          className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13.5px] font-semibold"
        >
          {breathActive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          {breathActive ? 'Stop session' : 'Start breathing'}
        </button>
      </section>
    </div>
  );
};
