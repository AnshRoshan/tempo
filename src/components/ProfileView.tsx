import React, { useState } from 'react';
import {
  CalendarPlus,
  CloudUpload,
  Download,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
  Users,
} from 'lucide-react';
import { hashPin } from '../lib/fitnessTools';
import { formatDate, MAX_CUSTOM_EXERCISES } from '../lib/tempoLogic';
import type { BackupSnapshot } from '../lib/backupStore';
import type { CustomExercise, ThemeMode, TrainingProfile, UnitSystem, UserAccountInfo } from '../lib/tempoTypes';
import { PWAInstallButton } from './PWAInstallButton';

interface ProfileViewProps {
  profile: TrainingProfile;
  user: UserAccountInfo | null;
  authLoading: boolean;
  authError: string;
  syncStatus: string;
  hasLocalToUpload: boolean;
  theme: ThemeMode;
  units: UnitSystem;
  stepGoal: number;
  waterGoalMl: number;
  calorieGoal: number;
  proteinGoal: number;
  hasPin: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  onUploadLocalToCloud: () => void;
  onEditProfile: () => void;
  onOpenProfiles: () => void;
  onOpenFitSync: () => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onImportJson: () => void;
  onExportIcs: () => void;
  onToggleTheme: () => void;
  onUpdateGoals: (goals: { units: UnitSystem; stepGoal: number; waterGoalMl: number; calorieGoal: number; proteinGoal: number }) => void;
  onSetPin: (hash: string, salt: string) => void;
  onAddExercise: () => void;
  onEditExercise: (ex: CustomExercise) => void;
  onDeleteExercise: (exId: string) => void;
  backupSnapshots: BackupSnapshot[];
  onCreateSnapshot: () => void;
  onRestoreSnapshot: (snap: BackupSnapshot) => void;
  onVerifySnapshot: (snap: BackupSnapshot) => void;
  onToast: (msg: string) => void;
}

const GOAL_LABELS = {
  strength: 'Strength',
  consistency: 'Consistency',
  walking: 'Walking',
};

const SAFETY_LABELS = {
  unscreened: 'Not answered yet. Review the short safety question before starting.',
  none: 'No current warning signs or restrictions reported. Stop and reassess if anything changes.',
  unsure: 'Unsure: exercise prescription is paused until you can check with a clinician.',
  flag: 'A restriction or concerning symptom was reported. Exercise prescription is paused pending guidance.',
};

