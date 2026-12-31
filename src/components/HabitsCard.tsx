import React from 'react';
import { Pencil } from 'lucide-react';
import type { DayLog, TrainingProfile } from '../lib/tempoTypes';

interface HabitsCardProps {
  profile: TrainingProfile;
  log: DayLog;
  onToggleHabit: (habit: string, checked: boolean) => void;
  onEditHabits: () => void;
}

export const HabitsCard: React.FC<HabitsCardProps> = ({
  profile,
  log,
  onToggleHabit,
  onEditHabits,
}) => (
  <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)]">
    <div className="flex items-start justify-between gap-3 mb-3">
      <div>
        <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
          Small habits
        </p>
        <h2 className="text-[20px] font-bold mt-1">Daily anchors</h2>
      </div>
      <button
        type="button"
        onClick={onEditHabits}
        aria-label="Edit habit list"
        className="w-9 h-9 rounded-lg border border-[var(--line)] bg-[var(--card)] grid place-items-center hover:bg-[var(--tint)] transition shrink-0"
      >
        <Pencil className="w-4 h-4" />
      </button>
    </div>

    {profile.habits.length > 0 ? (
      <div className="divide-y divide-[var(--line)]/60">
        {profile.habits.map((habit) => {
          const checked = Boolean(log.habits[habit]);
          return (
            <label
              key={habit}
              className="flex items-center gap-3 min-h-[44px] py-1.5 cursor-pointer select-none text-[14px]"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => onToggleHabit(habit, e.target.checked)}
                className="w-5 h-5 rounded accent-[var(--blue)] shrink-0"
              />
              <span className={checked ? 'line-through text-[var(--sub)]' : 'text-[var(--ink)]'}>
                {habit}
              </span>
            </label>
          );
        })}
      </div>
    ) : (
      <p className="text-[13px] text-[var(--sub)]">
        Add your first optional daily habit in Profile.
      </p>
    )}
  </section>
);
