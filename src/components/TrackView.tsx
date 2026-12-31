import React from 'react';
import {
  Activity,
  Droplets,
  Flame,
  Moon,
  Sparkles,
} from 'lucide-react';
import { NEW_YEAR_TEMPLATES } from '../lib/fitnessTools';
import type { ActivityRecord, DailyWellness, GoalTemplate, ImportedFitRow } from '../lib/fitnessTools';
import type { TrackSubTab, UnitSystem } from '../lib/tempoTypes';
import { GpsTrackerCard } from './GpsTrackerCard';
import { FuelPanel, IntervalTimerPanel, RecoveryPanel } from './FuelRecoveryPanels';

interface TrackViewProps {
  picked: string;
  weightKg: number;
  units: UnitSystem;
  subTab: TrackSubTab;
  wellness: DailyWellness;
  stepGoal: number;
  calorieGoal: number;
  proteinGoal: number;
  activities: ActivityRecord[];
  onUpdateWellness: (updater: (prev: DailyWellness) => DailyWellness, msg?: string) => void;
  onSaveActivity: (act: ActivityRecord) => void;
  onDeleteActivity: (id: string) => void;
  onImportFitRows: (rows: ImportedFitRow[]) => void;
  onApplyTemplate: (tpl: GoalTemplate) => void;
  onIntervalComplete: (mins: number, label: string) => void;
  onToast: (msg: string) => void;
}

export const TrackView: React.FC<TrackViewProps> = ({
  picked,
  weightKg,
  units,
  subTab,
  wellness,
  stepGoal,
  calorieGoal,
  proteinGoal,
  activities,
  onUpdateWellness,
  onSaveActivity,
  onDeleteActivity,
  onImportFitRows,
  onApplyTemplate,
  onIntervalComplete,
  onToast,
}) => (
  <div className="space-y-4">
    {subTab === 'gps' && (
      <GpsTrackerCard
        picked={picked}
        weightKg={weightKg}
        units={units}
        activities={activities}
        todaySteps={wellness.steps}
        stepGoal={stepGoal}
        onUpdateSteps={(steps) => onUpdateWellness((p) => ({ ...p, steps }))}
        onSaveActivity={onSaveActivity}
        onDeleteActivity={onDeleteActivity}
        onImportFitRows={onImportFitRows}
        onToast={onToast}
      />
    )}

    {subTab === 'workouts' && (
      <div className="space-y-5">
        <IntervalTimerPanel onComplete={onIntervalComplete} />

        {/* New Year 2027 Goal Templates */}
        <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                New Year 2027 · Quick start programs
              </p>
              <h2 className="text-[22px] font-bold mt-1">Goal templates for everybody</h2>
              <p className="text-[13.5px] text-[var(--sub)] mt-1">
                Start a fresh 90-day plan tailored to your goal—exercises, habits and weekly schedule included.
              </p>
            </div>
            <Sparkles className="w-5 h-5 text-[var(--blue)] shrink-0 mt-1" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {NEW_YEAR_TEMPLATES.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-xl border border-[var(--line)] bg-[var(--tint)]/45 p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <span className="font-mono-num text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--blue)]">
                    {tpl.tag}
                  </span>
                  <h3 className="text-[16px] font-bold mt-1">{tpl.title}</h3>
                  <p className="text-[12.5px] text-[var(--sub)] mt-1 leading-relaxed">
                    {tpl.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onApplyTemplate(tpl)}
                  className="min-h-[38px] w-full rounded-lg border border-[var(--line)] bg-[var(--card)] text-[12.5px] font-semibold hover:border-[var(--blue)] hover:text-[var(--blue)] transition"
                >
                  Start as new dashboard
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    )}

    {subTab === 'fuel' && (
      <FuelPanel
        picked={picked}
        wellness={wellness}
        calorieGoal={calorieGoal}
        proteinGoal={proteinGoal}
        onUpdateWellness={onUpdateWellness}
      />
    )}

    {subTab === 'recovery' && (
      <RecoveryPanel wellness={wellness} onUpdateWellness={onUpdateWellness} />
    )}
  </div>
);