export const GoogleGMark: React.FC<{ className?: string }> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 48 48" className={`${className} shrink-0`} aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  user,
  authLoading,
  authError,
  syncStatus,
  hasLocalToUpload,
  theme,
  units,
  stepGoal,
  waterGoalMl,
  calorieGoal,
  proteinGoal,
  hasPin,
  onSignIn,
  onSignOut,
  onSyncNow,
  onUploadLocalToCloud,
  onEditProfile,
  onOpenProfiles,
  onOpenFitSync,
  onExportJson,
  onExportCsv,
  onImportJson,
  onExportIcs,
  onToggleTheme,
  onUpdateGoals,
  onSetPin,
  onAddExercise,
  onEditExercise,
  onDeleteExercise,
  backupSnapshots,
  onCreateSnapshot,
  onRestoreSnapshot,
  onVerifySnapshot,
  onToast,
}) => {
  const [pinDraft, setPinDraft] = useState('');
  const [uDraft, setUDraft] = useState<UnitSystem>(units);
  const [stepDraft, setStepDraft] = useState(String(stepGoal));
  const [waterDraft, setWaterDraft] = useState(String(waterGoalMl));
  const [kcalDraft, setKcalDraft] = useState(String(calorieGoal));
  const [protDraft, setProtDraft] = useState(String(proteinGoal));

  const saveGoals = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateGoals({
      units: uDraft,
      stepGoal: Math.max(1000, Math.min(50000, Math.round(Number(stepDraft) || 8000))),
      waterGoalMl: Math.max(500, Math.min(8000, Math.round(Number(waterDraft) || 2500))),
      calorieGoal: Math.max(1000, Math.min(6000, Math.round(Number(kcalDraft) || 2100))),
      proteinGoal: Math.max(30, Math.min(400, Math.round(Number(protDraft) || 120))),
    });
    onToast('Daily goals saved');
  };

  const handleEnablePin = async () => {
    if (pinDraft.length !== 4) {
      onToast('Enter a 4-digit PIN first');
      return;
    }
    const { hash, salt } = await hashPin(pinDraft);
    onSetPin(hash, salt);
    setPinDraft('');
    onToast('Privacy PIN enabled for this device');
  };

  return (
    <div>
      <div className="mb-5">
        <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
          Workspace · {user ? 'Cloud synced' : 'On this device'}
        </p>
        <h1 className="text-[30px] sm:text-[38px] font-extrabold leading-[1.08] mt-1.5">
          Profile & settings
        </h1>
        <p className="text-[14px] text-[var(--sub)] mt-1">
          Google cloud account, daily goals, privacy lock, health sync and custom exercises.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Account & Google Sign-In */}
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                Firebase Cloud · {syncStatus}
              </p>
              <h2 className="text-[22px] font-bold mt-1">
                {user ? 'Signed in with Google' : 'Connect Google account'}
              </h2>
            </div>
            <ShieldCheck className={`w-5 h-5 shrink-0 ${user ? 'text-[var(--blue)]' : 'text-[var(--sub)]'}`} />
          </div>

          {user ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Profile photo'}
                    width={44}
                    height={44}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-cover border border-[var(--line)] shrink-0"
                  />
                ) : (
                  <span className="w-11 h-11 rounded-full bg-[var(--pale)] text-[var(--blue)] font-bold grid place-items-center text-[16px]">
                    {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="font-semibold text-[15px] truncate">{user.displayName || 'Tempo user'}</p>
                  <p className="text-[13px] text-[var(--sub)] truncate">{user.email}</p>
                </div>
              </div>
              <p className="text-[13px] text-[var(--sub)] leading-relaxed">
                All plans, logs, wellness data and GPS routes are strictly isolated to your Google account in Cloud Firestore.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onSyncNow}
                  className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[13px] font-semibold hover:bg-[var(--tint)]"
                >
                  <RefreshCw className="w-4 h-4" />
                  Sync now
                </button>
                {hasLocalToUpload && (
                  <button
                    type="button"
                    onClick={onUploadLocalToCloud}
                    className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13px] font-semibold"
                  >
                    <CloudUpload className="w-4 h-4" />
                    Upload local data
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[13px] font-semibold hover:bg-[var(--tint)]"
                >
                  <LogOut className="w-4 h-4" />
                  Sign out
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-[13.5px] text-[var(--sub)] leading-relaxed">
                Sign in with Google to activate real-time cloud backup and your own private dashboard across Android phones, tablets and computers.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                disabled={authLoading}
                className="inline-flex items-center justify-center gap-2.5 min-h-[44px] px-5 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] text-[13.5px] font-semibold hover:bg-[var(--tint)] disabled:opacity-60 transition"
              >
                <GoogleGMark />
                {authLoading ? 'Connecting…' : 'Sign in with Google'}
              </button>
              {authError && (
                <p className="text-[12.5px] text-[var(--warn)] rounded-xl bg-[var(--warn-bg)] px-3 py-2">
                  {authError}
                </p>
              )}
              <p className="text-[12px] text-[var(--sub)]">
                Tip: Allow pop-ups for this site if Google Sign-In doesn’t open automatically.
              </p>
            </div>
          )}
        </section>

        {/* Active Profile Summary */}
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-4">
          <div>
            <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
              Active dashboard
            </p>
            <h2 className="text-[22px] font-bold mt-1">{profile.name}</h2>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-[var(--tint)] p-3">
              <p className="font-mono-num text-[10px] font-semibold text-[var(--sub)]">Goal</p>
              <p className="text-[14px] font-bold mt-0.5">{GOAL_LABELS[profile.goal]}</p>
            </div>
            <div className="rounded-xl bg-[var(--tint)] p-3">
              <p className="font-mono-num text-[10px] font-semibold text-[var(--sub)]">Starts</p>
              <p className="text-[14px] font-bold mt-0.5 tabular-nums">
                {formatDate(profile.start, { day: 'numeric', month: 'short' })}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--tint)] p-3">
              <p className="font-mono-num text-[10px] font-semibold text-[var(--sub)]">Length</p>
              <p className="text-[14px] font-bold mt-0.5 tabular-nums">90 days</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onEditProfile}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13px] font-semibold hover:opacity-95 transition"
            >
              <Pencil className="w-4 h-4" />
              Edit profile & schedule
            </button>
            <button
              type="button"
              onClick={onOpenProfiles}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[13px] font-semibold hover:bg-[var(--tint)] transition"
            >
              <Users className="w-4 h-4" />
              Switch / add dashboard
            </button>
          </div>
        </section>

        {/* Daily Targets & Units */}
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-3">
          <div>
            <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
              Personal targets
            </p>
            <h2 className="text-[22px] font-bold mt-1">Goals & units</h2>
          </div>
          <form onSubmit={saveGoals} className="grid grid-cols-2 gap-2.5">
            <label className="col-span-2 flex flex-col gap-1 text-[12px] font-semibold">
              <span>Units</span>
              <select value={uDraft} onChange={(e) => setUDraft(e.target.value as UnitSystem)} className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 text-[13px]">
                <option value="metric">Metric (kg, km, ml)</option>
                <option value="imperial">Imperial (lb, mi, ml)</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[12px] font-semibold">
              <span>Step goal</span>
              <input type="number" min={1000} max={50000} step={500} value={stepDraft} onChange={(e) => setStepDraft(e.target.value)} className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 text-[13px] tabular-nums" />
            </label>
            <label className="flex flex-col gap-1 text-[12px] font-semibold">
              <span>Water goal (ml)</span>
              <input type="number" min={500} max={8000} step={250} value={waterDraft} onChange={(e) => setWaterDraft(e.target.value)} className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 text-[13px] tabular-nums" />
            </label>
            <label className="flex flex-col gap-1 text-[12px] font-semibold">
              <span>Calorie goal</span>
              <input type="number" min={1000} max={6000} step={50} value={kcalDraft} onChange={(e) => setKcalDraft(e.target.value)} className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 text-[13px] tabular-nums" />
            </label>
            <label className="flex flex-col gap-1 text-[12px] font-semibold">
              <span>Protein goal (g)</span>
              <input type="number" min={30} max={400} step={5} value={protDraft} onChange={(e) => setProtDraft(e.target.value)} className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 text-[13px] tabular-nums" />
            </label>
            <button
              type="submit"
              className="col-span-2 min-h-[40px] rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13px] font-semibold mt-1"
            >
              Save goals
            </button>
          </form>
        </section>

        {/* Privacy & PIN App Lock */}
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-3">
          <div className="flex items-start justify-between">
            <div>
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                Device security
              </p>
              <h2 className="text-[22px] font-bold mt-1">Privacy PIN lock</h2>
            </div>
            {hasPin ? <Lock className="w-5 h-5 text-[var(--blue)]" /> : <Unlock className="w-5 h-5 text-[var(--sub)]" />}
          </div>
          <p className="text-[13px] text-[var(--sub)] leading-relaxed">
            Protect your journal on shared phones with a 4-digit PIN (stored as a salted SHA-256 hash only—never plaintext).
          </p>
          {hasPin ? (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--pale)] px-3.5 py-2.5">
              <span className="text-[13px] font-semibold text-[var(--blue)]">PIN lock is active</span>
              <button
                type="button"
                onClick={() => {
                  onSetPin('', '');
                  onToast('Privacy PIN removed');
                }}
                className="min-h-[34px] px-3 rounded-lg bg-[var(--card)] border border-[var(--line)] text-[12px] font-semibold"
              >
                Disable PIN
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                value={pinDraft}
                onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="4-digit PIN"
                className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[13.5px] font-mono-num tracking-[0.25em]"
              />
              <button
                type="button"
                onClick={handleEnablePin}
                className="min-h-[40px] px-4 rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13px] font-semibold"
              >
                Enable
              </button>
            </div>
          )}
          <div className="pt-2 border-t border-[var(--line)]">
            <button
              type="button"
              onClick={onOpenFitSync}
              className="text-[13px] font-semibold text-[var(--blue)] hover:underline underline-offset-2"
            >
              Open Google Fit CSV, GPX & Maps hub →
            </button>
          </div>
        </section>

        {/* Custom Exercise Builder */}
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] md:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
            <div>
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                Build your own routine · {profile.customExercises.length} / {MAX_CUSTOM_EXERCISES}
              </p>
              <h2 className="text-[22px] font-bold mt-1">Custom exercises</h2>
            </div>
            <button
              type="button"
              onClick={onAddExercise}
              disabled={profile.customExercises.length >= MAX_CUSTOM_EXERCISES}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[13px] font-semibold hover:bg-[var(--tint)] disabled:opacity-40 transition"
            >
              <Plus className="w-4 h-4" />
              Add exercise
            </button>
          </div>

          {profile.customExercises.length > 0 ? (
            <div className="divide-y divide-[var(--line)]">
              {profile.customExercises.map((ex) => (
                <div key={ex.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-[14.5px] truncate">{ex.name}</p>
                    <p className="text-[12.5px] text-[var(--sub)] tabular-nums">
                      {ex.sets} {ex.sets === 1 ? 'set' : 'sets'} × {ex.repsRange}
                      {ex.perSide ? ' each side' : ' reps'}
                      {ex.tip ? ` · ${ex.tip}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditExercise(ex)}
                      aria-label={`Edit ${ex.name}`}
                      className="w-9 h-9 rounded-lg border border-[var(--line)] grid place-items-center hover:bg-[var(--tint)]"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteExercise(ex.id)}
                      aria-label={`Delete ${ex.name}`}
                      className="w-9 h-9 rounded-lg border border-[var(--line)] grid place-items-center text-[var(--warn)] hover:bg-[var(--warn-bg)]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[13.5px] text-[var(--sub)]">
              No custom exercises yet. Add your own movements or pick a New Year 2027 template in Track → Workouts.
            </p>
          )}
        </section>

        {/* Install on Android / iPhone */}
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-4">
          <div>
            <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
              Mobile app
            </p>
            <h2 className="text-[22px] font-bold mt-1">Use on your phone</h2>
          </div>
          <PWAInstallButton variant="card" onToast={onToast} />
          <div className="pt-3 border-t border-[var(--line)] flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onExportIcs}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl border border-[var(--line)] text-[13px] font-semibold hover:bg-[var(--tint)] transition"
            >
              <CalendarPlus className="w-4 h-4" />
              Add reminders (.ics)
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl border border-[var(--line)] text-[13px] font-semibold hover:bg-[var(--tint)] transition"
            >
              Theme: {theme === 'light' ? 'Light' : 'Dark'}
            </button>
          </div>
        </section>

        {/* Backups & Automated Daily Snapshots */}
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                Automated backups & portability
              </p>
              <h2 className="text-[22px] font-bold mt-1">Back up your journal</h2>
            </div>
            <button
              type="button"
              onClick={onCreateSnapshot}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[var(--pale)] text-[var(--blue)] text-[12px] font-semibold hover:opacity-90 whitespace-nowrap"
            >
              Snapshot now
            </button>
          </div>
          <p className="text-[13.5px] text-[var(--sub)] leading-relaxed">
            Tempo saves a rolling daily snapshot (last 5 days) with integrity checksums automatically. Export JSON or CSV anytime for off-device safekeeping.
          </p>

          {backupSnapshots.length > 0 && (
            <div className="divide-y divide-[var(--line)] border-t border-b border-[var(--line)]">
              {backupSnapshots.slice(0, 5).map((snap) => (
                <div key={snap.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold truncate">{snap.label}</p>
                    <p className="text-[11.5px] text-[var(--sub)] tabular-nums truncate">
                      {snap.dateKey} · {Math.max(1, Math.round(snap.sizeBytes / 1024))} KB · {snap.profileCount} {snap.profileCount === 1 ? 'profile' : 'profiles'} · #{snap.checksum.slice(0, 6)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onVerifySnapshot(snap)}
                      className="min-h-[32px] px-2.5 rounded-lg border border-[var(--line)] text-[11.5px] font-semibold hover:bg-[var(--tint)]"
                    >
                      Verify
                    </button>
                    <button
                      type="button"
                      onClick={() => onRestoreSnapshot(snap)}
                      className="min-h-[32px] px-2.5 rounded-lg border border-[var(--line)] text-[11.5px] font-semibold hover:bg-[var(--tint)]"
                    >
                      Restore
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-0.5">
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl border border-[var(--line)] text-[13px] font-semibold hover:bg-[var(--tint)] transition"
            >
              <Download className="w-4 h-4" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl border border-[var(--line)] text-[13px] font-semibold hover:bg-[var(--tint)] transition"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={onImportJson}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl border border-[var(--line)] text-[13px] font-semibold hover:bg-[var(--tint)] transition"
            >
              <Upload className="w-4 h-4" />
              Import backup
            </button>
          </div>
        </section>

        {/* Phased Engineering Safeguards */}
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-3 md:col-span-2">
          <div>
            <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
              Built in order · Privacy first
            </p>
            <h2 className="text-[20px] font-bold mt-1">Security, speed & scaling plan</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
            <div className="space-y-1">
              <p className="text-[13px] font-bold text-[var(--ink)]">1. Secure & backed up (active)</p>
              <p className="text-[12.5px] text-[var(--sub)] leading-relaxed">
                Google Sign-In with owner-isolated cloud rules, server-side rate limiting, security headers, request timeouts, idempotency keys, and rolling daily backup snapshots.
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-[13px] font-bold text-[var(--ink)]">2. Fast daily use (active)</p>
              <p className="text-[12.5px] text-[var(--sub)] leading-relaxed">
                Brotli & gzip compression, parallelized cloud reads (no N+1 loops), TTL response caching with ETags, debounced search, pagination, lazy-loaded views, and skeleton loaders.
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-[13px] font-bold text-[var(--ink)]">3. Ready to scale (as users grow)</p>
              <p className="text-[12.5px] text-[var(--sub)] leading-relaxed">
                Stateless server API with built-in TTL caching, HTTP ETags, structured JSON logs, p95 latency tracking, and circuit-breaker helpers — add shared external caching only if you outgrow a single server.
              </p>
            </div>
          </div>
        </section>

        {/* Routine & Safety */}
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-2.5 md:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                Safety & schedule summary
              </p>
              <h2 className="text-[20px] font-bold mt-1">Current configuration</h2>
            </div>
            <button
              type="button"
              onClick={onEditProfile}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl border border-[var(--line)] text-[13px] font-semibold hover:bg-[var(--tint)] transition"
            >
              <Pencil className="w-3.5 h-3.5" />
              Review answers
            </button>
          </div>
          <p className="text-[13.5px] text-[var(--sub)] leading-relaxed">
            <strong className="text-[var(--ink)]">Safety check:</strong> {SAFETY_LABELS[profile.safety]}
          </p>
          <p className="text-[13.5px] text-[var(--sub)] leading-relaxed tabular-nums">
            <strong className="text-[var(--ink)]">Schedule:</strong> Work {profile.workStart}–{profile.workEnd}. Optional mobility at {profile.mob} and main session at {profile.train}.
          </p>
        </section>
      </div>
    </div>
  );
};
