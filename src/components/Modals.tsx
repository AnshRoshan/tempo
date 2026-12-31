import React, { useEffect, useState } from 'react';
import { ArrowRight, Plus, Trash2, Upload, X } from 'lucide-react';
import {
  generateId,
  isMeaningfulLog,
  MAX_EX_NAME_LEN,
  MAX_EX_RANGE_LEN,
  MAX_EX_TIP_LEN,
  MAX_NAME_LEN,
  sanitizeHabits,
  validateProfileDraft,
} from '../lib/tempoLogic';
import type {
  CustomExercise,
  DayPair,
  GoalType,
  LevelType,
  RoutineStyle,
  SafetyAnswer,
  TrainingProfile,
} from '../lib/tempoTypes';

export const ModalShell: React.FC<{
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, onClose, children }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--backdrop)] backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tempo-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-[540px] max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[var(--card)] text-[var(--ink)] border border-[var(--line)] shadow-2xl animate-modal-in pb-safe">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--line)] bg-[var(--card)]">
          <h2 id="tempo-modal-title" className="text-[20px] font-bold truncate">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-10 h-10 rounded-xl border border-[var(--line)] grid place-items-center hover:bg-[var(--tint)] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  );
};

export const ProfilesModal: React.FC<{
  profiles: Record<string, TrainingProfile>;
  activeId: string;
  isCloud: boolean;
  onSelect: (id: string) => void;
  onAddNew: () => void;
  onImport: () => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}> = ({ profiles, activeId, isCloud, onSelect, onAddNew, onImport, onDelete, onClose }) => {
  const entries = Object.values(profiles);
  return (
    <ModalShell title={isCloud ? 'Your dashboards' : 'Local profiles'} onClose={onClose}>
      <p className="text-[13.5px] text-[var(--sub)] mb-4">
        {isCloud
          ? 'Keep separate 90-day journals for different goals or schedules inside your private account.'
          : 'Choose a journal on this device. Sign in with Google in Profile to sync your dashboards across devices.'}
      </p>

      <div className="space-y-2">
        {entries.map((prof) => {
          const isActive = prof.id === activeId;
          return (
            <div
              key={prof.id}
              className={`flex items-center gap-2 p-2.5 rounded-xl border transition ${
                isActive ? 'border-[var(--blue)] bg-[var(--pale)]/55' : 'border-[var(--line)]'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelect(prof.id)}
                className="flex-1 flex items-center gap-3 text-left min-w-0 min-h-[40px]"
              >
                <span className="w-9 h-9 rounded-full bg-[var(--pale)] text-[var(--blue)] font-bold grid place-items-center shrink-0">
                  {prof.name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-[14.5px] truncate">{prof.name}</span>
                  <span className="block text-[12px] text-[var(--sub)]">
                    {isActive ? 'Selected · ' : ''}Starts {prof.start}
                  </span>
                </span>
              </button>
              {entries.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDelete(prof.id)}
                  aria-label={`Delete ${prof.name}`}
                  className="w-9 h-9 rounded-lg border border-[var(--line)] grid place-items-center text-[var(--warn)] hover:bg-[var(--warn-bg)] shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap justify-end gap-2 mt-5">
        <button
          type="button"
          onClick={onImport}
          className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl border border-[var(--line)] text-[13px] font-semibold hover:bg-[var(--tint)]"
        >
          <Upload className="w-4 h-4" />
          Import backup
        </button>
        <button
          type="button"
          onClick={onAddNew}
          className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13px] font-semibold"
        >
          <Plus className="w-4 h-4" />
          Add a dashboard
        </button>
      </div>
    </ModalShell>
  );
};

export const ProfileFormModal: React.FC<{
  initial: TrainingProfile;
  isNew: boolean;
  onSave: (draft: TrainingProfile) => void;
  onClose: () => void;
}> = ({ initial, isNew, onSave, onClose }) => {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<TrainingProfile>({
    ...initial,
    habits: [...initial.habits],
  });
  const [habitsText, setHabitsText] = useState(initial.habits.join('\n'));
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateProfileDraft(draft, step);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError('');
    if (step === 0) {
      setStep(1);
      return;
    }
    onSave({
      ...draft,
      name: draft.name.trim().slice(0, MAX_NAME_LEN),
      habits: sanitizeHabits(habitsText.split('\n')),
    });
  };

  return (
    <ModalShell title={isNew ? 'Create a dashboard' : 'Edit your profile'} onClose={onClose}>
      <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
        Step {step + 1} / 2 · {step === 0 ? 'Starting point' : 'Schedule & habits'}
      </p>
      <p className="text-[13.5px] text-[var(--sub)] mt-1 mb-4">
        {step === 0
          ? 'For adults. Enter only the details you want saved.'
          : 'Use your local clock. Pick short slots that fit comfortably around your day.'}
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        {step === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold sm:col-span-2">
              <span>Dashboard name</span>
              <input
                type="text"
                required
                maxLength={MAX_NAME_LEN}
                placeholder="e.g. Morning strength"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              <span>Plan start</span>
              <input
                type="date"
                required
                min="2000-01-01"
                max="2099-09-30"
                value={draft.start}
                onChange={(e) => setDraft({ ...draft, start: e.target.value })}
                className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal tabular-nums"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              <span>Main goal</span>
              <select
                value={draft.goal}
                onChange={(e) => setDraft({ ...draft, goal: e.target.value as GoalType })}
                className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal"
              >
                <option value="consistency">Build consistency</option>
                <option value="strength">Build strength</option>
                <option value="walking">Walk more</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              <span>Starting point</span>
              <select
                value={draft.level}
                onChange={(e) => setDraft({ ...draft, level: e.target.value as LevelType })}
                className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal"
              >
                <option value="returning">Returning after a break</option>
                <option value="starting">Brand new to exercise</option>
                <option value="some">Some recent activity</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              <span>Plan style</span>
              <select
                value={draft.routine}
                onChange={(e) => setDraft({ ...draft, routine: e.target.value as RoutineStyle })}
                className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal"
              >
                <option value="strength">Home bodyweight + walking</option>
                <option value="walking">Walking only</option>
                <option value="custom">Custom exercises only</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              <span>Age · optional</span>
              <input
                type="number"
                min={18}
                max={100}
                step={1}
                placeholder="18+"
                value={draft.age}
                onChange={(e) => setDraft({ ...draft, age: e.target.value })}
                className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal tabular-nums"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              <span>Height (cm) · optional</span>
              <input
                type="number"
                min={95}
                max={240}
                step={0.1}
                value={draft.height}
                onChange={(e) => setDraft({ ...draft, height: e.target.value })}
                className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal tabular-nums"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              <span>Starting weight (kg) · optional</span>
              <input
                type="number"
                min={25}
                max={350}
                step={0.1}
                value={draft.weight}
                onChange={(e) => setDraft({ ...draft, weight: e.target.value })}
                className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal tabular-nums"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-[13px] font-semibold sm:col-span-2">
              <span>Pain, swelling, locking, instability, or a restriction on exercise?</span>
              <select
                value={draft.safety}
                onChange={(e) => setDraft({ ...draft, safety: e.target.value as SafetyAnswer })}
                className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal"
              >
                <option value="unscreened">Not answered yet</option>
                <option value="none">No current warning signs</option>
                <option value="flag">Yes / I have a restriction</option>
                <option value="unsure">Unsure · pause training</option>
              </select>
            </label>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              <span>Work begins</span>
              <input
                type="time"
                required
                value={draft.workStart}
                onChange={(e) => setDraft({ ...draft, workStart: e.target.value })}
                className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              <span>Work ends</span>
              <input
                type="time"
                required
                value={draft.workEnd}
                onChange={(e) => setDraft({ ...draft, workEnd: e.target.value })}
                className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              <span>10-min movement break</span>
              <input
                type="time"
                required
                value={draft.mob}
                onChange={(e) => setDraft({ ...draft, mob: e.target.value })}
                className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              <span>Main session start</span>
              <input
                type="time"
                required
                value={draft.train}
                onChange={(e) => setDraft({ ...draft, train: e.target.value })}
                className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              <span>Strength days</span>
              <select
                value={draft.pair}
                onChange={(e) => setDraft({ ...draft, pair: e.target.value as DayPair })}
                className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal"
              >
                <option value="1,5">Monday + Friday</option>
                <option value="2,6">Tuesday + Saturday</option>
                <option value="3,0">Wednesday + Sunday</option>
                <option value="1,3,5">Mon + Wed + Fri</option>
                <option value="2,4,6">Tue + Thu + Sat</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              <span>Initial easy walk (minutes)</span>
              <input
                type="number"
                required
                min={5}
                max={30}
                step={1}
                value={draft.walking}
                onChange={(e) => setDraft({ ...draft, walking: Number(e.target.value) })}
                className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal tabular-nums"
              />
            </label>

            <div className="sm:col-span-2 space-y-2 pt-1">
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                Optional adjustments
              </p>
              <label className="flex items-start gap-2.5 text-[13.5px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.third}
                  onChange={(e) => setDraft({ ...draft, third: e.target.checked })}
                  className="w-4 h-4 mt-1 accent-[var(--blue)]"
                />
                <span>Add a third nonconsecutive strength day after day 14 only if recovered.</span>
              </label>
              <label className="flex items-start gap-2.5 text-[13.5px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.study}
                  onChange={(e) => setDraft({ ...draft, study: e.target.checked })}
                  className="w-4 h-4 mt-1 accent-[var(--blue)]"
                />
                <span>Protect 07:30–08:30 and 09:00–11:00 for study blocks.</span>
              </label>
              <label className="flex items-start gap-2.5 text-[13.5px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.gate}
                  onChange={(e) => setDraft({ ...draft, gate: e.target.checked })}
                  className="w-4 h-4 mt-1 accent-[var(--blue)]"
                />
                <span>Protect 7 February 2027 as a rest-day buffer (optional exam day).</span>
              </label>
            </div>

            <label className="flex flex-col gap-1.5 text-[13px] font-semibold sm:col-span-2">
              <span>Daily habits (one per line, up to six)</span>
              <textarea
                rows={3}
                maxLength={225}
                value={habitsText}
                onChange={(e) => setHabitsText(e.target.value)}
                className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-[14px] font-normal"
              />
            </label>
          </div>
        )}

        {error && (
          <p role="alert" className="text-[13px] font-medium text-[var(--warn)]">
            {error}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          {step === 1 && (
            <button
              type="button"
              onClick={() => setStep(0)}
              className="min-h-[42px] px-4 rounded-xl border border-[var(--line)] text-[13px] font-semibold hover:bg-[var(--tint)]"
            >
              Back
            </button>
          )}
          <button
            type="submit"
            className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13px] font-semibold"
          >
            {step === 0 ? 'Continue' : isNew ? 'Create dashboard' : 'Save changes'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

export const SetLoggerModal: React.FC<{
  exerciseName: string;
  setIndex: number;
  range: string;
  perSide: boolean;
  initialReps: number;
  canAddNext: boolean;
  onSave: (reps: number, openNext?: boolean) => void;
  onClear: () => void;
  onClose: () => void;
}> = ({
  exerciseName,
  setIndex,
  range,
  perSide,
  initialReps,
  canAddNext,
  onSave,
  onClear,
  onClose,
}) => {
  const [reps, setReps] = useState(initialReps ? String(initialReps) : '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(reps);
    if (!Number.isInteger(n) || n < 1 || n > 99) return;
    onSave(n, false);
  };

  return (
    <ModalShell title={`${exerciseName} · Set ${setIndex + 1}`} onClose={onClose}>
      <p className="text-[13.5px] text-[var(--sub)] mb-4">
        Suggested {range} reps{perSide ? ' per side' : ''}. Enter only what you completed.
      </p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
          <span>Completed repetitions</span>
          <input
            type="number"
            min={1}
            max={99}
            step={1}
            required
            autoFocus
            placeholder="e.g. 6"
            value={reps}
            onChange={(e) => setReps(e.target.value)}
            className="min-h-[46px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3.5 text-[16px] font-semibold tabular-nums"
          />
        </label>

        <div className="flex flex-wrap justify-end gap-2">
          {initialReps > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="min-h-[42px] px-4 rounded-xl border border-[var(--line)] text-[13px] font-semibold hover:bg-[var(--tint)]"
            >
              Clear set
            </button>
          )}
          {canAddNext && (
            <button
              type="button"
              onClick={() => {
                const n = Number(reps);
                onSave(Number.isInteger(n) && n >= 1 && n <= 99 ? n : 0, true);
              }}
              className="min-h-[42px] px-4 rounded-xl border border-[var(--line)] text-[13px] font-semibold hover:bg-[var(--tint)]"
            >
              Log optional set {setIndex + 2}
            </button>
          )}
          <button
            type="submit"
            className="min-h-[42px] px-5 rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13px] font-semibold"
          >
            Save set
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

export const CustomExerciseModal: React.FC<{
  initial?: CustomExercise | null;
  onSave: (ex: CustomExercise, isCreate: boolean) => void;
  onClose: () => void;
}> = ({ initial, onSave, onClose }) => {
  const isCreate = !initial;
  const [name, setName] = useState(initial?.name || '');
  const [sets, setSets] = useState(initial?.sets || 1);
  const [repsRange, setRepsRange] = useState(initial?.repsRange || '8–10');
  const [tip, setTip] = useState(initial?.tip || '');
  const [perSide, setPerSide] = useState(Boolean(initial?.perSide));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave(
      {
        id: initial?.id || generateId('ex'),
        name: name.trim().slice(0, MAX_EX_NAME_LEN),
        sets: Math.min(3, Math.max(1, Number(sets) || 1)),
        repsRange: repsRange.trim().slice(0, MAX_EX_RANGE_LEN) || '8–10',
        tip: tip.trim().slice(0, MAX_EX_TIP_LEN),
        perSide,
      },
      isCreate
    );
  };

  return (
    <ModalShell title={isCreate ? 'Add custom exercise' : 'Edit custom exercise'} onClose={onClose}>
      <p className="text-[13.5px] text-[var(--sub)] mb-4">
        Build your own movement list. Custom exercises show right inside Today’s routine and Field guide.
      </p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
          <span>Exercise name</span>
          <input
            type="text"
            required
            maxLength={MAX_EX_NAME_LEN}
            autoFocus
            placeholder="e.g. Incline push-up"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal"
          />
        </label>

        <div className="grid grid-cols-2 gap-3.5">
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
            <span>Target sets</span>
            <select
              value={sets}
              onChange={(e) => setSets(Number(e.target.value))}
              className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal"
            >
              <option value={1}>1 set</option>
              <option value={2}>2 sets</option>
              <option value={3}>3 sets</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
            <span>Reps range</span>
            <input
              type="text"
              required
              maxLength={MAX_EX_RANGE_LEN}
              placeholder="e.g. 6–10"
              value={repsRange}
              onChange={(e) => setRepsRange(e.target.value)}
              className="min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[14px] font-normal tabular-nums"
            />
          </label>
        </div>

        <label className="flex items-center gap-2.5 text-[13.5px] cursor-pointer">
          <input
            type="checkbox"
            checked={perSide}
            onChange={(e) => setPerSide(e.target.checked)}
            className="w-4 h-4 accent-[var(--blue)]"
          />
          <span>Count reps per side</span>
        </label>

        <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
          <span>Form cue · optional</span>
          <textarea
            rows={2}
            maxLength={MAX_EX_TIP_LEN}
            placeholder="Brief coaching note for good form..."
            value={tip}
            onChange={(e) => setTip(e.target.value)}
            className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-[14px] font-normal"
          />
        </label>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-xl border border-[var(--line)] text-[13px] font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="min-h-[42px] px-5 rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13px] font-semibold"
          >
            {isCreate ? 'Add exercise' : 'Save exercise'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

export const ImportPreviewModal: React.FC<{
  pending: TrainingProfile;
  onConfirm: () => void;
  onClose: () => void;
}> = ({ pending, onConfirm, onClose }) => {
  const loggedCount = Object.values(pending.logs).filter(isMeaningfulLog).length;
  return (
    <ModalShell title="Import as a new dashboard" onClose={onClose}>
      <p className="text-[14px] text-[var(--sub)] mb-4">
        Backup for <strong className="text-[var(--ink)]">{pending.name}</strong> with{' '}
        <strong className="text-[var(--ink)] tabular-nums">{loggedCount}</strong> recorded days.
        Existing dashboards and entries will not change.
      </p>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[42px] px-4 rounded-xl border border-[var(--line)] text-[13px] font-semibold"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="min-h-[42px] px-5 rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13px] font-semibold"
        >
          Import dashboard
        </button>
      </div>
    </ModalShell>
  );
};
