import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  addDays,
  blankDayLog,
  formatDate,
  inPlanRange,
  isMeaningfulLog,
  parseDate,
  toDayKey,
} from '../lib/tempoLogic';
import type { TrainingProfile } from '../lib/tempoTypes';

interface CalendarCardProps {
  profile: TrainingProfile;
  picked: string;
  monthKey: string;
  onSelectDay: (dayKey: string) => void;
  onChangeMonth: (delta: number) => void;
}

export const CalendarCard: React.FC<CalendarCardProps> = ({
  profile,
  picked,
  monthKey,
  onSelectDay,
  onChangeMonth,
}) => {
  const monthDate = parseDate(monthKey);
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const planEnd = addDays(profile.start, 89);

  const canPrev = monthKey.slice(0, 7) > profile.start.slice(0, 7);
  const canNext = monthKey.slice(0, 7) < planEnd.slice(0, 7);

  return (
    <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)]">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
            Plan calendar
          </p>
          <h2 className="text-[20px] font-bold mt-1">
            {formatDate(monthKey, { month: 'long', year: 'numeric' })}
          </h2>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onChangeMonth(-1)}
            disabled={!canPrev}
            aria-label="Previous month"
            className="w-9 h-9 rounded-lg border border-[var(--line)] bg-[var(--card)] grid place-items-center hover:bg-[var(--tint)] disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onChangeMonth(1)}
            disabled={!canNext}
            aria-label="Next month"
            className="w-9 h-9 rounded-lg border border-[var(--line)] bg-[var(--card)] grid place-items-center hover:bg-[var(--tint)] disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <span
            key={i}
            className="text-center text-[11px] font-semibold text-[var(--sub)] py-1"
            aria-hidden="true"
          >
            {d}
          </span>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={`empty-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const dayNum = i + 1;
          const k = toDayKey(new Date(year, month, dayNum));
          const active = k === picked;
          const enabled = inPlanRange(k, profile);
          const logged = isMeaningfulLog(profile.logs[k] || blankDayLog());
          return (
            <button
              key={k}
              type="button"
              disabled={!enabled}
              onClick={() => onSelectDay(k)}
              aria-pressed={active}
              aria-label={`${formatDate(k, { weekday: 'long', day: 'numeric', month: 'long' })}${logged ? ', entry recorded' : ''}`}
              className={`relative min-h-[38px] md:min-h-[34px] rounded-lg text-[13px] font-medium tabular-nums transition border ${
                active
                  ? 'bg-[var(--pale)] border-[var(--blue)] text-[var(--blue)] font-semibold'
                  : 'border-transparent hover:bg-[var(--tint)]'
              } disabled:opacity-35 disabled:cursor-not-allowed`}
            >
              {dayNum}
              {logged && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[var(--blue)]"
                />
              )}
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-[12px] text-[var(--sub)]">
        Marked dates have a recorded entry · Tap a day to open it.
      </p>
    </section>
  );
};
