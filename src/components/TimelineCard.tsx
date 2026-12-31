import React from 'react';
import { Minus, Pencil, Plus } from 'lucide-react';
import { buildTimelineSlots } from '../lib/tempoLogic';
import type { DayLog, DayPlanInfo, TrainingProfile } from '../lib/tempoTypes';

interface TimelineCardProps {
  profile: TrainingProfile;
  dayPlan: DayPlanInfo;
  log: DayLog;
  onAdjustBreaks: (delta: number) => void;
  onEditSchedule: () => void;
}

export const TimelineCard: React.FC<TimelineCardProps> = ({
  profile,
  dayPlan,
  log,
  onAdjustBreaks,
  onEditSchedule,
}) => {
  const slots = buildTimelineSlots(profile, dayPlan);
  return (
    <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)]">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
            Daily schedule
          </p>
          <h2 className="text-[20px] font-bold mt-1">Your time blocks</h2>
        </div>
        <button
          type="button"
          onClick={onEditSchedule}
          aria-label="Edit schedule"
          className="w-9 h-9 rounded-lg border border-[var(--line)] bg-[var(--card)] grid place-items-center hover:bg-[var(--tint)] transition shrink-0"
        >
          <Pencil className="w-4 h-4" />
        </button>
      </div>

      <div className="divide-y divide-[var(--line)]/60">
        {slots.map((slot, idx) => (
          <div key={`${slot.time}-${idx}`} className="grid grid-cols-[52px_16px_1fr] gap-2.5 py-2.5 items-start">
            <span className="font-mono-num text-[12px] font-semibold text-[var(--sub)] pt-0.5">
              {slot.time}
            </span>
            <span className="relative flex justify-center pt-1.5" aria-hidden="true">
              <span
                className={`w-2 h-2 rounded-full ${slot.muted ? 'bg-[var(--line)]' : 'bg-[var(--blue)]'}`}
              />
            </span>
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold leading-snug">{slot.title}</p>
              <p className="text-[12px] text-[var(--sub)]">{slot.subtitle}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3 pt-4 mt-2 border-t border-[var(--line)]">
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold tabular-nums">
            Desk breaks · {log.breaks || 0}
          </p>
          <p className="text-[12px] text-[var(--sub)]">2–3 min every 30–60 min if feasible.</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onAdjustBreaks(-1)}
            disabled={!log.breaks}
            aria-label="Remove one desk break"
            className="w-10 h-10 rounded-lg border border-[var(--line)] bg-[var(--card)] grid place-items-center hover:bg-[var(--tint)] disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onAdjustBreaks(1)}
            disabled={(log.breaks || 0) >= 60}
            aria-label="Add one desk break"
            className="w-10 h-10 rounded-lg border border-[var(--line)] bg-[var(--card)] grid place-items-center hover:bg-[var(--tint)] disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
};
