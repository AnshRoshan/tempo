import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  BookOpen,
  CalendarDays,
  LineChart,
  LayoutGrid,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  User,
} from 'lucide-react';
import {
  activePlanDay,
  blankDayLog,
  buildScheduleIcs,
  clamp,
  cleanDayLog,
  computeDayPlan,
  defaultProfile,
  exportProfileToCsv,
  generateId,
  inPlanRange,
  isMeaningfulLog,
  loadLocalState,
  parseDate,
  saveLocalState,
  toDayKey,
  todayKey,
  triggerHaptic,
} from './lib/tempoLogic';
import {
  deleteCloudActivity,
  deleteCloudExercise,
  deleteCloudProfile,
  deleteCloudYearGoal,
  fetchCloudExtras,
  fetchCloudPlanner,
  fetchUserWorkspace,
  saveCloudActivity,
  saveCloudDayLog,
  saveCloudExercise,
  saveCloudPlannerDay,
  saveCloudProfile,
  saveCloudWellness,
  saveCloudYearGoal,
  saveUserPreferences,
  uploadProfileBundleToCloud,
  upsertUserAccount,
} from './lib/cloudClient';
import {
  blankWellness,
  loadExtrasStore,
  saveExtrasStore,
} from './lib/fitnessTools';
import type {
  ActivityRecord,
  DailyWellness,
  ExtrasStore,
  GoalTemplate,
  ImportedFitRow,
} from './lib/fitnessTools';
import {
  blankDailyPlanner,
  clamp2027Date,
  is2027Date,
  loadYearPlannerState,
  saveYearPlannerState,
} from './lib/yearPlanner';
import type {
  DailyPlannerData,
  YearGoal,
  YearPlannerState,
} from './lib/yearPlanner';
import { CLOUD_SYNC_ENABLED } from './lib/cloudClient';
import type {
  CustomExercise,
  DayLog,
  LocalStoreState,
  ScheduleSubTab,
  ThemeMode,
  TrackSubTab,
  TrainingProfile,
  UnitSystem,
  UserAccountInfo,
  ViewName,
} from './lib/tempoTypes';
import {
  createSnapshot,
  loadBackupSnapshots,
  saveBackupSnapshots,
  upsertRollingSnapshot,
  verifySnapshot,
} from './lib/backupStore';
import type { BackupSnapshot } from './lib/backupStore';
import { exportYearProfile, readYearProfile } from './lib/yearBackup';
import type { PlannerBackup } from './lib/yearBackup';
import { TempoMark } from './components/Brand';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  CustomExerciseModal,
  ImportPreviewModal,
  ModalShell,
  ProfileFormModal,
  ProfilesModal,
  SetLoggerModal,
} from './components/Modals';
import { PinLockScreen } from './components/PinLockModal';
import { GoogleGMark } from './components/GoogleGMark';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';
import { TodayView } from './components/TodayView';
import { ViewSkeleton } from './components/UiPrimitives';

const PlanView = lazy(() => import('./components/PlanView').then((m) => ({ default: m.PlanView })));
const TrackView = lazy(() => import('./components/TrackView').then((m) => ({ default: m.TrackView })));
const ProgressView = lazy(() => import('./components/ProgressView').then((m) => ({ default: m.ProgressView })));
const GuideView = lazy(() => import('./components/GuideView').then((m) => ({ default: m.GuideView })));
const ProfileView = lazy(() => import('./components/ProfileView').then((m) => ({ default: m.ProfileView })));

const NAV_ITEMS: Array<{ view: ViewName; desktopLabel: string; short: string; Icon: React.FC<{ className?: string }> }> = [
  { view: 'Today', desktopLabel: 'Today', short: 'Today', Icon: LayoutGrid },
  { view: '90-day plan', desktopLabel: '2027 Schedule', short: 'Plan', Icon: CalendarDays },
  { view: 'Track', desktopLabel: 'Track', short: 'Track', Icon: Activity },
  { view: 'Progress', desktopLabel: 'Progress', short: 'Stats', Icon: LineChart },
  { view: 'Field guide', desktopLabel: 'Field guide', short: 'Guide', Icon: BookOpen },
  { view: 'Profile', desktopLabel: 'Profile', short: 'Me', Icon: User },
];

function getInitialViewFromUrl(): ViewName {
  try {
    const param = new URLSearchParams(window.location.search).get('view');
    if (param && NAV_ITEMS.some((n) => n.view === param)) return param as ViewName;
  } catch {
    // Ignore
  }
  return '90-day plan';
}

function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function TempoApp() {
  const [session, setSession] = useState<UserAccountInfo | null | undefined>(CLOUD_SYNC_ENABLED ? undefined : null);
  useEffect(() => {
    if (!CLOUD_SYNC_ENABLED) return;
    let cancelled = false;
    let unsubscribe = () => {};
    void Promise.all([import('firebase/auth'), import('./lib/firebase')]).then(([{onAuthStateChanged}, {auth}]) => {
      if (cancelled) return;
      unsubscribe = onAuthStateChanged(auth, fbUser => {
        if (cancelled) return;
        setSession(fbUser ? {uid: fbUser.uid, displayName: fbUser.displayName || '', email: fbUser.email || '', photoURL: fbUser.photoURL || ''} : null);
      }, () => { if (!cancelled) setSession(null); });
    }).catch(() => { if (!cancelled) setSession(null); });
    return () => { cancelled = true; unsubscribe(); };
  }, []);
  if (session === undefined) return <main className="min-h-dvh grid place-items-center bg-[var(--bg)] text-[var(--ink)]" role="status">Opening Tempo workspace...</main>;
  // Remount on every identity change. Old async effects and dialogs cannot mutate the new account.
  return <TempoWorkspace key={session ? 'account:' + session.uid : 'guest'} user={session} />;
}

function TempoWorkspace({user}: {user: UserAccountInfo | null}) {
  const uid = user?.uid;
  const initialLocal = useMemo(() => loadLocalState(uid), [uid]);
  const [store, setStore] = useState<LocalStoreState>(initialLocal.state);
  const [extras, setExtras] = useState<ExtrasStore>(() => loadExtrasStore(uid));
  const [planner, setPlanner] = useState<YearPlannerState>(() => loadYearPlannerState(uid));
  const [backupSnapshots, setBackupSnapshots] = useState<BackupSnapshot[]>(() => loadBackupSnapshots(uid));
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [trackSubTab, setTrackSubTab] = useState<TrackSubTab>('gps');
  const [scheduleSubTab, setScheduleSubTab] = useState<ScheduleSubTab>('year');
  const [storageOk, setStorageOk] = useState(initialLocal.ok);
  const [storageMsg, setStorageMsg] = useState(initialLocal.error);

  const [view, setView] = useState<ViewName>(getInitialViewFromUrl);
  const [railCollapsed,setRailCollapsed]=useState(false);
  const [authReady, setAuthReady] = useState(!user);
  const [loadError, setLoadError] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [syncStatus, setSyncStatus] = useState('Local on this device');
  const [hasLocalToUpload, setHasLocalToUpload] = useState(false);

  const activeProfile = store.profiles[store.active] || Object.values(store.profiles)[0];
  const [picked, setPicked] = useState<string>(() => activePlanDay(activeProfile));
  const [plannerDate, setPlannerDate] = useState<string>(() => clamp2027Date(todayKey()));
  const [monthKey, setMonthKey] = useState<string>(() => `${activePlanDay(activeProfile).slice(0, 7)}-01`);

  const [toast, setToast] = useState('');
  const toastTimer = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Modal states
  const [showProfilesModal, setShowProfilesModal] = useState(false);
  const [profileFormState, setProfileFormState] = useState<{
    isNew: boolean;
    initial: TrainingProfile;
  } | null>(null);
  const [setModalState, setSetModalState] = useState<{
    exerciseKey: string;
    setIndex: number;
    name: string;
    range: string;
    perSide: boolean;
    maxCap: number;
  } | null>(null);
  const [exerciseModalState, setExerciseModalState] = useState<{
    initial: CustomExercise | null;
  } | null>(null);
  const [pendingImport, setPendingImport] = useState<TrainingProfile | null>(null);
  const [pendingYearImport, setPendingYearImport] = useState<PlannerBackup | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2600);
  }, []);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', store.theme === 'dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', store.theme === 'dark' ? '#161c27' : '#f2f5fa');
    }
  }, [store.theme]);

  // Persist local cache whenever store changes (when signed out OR as offline cache)
  useEffect(() => {
    if (!storageOk || !authReady) return;
    const ok = saveLocalState(store, uid);
    if (!ok) {
      setStorageOk(false);
      setStorageMsg('Browser storage is full or unavailable. Export a backup before closing.');
    }
  }, [store, storageOk, authReady, uid]);

  useEffect(() => {
    if (authReady) saveExtrasStore(extras, uid);
  }, [extras, authReady, uid]);

  useEffect(() => {
    if (authReady && !saveYearPlannerState(planner, uid)) setStorageMsg("Could not save planner data. Export a JSON backup before closing.");
  }, [planner, authReady, uid]);

  // Automated rolling daily snapshot (runs quietly once per day, keeps last 5)
  useEffect(() => {
    if (!authReady) return;
    const today = todayKey();
    const alreadySavedToday = backupSnapshots.some(
      (s) => s.dateKey === today && s.label.startsWith('Auto')
    );
    if (!alreadySavedToday) {
      const snap = createSnapshot(store, planner, 'Auto daily backup');
      const next = upsertRollingSnapshot(backupSnapshots, snap, true);
      setBackupSnapshots(next);
      saveBackupSnapshots(next, uid);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Initial Firestore connectivity probe
  useEffect(() => {
    if (CLOUD_SYNC_ENABLED) void import('./lib/firebase').then(m => m.testFirestoreConnection());
  }, []);

  // Load only the authenticated account. Never expose guest or another account's state.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setSyncStatus('Opening cloud workspace');
    void (async () => {
      try {
        await upsertUserAccount(user, store.theme);
        if (cancelled) return;
        const cloud = await fetchUserWorkspace(user.uid);
        if (cancelled) return;
        if (Object.keys(cloud.profiles).length === 0) {
          const seed = defaultProfile({ id: generateId('p'), name: 'My 90-day plan', start: todayKey() });
          await uploadProfileBundleToCloud(user.uid, seed);
          if (cancelled) return;
          await saveUserPreferences(user.uid, {activeProfileId: seed.id});
          cloud.profiles[seed.id] = seed;
          cloud.activeProfileId = seed.id;
        }
        const nextActive = cloud.activeProfileId && cloud.profiles[cloud.activeProfileId]
          ? cloud.activeProfileId : Object.keys(cloud.profiles)[0];
        const payloads = await Promise.all(Object.keys(cloud.profiles).map(async id =>
          [id, await fetchCloudExtras(user.uid, id), await fetchCloudPlanner(user.uid, id)] as const));
        if (cancelled) return;
        if (Object.values(initialLocal.state.profiles).some(p => Object.values(p.logs).some(isMeaningfulLog)) ||
          Object.values(planner.daysByProfile).some(days=>Object.keys(days).length > 0) ||
          Object.values(planner.goalsByProfile).some(goals=>goals.length > 0)) {
          const copies = upsertRollingSnapshot(loadBackupSnapshots(uid), createSnapshot(initialLocal.state, planner, 'Device copy before cloud refresh'), false);
          saveBackupSnapshots(copies, uid);
          setBackupSnapshots(copies);
        }
        setStore({version: 2, active: nextActive, theme: cloud.theme || store.theme, profiles: cloud.profiles});
        setExtras(prev => ({...prev,
          wellnessByProfile: Object.fromEntries(payloads.map(([id, ex]) => [id, ex.wellness])),
          activitiesByProfile: Object.fromEntries(payloads.map(([id, ex]) => [id, ex.activities])),
        }));
        setPlanner(prev => ({...prev,
          daysByProfile: Object.fromEntries(payloads.map(([id,, pl]) => [id, pl.days])),
          goalsByProfile: Object.fromEntries(payloads.map(([id,, pl]) => [id, pl.goals])),
        }));
        const nextDay = activePlanDay(cloud.profiles[nextActive]);
        setPicked(nextDay);
        setMonthKey(nextDay.slice(0, 7) + '-01');
        const guest = loadLocalState().state;
        const guestPlanner = loadYearPlannerState();
        setHasLocalToUpload(Object.values(guest.profiles).some(p =>
          Object.values(p.logs).some(isMeaningfulLog) ||
          Object.keys(guestPlanner.daysByProfile[p.id] || {}).length > 0 ||
          (guestPlanner.goalsByProfile[p.id] || []).length > 0));
        setSyncStatus('Synced to cloud');
        setAuthReady(true);
      } catch {
        if (cancelled) return;
        setLoadError(true);
        setSyncStatus('Cloud unavailable');
      }
    })();
    return () => { cancelled = true; };
    // This workspace is keyed by authenticated UID, not by transient profile or theme state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSignIn = async () => {
    if (!CLOUD_SYNC_ENABLED) { showToast('Cloud sync is not enabled on this build'); return; }
    setAuthLoading(true);
    setAuthError('');
    try {
      const [{signInWithPopup},{auth,googleProvider}] = await Promise.all([import('firebase/auth'),import('./lib/firebase')]);
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in with Google');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-blocked') {
        setAuthError('Pop-up blocked by browser. Allow pop-ups for this site and tap Sign in again.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `This domain (${window.location.hostname}) must be added to Firebase Authorized Domains in Firebase Console → Authentication.`
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Network error while connecting to Google. Check your connection and retry.');
      } else if (code !== 'auth/popup-closed-by-user') {
        setAuthError('Sign-in was interrupted or blocked. Please allow pop-ups and try again.');
      }
      if (code !== 'auth/popup-closed-by-user') {
        showToast('Google Sign-In did not complete');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSyncNow = async () => {
    if (!user) return;
    if (!window.confirm('Reload the latest cloud data? Export a backup first if you have unsynced changes.')) return;
    setSyncStatus('Syncing');
    try {
      const cloud = await fetchUserWorkspace(user.uid);
      const ids = Object.keys(cloud.profiles);
      if (!ids.length) throw new Error('Empty workspace');
      const payloads = await Promise.all(ids.map(async id =>
        [id, await fetchCloudExtras(user.uid, id), await fetchCloudPlanner(user.uid, id)] as const));
      const active = cloud.profiles[store.active] ? store.active : ids[0];
      setStore(prev => ({...prev, profiles:cloud.profiles, active}));
      setExtras(prev => ({...prev, wellnessByProfile:Object.fromEntries(payloads.map(([id,x])=>[id,x.wellness])), activitiesByProfile:Object.fromEntries(payloads.map(([id,x])=>[id,x.activities]))}));
      setPlanner(prev => ({...prev, daysByProfile:Object.fromEntries(payloads.map(([id,,x])=>[id,x.days])), goalsByProfile:Object.fromEntries(payloads.map(([id,,x])=>[id,x.goals]))}));
      setSyncStatus('Synced to cloud');
      showToast('Cloud data synced');
    } catch {
      setSyncStatus('Cloud unavailable; local account copy retained');
      showToast('Could not reach cloud right now');
    }
  };

  const handleSignOut = async () => {
    try {
      const [{signOut},{auth}] = await Promise.all([import('firebase/auth'),import('./lib/firebase')]);
      await signOut(auth);
    } catch {
      showToast('Sign-out did not complete. Try again.');
    }
  };

  const handleUploadLocalToCloud = async () => {
    if (!user || !window.confirm('Copy guest workouts, planner entries and resolutions from this browser into your signed-in account? Only do this on a device you own.')) return;
    try {
      setSyncStatus('Uploading…');
      const local = loadLocalState().state;
      const guestPlanner = loadYearPlannerState();
      const newProfiles: Record<string, TrainingProfile> = { ...store.profiles };
      let lastId = store.active;
      for (const lp of Object.values(local.profiles)) {
        const days = guestPlanner.daysByProfile[lp.id] || {};
        const goals = guestPlanner.goalsByProfile[lp.id] || [];
        if (!Object.values(lp.logs).some(isMeaningfulLog) && !Object.keys(days).length && !goals.length) continue;
        const copyId = generateId('imp');
        const copy: TrainingProfile = { ...lp, id: copyId, name: `${lp.name} (local)` };
        await uploadProfileBundleToCloud(user.uid, copy);
        for (const day of Object.values(days)) await saveCloudPlannerDay(user.uid, copyId, day);
        for (const goal of goals) await saveCloudYearGoal(user.uid, copyId, goal);
        setPlanner(prev => ({...prev, daysByProfile:{...prev.daysByProfile,[copyId]:days}, goalsByProfile:{...prev.goalsByProfile,[copyId]:goals}}));
        newProfiles[copyId] = copy;
        lastId = copyId;
      }
      await saveUserPreferences(user.uid, { activeProfileId: lastId });
      setStore((s) => ({ ...s, active: lastId, profiles: newProfiles }));
      setHasLocalToUpload(false);
      setSyncStatus('Synced to cloud');
      showToast('Local journal uploaded to your Google account');
    } catch {
      setSyncStatus('Upload failed');
      showToast('Could not upload local data right now');
    }
  };

  const dayPlan = useMemo(() => computeDayPlan(picked, activeProfile), [picked, activeProfile]);
  const currentLog = activeProfile.logs[picked] || blankDayLog();
  const profileWellnessMap = extras.wellnessByProfile[activeProfile.id] || {};
  const currentWellness: DailyWellness =
    profileWellnessMap[picked] || blankWellness(picked, extras.waterGoalMl);
  const profileActivities = extras.activitiesByProfile[activeProfile.id] || [];
  const profilePlannerDays = planner.daysByProfile[activeProfile.id] || {};
  const todayPlannerDay: DailyPlannerData =
    profilePlannerDays[picked] || blankDailyPlanner(picked);
  const selectedPlannerDay: DailyPlannerData =
    profilePlannerDays[plannerDate] || blankDailyPlanner(plannerDate);
  const profileYearGoals: YearGoal[] = useMemo(
    () => planner.goalsByProfile[activeProfile.id] ?? [],
    [planner.goalsByProfile, activeProfile.id]
  );

  const updatePlannerDay = useCallback(
    (
      dateKey: string,
      updater: (prev: DailyPlannerData) => DailyPlannerData,
      msg?: string
    ) => {
      const pMap = planner.daysByProfile[activeProfile.id] || {};
      const next: DailyPlannerData = {...updater(pMap[dateKey] || blankDailyPlanner(dateKey)), dateKey};
      setPlanner(prev => ({...prev, daysByProfile:{...prev.daysByProfile,
        [activeProfile.id]:{...(prev.daysByProfile[activeProfile.id] || {}),[dateKey]:next}}}));
      if (user) saveCloudPlannerDay(user.uid, activeProfile.id, next).catch(()=>setSyncStatus('Saved on this device; cloud write failed'));
      if (msg) showToast(msg);
    },
    [activeProfile.id, user, showToast, planner.daysByProfile]
  );

  const handleSaveYearGoal = (goal: YearGoal) => {
    setPlanner((prev) => {
      const list = prev.goalsByProfile[activeProfile.id] || [];
      const exists = list.some((g) => g.id === goal.id);
      const nextList = exists ? list.map((g) => (g.id === goal.id ? goal : g)) : [goal, ...list];
      return {
        ...prev,
        goalsByProfile: { ...prev.goalsByProfile, [activeProfile.id]: nextList },
      };
    });
    if (user) {
      saveCloudYearGoal(user.uid, activeProfile.id, goal).catch(() => setSyncStatus('Goal saved locally; cloud sync failed'));
    }
  };

  const handleDeleteYearGoal = (goalId: string) => {
    setPlanner((prev) => ({
      ...prev,
      goalsByProfile: {
        ...prev.goalsByProfile,
        [activeProfile.id]: (prev.goalsByProfile[activeProfile.id] || []).filter((g) => g.id !== goalId),
      },
    }));
    if (user) {
      deleteCloudYearGoal(user.uid, activeProfile.id, goalId).catch(() => setSyncStatus('Cloud deletion failed; review before syncing'));
    }
    showToast('Goal removed');
  };

  const updateWellness = (updater: (prev: DailyWellness) => DailyWellness, msg?: string) => {
    const base = profileWellnessMap[picked] || blankWellness(picked, extras.waterGoalMl);
    const next = { ...updater(base), dateKey: picked, waterGoalMl: extras.waterGoalMl };
    setExtras((prev) => ({
      ...prev,
      wellnessByProfile: {
        ...prev.wellnessByProfile,
        [activeProfile.id]: {
          ...(prev.wellnessByProfile[activeProfile.id] || {}),
          [picked]: next,
        },
      },
    }));
    if (user) {
      saveCloudWellness(user.uid, activeProfile.id, next).catch(() => setSyncStatus('Saved on this device; cloud write failed'));
    }
    if (msg) showToast(msg);
  };

  const handleSaveActivity = (act: ActivityRecord) => {
    setExtras((prev) => ({
      ...prev,
      activitiesByProfile: {
        ...prev.activitiesByProfile,
        [activeProfile.id]: [act, ...(prev.activitiesByProfile[activeProfile.id] || [])].slice(0, 120),
      },
    }));
    const mins = Math.max(1, Math.round(act.durationSec / 60));
    updateDayLog((prev) => ({
      ...prev,
      walk: String((Number(prev.walk) || 0) + mins),
      status: prev.status || 'Complete',
    }));
    if (user) {
      saveCloudActivity(user.uid, activeProfile.id, act).catch(() => setSyncStatus('Saved on this device; cloud write failed'));
    }
  };

  const handleDeleteActivity = (id: string) => {
    setExtras((prev) => ({
      ...prev,
      activitiesByProfile: {
        ...prev.activitiesByProfile,
        [activeProfile.id]: (prev.activitiesByProfile[activeProfile.id] || []).filter((a) => a.id !== id),
      },
    }));
    if (user) {
      deleteCloudActivity(user.uid, activeProfile.id, id).catch(() => setSyncStatus('Saved on this device; cloud write failed'));
    }
    showToast('Activity removed');
  };

  const handleImportFitRows = (rows: ImportedFitRow[]) => {
    setExtras((prev) => {
      const wMap = { ...(prev.wellnessByProfile[activeProfile.id] || {}) };
      for (const r of rows) {
        const cur = wMap[r.dateKey] || blankWellness(r.dateKey, prev.waterGoalMl);
        wMap[r.dateKey] = { ...cur, steps: Math.max(cur.steps, r.steps) };
        if (user) {
          saveCloudWellness(user.uid, activeProfile.id, wMap[r.dateKey]).catch(() => setSyncStatus('Saved on this device; cloud write failed'));
        }
      }
      return {
        ...prev,
        wellnessByProfile: { ...prev.wellnessByProfile, [activeProfile.id]: wMap },
      };
    });
    setStore((prev) => {
      const prof = prev.profiles[activeProfile.id];
      const nextLogs = { ...prof.logs };
      for (const r of rows) {
        const cur = nextLogs[r.dateKey] || blankDayLog();
        if (r.activeMinutes > 0 && !cur.walk) {
          nextLogs[r.dateKey] = { ...cur, walk: String(r.activeMinutes), status: cur.status || 'Complete' };
        }
      }
      return { ...prev, profiles: { ...prev.profiles, [activeProfile.id]: { ...prof, logs: nextLogs } } };
    });
  };

  const handleApplyTemplate = async (tpl: GoalTemplate) => {
    const newId = generateId('tpl');
    const exercises: CustomExercise[] = tpl.exercises.map((e) => ({ ...e, id: generateId('ex') }));
    const created = defaultProfile({
      id: newId,
      name: tpl.title.slice(0, 42),
      start: todayKey(),
      goal: tpl.goal,
      level: tpl.level,
      routine: tpl.routine,
      pair: tpl.pair,
      walking: tpl.walking,
      third: tpl.third,
      safety: 'none',
      habits: tpl.habits,
      customExercises: exercises,
    });
    setStore((prev) => ({
      ...prev,
      active: newId,
      profiles: { ...prev.profiles, [newId]: created },
    }));
    const nextDay = activePlanDay(created);
    setPicked(nextDay);
    setMonthKey(`${nextDay.slice(0, 7)}-01`);
    setView('Today');
    window.scrollTo(0, 0);
    if (user) {
      try {
        await uploadProfileBundleToCloud(user.uid, created);
        await saveUserPreferences(user.uid, { activeProfileId: newId });
      } catch {
        setSyncStatus('Saved on this device; cloud write failed');
      }
    }
    showToast(`Started “${tpl.title}” dashboard`);
  };

  const handleUpdateGoals = (goals: {
    units: UnitSystem;
    stepGoal: number;
    waterGoalMl: number;
    calorieGoal: number;
    proteinGoal: number;
  }) => {
    setExtras((prev) => ({ ...prev, ...goals }));
  };

  const selectDay = (dayKey: string) => {
    if (!inPlanRange(dayKey, activeProfile)) return;
    setPicked(dayKey);
    setMonthKey(`${dayKey.slice(0, 7)}-01`);
  };

  const changeMonth = (delta: number) => {
    const d = parseDate(monthKey);
    d.setMonth(d.getMonth() + delta);
    setMonthKey(toDayKey(d));
  };

  const updateDayLogAtDate = (dateKey: string, updater: (prev: DayLog) => DayLog, toastMsg?: string) => {
    const prevLog = activeProfile.logs[dateKey] || blankDayLog();
    const extraKeys = activeProfile.customExercises.map((e) => e.id);
    const updated = cleanDayLog(updater(prevLog), activeProfile.habits, extraKeys);

    setStore((prev) => ({
      ...prev,
      profiles: {
        ...prev.profiles,
        [activeProfile.id]: {
          ...prev.profiles[activeProfile.id],
          logs: {
            ...prev.profiles[activeProfile.id].logs,
            [dateKey]: updated,
          },
        },
      },
    }));

    if (user) {
      setSyncStatus('Saving…');
      saveCloudDayLog(user.uid, activeProfile, dateKey, updated)
        .then(() => setSyncStatus('Synced to cloud'))
        .catch(() => setSyncStatus('Saved locally · retry pending'));
    }
    if (toastMsg) showToast(toastMsg);
  };

  const updateDayLog = (updater: (prev: DayLog) => DayLog, toastMsg?: string) =>
    updateDayLogAtDate(picked, updater, toastMsg);

  const handleToggleYearHabit = (date: string, habit: string, checked: boolean) => {
    if (!is2027Date(date) || date > todayKey() || !activeProfile.habits.includes(habit)) return;
    updateDayLogAtDate(date, prev => ({...prev, habits: {...prev.habits, [habit]: checked}}), 'Habit saved');
  };

  const handleSaveSet = (reps: number, openNext = false) => {
    if (!setModalState) return;
    const { exerciseKey, setIndex } = setModalState;
    triggerHaptic(14);
    updateDayLog((prev) => {
      const nextSets = { ...prev.sets };
      const arr = [...(nextSets[exerciseKey] || [])];
      while (arr.length <= setIndex) arr.push(0);
      arr[setIndex] = reps;
      while (arr.length && arr[arr.length - 1] === 0) arr.pop();
      if (arr.length) nextSets[exerciseKey] = arr;
      else delete nextSets[exerciseKey];
      return { ...prev, sets: nextSets };
    }, openNext ? undefined : reps > 0 ? 'Set saved' : 'Set cleared');

    if (openNext) {
      setSetModalState({ ...setModalState, setIndex: setIndex + 1 });
    } else {
      setSetModalState(null);
    }
  };

  const handleToggleTheme = () => {
    const next: ThemeMode = store.theme === 'light' ? 'dark' : 'light';
    setStore((prev) => ({ ...prev, theme: next }));
    if (user) {
      saveUserPreferences(user.uid, { theme: next }).catch(() => setSyncStatus('Saved on this device; cloud write failed'));
    }
  };

  const handleSelectProfile = (id: string) => {
    if (!store.profiles[id]) return;
    const nextDay = activePlanDay(store.profiles[id]);
    setStore((prev) => ({ ...prev, active: id }));
    setPicked(nextDay);
    setMonthKey(`${nextDay.slice(0, 7)}-01`);
    setView('Today');
    setShowProfilesModal(false);
    window.scrollTo(0, 0);
    if (user) {
      saveUserPreferences(user.uid, { activeProfileId: id }).catch(() => setSyncStatus('Saved on this device; cloud write failed'));
    }
  };

  const handleSaveProfileForm = async (draft: TrainingProfile) => {
    const isNew = profileFormState?.isNew ?? false;
    const finalProfile: TrainingProfile = isNew
      ? { ...draft, id: generateId('p'), logs: {}, customExercises: [] }
      : { ...draft, id: activeProfile.id, logs: activeProfile.logs, customExercises: activeProfile.customExercises };

    setStore((prev) => ({
      ...prev,
      active: finalProfile.id,
      profiles: {
        ...prev.profiles,
        [finalProfile.id]: finalProfile,
      },
    }));
    const nextDay = inPlanRange(picked, finalProfile) && !isNew ? picked : activePlanDay(finalProfile);
    setPicked(nextDay);
    setMonthKey(`${nextDay.slice(0, 7)}-01`);
    setProfileFormState(null);
    if (isNew) {
      setView('Today');
      window.scrollTo(0, 0);
    }

    if (user) {
      try {
        setSyncStatus('Saving…');
        await saveCloudProfile(user.uid, finalProfile, isNew);
        if (isNew) await saveUserPreferences(user.uid, { activeProfileId: finalProfile.id });
        setSyncStatus('Synced to cloud');
      } catch {
        setSyncStatus('Saved locally · retry pending');
      }
    }
    showToast(isNew ? 'New dashboard ready' : 'Profile updated');
  };

  const handleDeleteProfile = async (id: string) => {
    const ids = Object.keys(store.profiles);
    if (ids.length <= 1) return;
    const remaining = { ...store.profiles };
    delete remaining[id];
    const nextActive = store.active === id ? Object.keys(remaining)[0] : store.active;
    setStore((prev) => ({ ...prev, active: nextActive, profiles: remaining }));
    const nextDay = activePlanDay(remaining[nextActive]);
    setPicked(nextDay);
    setMonthKey(`${nextDay.slice(0, 7)}-01`);
    if (user) {
      try {
        await deleteCloudProfile(user.uid, id);
        await saveUserPreferences(user.uid, { activeProfileId: nextActive });
      } catch {
        setSyncStatus('Cloud deletion failed; verify before syncing');
      }
    }
    showToast('Dashboard removed');
  };

  const handleSaveCustomExercise = async (ex: CustomExercise, isCreate: boolean) => {
    const currentList = activeProfile.customExercises;
    const nextList = isCreate
      ? [...currentList, ex]
      : currentList.map((item) => (item.id === ex.id ? ex : item));
    setStore((prev) => ({
      ...prev,
      profiles: {
        ...prev.profiles,
        [activeProfile.id]: {
          ...prev.profiles[activeProfile.id],
          customExercises: nextList,
        },
      },
    }));
    setExerciseModalState(null);
    if (user) {
      saveCloudExercise(user.uid, activeProfile.id, ex, isCreate).catch(() => setSyncStatus('Saved on this device; cloud write failed'));
    }
    showToast(isCreate ? 'Custom exercise added' : 'Exercise updated');
  };

  const handleDeleteCustomExercise = async (exId: string) => {
    setStore((prev) => ({
      ...prev,
      profiles: {
        ...prev.profiles,
        [activeProfile.id]: {
          ...prev.profiles[activeProfile.id],
          customExercises: prev.profiles[activeProfile.id].customExercises.filter((e) => e.id !== exId),
        },
      },
    }));
    if (user) {
      deleteCloudExercise(user.uid, activeProfile.id, exId).catch(() => setSyncStatus('Saved on this device; cloud write failed'));
    }
    showToast('Exercise removed');
  };

  const handleExportJson = () => {
    const json = JSON.stringify(exportYearProfile(activeProfile, profilePlannerDays, profileYearGoals));
    downloadFile(json, `tempo-profile-${todayKey()}.json`, 'application/json');
    showToast('JSON backup downloaded');
  };

  const handleExportCsv = () => {
    const csv = exportProfileToCsv(activeProfile);
    downloadFile(csv, `tempo-journal-${todayKey()}.csv`, 'text/csv;charset=utf-8');
    showToast('CSV export downloaded');
  };

  const handleExportIcs = () => {
    const ics = buildScheduleIcs(activeProfile);
    downloadFile(ics, `tempo-reminders-${todayKey()}.ics`, 'text/calendar;charset=utf-8');
    showToast('Calendar reminders downloaded (.ics)');
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 5_000_000) throw new Error('Choose a JSON backup under 5 MB.');
      const parsed = JSON.parse(await file.text());
      const validated = readYearProfile(parsed);
      setPendingYearImport(validated.planner);
      setPendingImport(validated.profile);
    } catch (err) {
      setImportError(
        err instanceof SyntaxError ? 'This is not a valid JSON file.' : (err as Error).message
      );
    }
  };

  const handleCreateSnapshot = () => {
    const snap = createSnapshot(store, planner, `Manual snapshot (${todayKey()})`);
    const next = upsertRollingSnapshot(backupSnapshots, snap, false);
    setBackupSnapshots(next);
    saveBackupSnapshots(next, uid);
    showToast('Backup snapshot saved');
  };

  const handleRestoreSnapshot = (snap: BackupSnapshot) => {
    if (!verifySnapshot(snap)) {
      showToast('Snapshot integrity check failed — restore cancelled');
      return;
    }
    setStore(snap.payload.store);
    setPlanner(snap.payload.planner);
    const restoredActive =
      snap.payload.store.profiles[snap.payload.store.active] ||
      Object.values(snap.payload.store.profiles)[0];
    if (restoredActive) {
      const nextDay = activePlanDay(restoredActive);
      setPicked(nextDay);
      setMonthKey(`${nextDay.slice(0, 7)}-01`);
    }
    showToast(`Restored snapshot from ${snap.dateKey}`);
  };

  const handleVerifySnapshot = async (snap: BackupSnapshot) => {
    if (!verifySnapshot(snap)) {
      showToast('Checksum mismatch — backup may be corrupted');
      return;
    }
    if (import.meta.env.VITE_ENABLE_SERVER_API !== 'true') {
      showToast('Local backup checksum verified');
      return;
    }
    try {
      const res = await fetch('/api/backups/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': `verify-${snap.id}`,
        },
        body: JSON.stringify({
          checksum: snap.checksum,
          sizeBytes: snap.sizeBytes,
          profileCount: snap.profileCount,
        }),
      });
      if (!res.ok) throw new Error('Verify failed');
      showToast(`Backup verified (#${snap.checksum.slice(0, 6)})`);
    } catch {
      showToast(`Local checksum verified (#${snap.checksum.slice(0, 6)})`);
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) return;
    const imported = pendingImport;
    const importedPlanner = pendingYearImport;
    setPendingImport(null);
    setPendingYearImport(null);
    if (importedPlanner) setPlanner(prev => ({...prev, daysByProfile:{...prev.daysByProfile,[imported.id]:importedPlanner.days}, goalsByProfile:{...prev.goalsByProfile,[imported.id]:importedPlanner.goals}}));
    setStore((prev) => ({
      ...prev,
      active: imported.id,
      profiles: { ...prev.profiles, [imported.id]: imported },
    }));
    const nextDay = activePlanDay(imported);
    setPicked(nextDay);
    setMonthKey(`${nextDay.slice(0, 7)}-01`);
    setScheduleSubTab('year');
    setView('90-day plan');
    if (user) {
      try {
        await uploadProfileBundleToCloud(user.uid, imported);
        if (importedPlanner) {
          for (const d of Object.values(importedPlanner.days)) await saveCloudPlannerDay(user.uid, imported.id, d);
          for (const g of importedPlanner.goals) await saveCloudYearGoal(user.uid, imported.id, g);
        }
        await saveUserPreferences(user.uid, { activeProfileId: imported.id });
      } catch {
        setSyncStatus('Saved on this device; cloud write failed');
      }
    }
    showToast('Backup imported as a new dashboard');
  };

  if (!authReady) {
    return <main className="min-h-dvh grid place-items-center bg-[var(--bg)] text-[var(--ink)] p-6">
      <section className="max-w-md bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 space-y-4">
        <h1 className="text-xl font-bold">{loadError ? 'Cloud workspace unavailable' : 'Opening your private workspace'}</h1>
        <p role="status" className="text-sm text-[var(--sub)]">{loadError ? 'Your guest workspace was not changed. Retry when connected, or sign out to continue locally.' : 'Loading your calendar and profiles securely.'}</p>
        {loadError && <><button className="px-4 py-2 rounded-xl border" onClick={() => window.location.reload()}>Retry</button> <button className="px-4 py-2 rounded-xl border" onClick={handleSignOut}>Sign out</button></>}
      </section>
    </main>;
  }

  if (extras.pinHash && extras.pinSalt && !pinUnlocked) {
    return (
      <PinLockScreen
        expectedHash={extras.pinHash}
        salt={extras.pinSalt}
        onUnlock={() => setPinUnlocked(true)}
      />
    );
  }

  return (
    <div className="tempo-shell" data-rail={railCollapsed?'collapsed':'expanded'}>
      <a
        href="#main"
        className="fixed left-2 -top-20 focus:top-2 z-50 rounded-lg bg-[var(--card)] px-3 py-2 text-sm font-semibold shadow-lg"
      >
        Skip to journal
      </a>

      {/* Desktop Left Navigation Rail — married to active theme */}
      <aside className="tempo-sidebar hidden md:flex flex-col sticky top-0 h-dvh bg-[var(--nav)] text-[var(--nav-ink)] border-r border-[var(--line)] overflow-y-auto no-print">
        <div className="tempo-brand-row">
          <TempoMark />
          <span className="tempo-nav-label font-display text-[21px] font-extrabold tracking-[-0.03em] text-[var(--nav-ink)]">
            Tempo
          </span>
          <button type="button" className="tempo-rail-toggle" onClick={()=>setRailCollapsed(v=>!v)} aria-label={railCollapsed?'Expand sidebar':'Collapse sidebar'} title={railCollapsed?'Expand sidebar':'Collapse sidebar'}>{railCollapsed?<PanelLeftOpen size={19}/>:<PanelLeftClose size={19}/>}</button>
        </div>

        <p className="tempo-sidebar-caption">
          Your 2027 workspace
        </p>

        <nav className="tempo-nav-group flex flex-col gap-1" aria-label="Main navigation">
          {NAV_ITEMS.map(({ view: v, desktopLabel, Icon }) => {
            const active = view === v;
            return (
              <button
                key={v}
                type="button"
                onClick={() => {
                  setView(v);
                  window.scrollTo(0, 0);
                }}
                aria-current={active ? 'page' : undefined}
                aria-label={desktopLabel}
                title={railCollapsed?desktopLabel:undefined}
                className="tempo-nav-item"
              >
                <span className="tempo-nav-icon"><Icon className="w-[19px] h-[19px] shrink-0" /></span>
                <span className="tempo-nav-label">{desktopLabel}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-auto pt-6">
          <div className="border-t border-[var(--line)] mb-3 mx-1" />
          <button
            type="button"
            onClick={() => setShowProfilesModal(true)}
            aria-label="Switch dashboard profile"
            className="tempo-profile-button w-full flex items-center gap-2.5 px-2 py-2 rounded-xl hover:bg-[var(--nav-hover)] transition text-left"
          >
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={activeProfile.name}
                width={36}
                height={36}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover shrink-0 border border-[var(--line)]"
              />
            ) : (
              <span className="w-9 h-9 rounded-full bg-[var(--pale)] text-[var(--blue)] font-bold grid place-items-center shrink-0">
                {activeProfile.name.charAt(0).toUpperCase()}
              </span>
            )}
            <span className="tempo-profile-text min-w-0 flex-1">
              <span className="block text-[13px] font-semibold truncate text-[var(--nav-ink)]">
                {activeProfile.name}
              </span>
              <span className="block text-[11px] text-[var(--nav-sub)] truncate">
                {user ? 'Google account' : 'Local profile'}
              </span>
            </span>
            <ArrowLeftRight className="tempo-profile-arrow w-4 h-4 text-[var(--nav-sub)] shrink-0" />
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="min-w-0 flex flex-col">
        {/* Top Bar (compact <=56px on mobile for 15% sticky cap) */}
        <header className="tempo-topbar sticky top-0 z-30 h-[56px] md:h-[61px] flex items-center justify-between gap-3 px-4 md:px-7 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="md:hidden">
              <TempoMark className="w-7 h-7" />
            </span>
            <span className="md:hidden font-display font-extrabold text-[17px] tracking-[-0.04em] whitespace-nowrap">
              Tempo
            </span>

            <span className="hidden md:inline text-[15px] font-bold whitespace-nowrap">
              {NAV_ITEMS.find((n) => n.view === view)?.desktopLabel || view}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="tempo-header-status hidden lg:inline-flex text-[12px] font-medium text-[var(--sub)] mr-1 whitespace-nowrap"><i aria-hidden="true"/>{syncStatus}</span>
            <PWAInstallButton variant="compact" onToast={showToast} />
            {CLOUD_SYNC_ENABLED && !user && <button type="button" aria-label="Open Google sign-in" onClick={()=>setView('Profile')} className="inline-flex items-center gap-1.5 h-9 px-2 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--tint)] text-[12px] font-semibold">
              <GoogleGMark className="w-4 h-4"/><span className="hidden sm:inline">Sign in</span>
            </button>}
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={`Switch to ${store.theme === 'light' ? 'dark' : 'light'} mode`}
              className="w-9 h-9 rounded-lg border border-[var(--line)] bg-[var(--card)] grid place-items-center hover:bg-[var(--tint)] transition"
            >
              {store.theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setShowProfilesModal(true)}
              aria-label="Manage dashboards"
              className="w-9 h-9 rounded-lg border border-[var(--line)] bg-[var(--card)] grid place-items-center hover:bg-[var(--tint)] transition"
            >
              <User className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <main
          id="main"
          tabIndex={-1}
          data-view={view} className="tempo-main flex-1 outline-none"
        >
          {(!storageOk || storageMsg) && (
            <div className="mb-4 rounded-xl border border-[var(--warn)]/40 bg-[var(--warn-bg)] px-4 py-3 text-[13px] text-[var(--warn)]">
              {storageMsg}
            </div>
          )}

          {user && /failed|unavailable|retry pending/i.test(syncStatus) && <div role="status" className="mb-3 rounded-xl border border-[var(--warn)]/40 bg-[var(--warn-bg)] px-4 py-3 text-sm text-[var(--warn)]">{syncStatus}. Export a backup before refreshing.</div>}

          {CLOUD_SYNC_ENABLED && authReady && !user && view === 'Today' && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 shadow-[var(--shadow)]">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[var(--ink)] leading-snug">
                  Optional Google account sync (preview)
                </p>
                <p className="text-[12px] text-[var(--sub)] leading-snug mt-0.5">
                  Sign in to store your calendar, workouts, GPS routes, meals and goals in your Google-linked Firebase account. Guest data stays on this device unless you choose to upload it.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSignIn}
                disabled={authLoading}
                className="inline-flex items-center justify-center gap-2 min-h-[38px] px-3.5 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] text-[12.5px] font-semibold hover:bg-[var(--tint)] disabled:opacity-60 transition whitespace-nowrap shrink-0"
              >
                <GoogleGMark className="w-4 h-4" />
                {authLoading ? 'Connecting…' : 'Sign in with Google'}
              </button>
              {authError && (
                <p className="w-full text-[12px] text-[var(--warn)]">{authError}</p>
              )}
            </div>
          )}

          <div key={view} className="animate-view-in">
            <Suspense fallback={<ViewSkeleton />}>
              {view === 'Today' && (
                <TodayView
                  profile={activeProfile}
                  picked={picked}
                  monthKey={monthKey}
                  dayPlan={dayPlan}
                  log={currentLog}
                  onSelectDay={selectDay}
                  onChangeMonth={changeMonth}
                  onOpenSetDialog={(exerciseKey, setIndex, name, range, perSide, maxCap) =>
                    setSetModalState({ exerciseKey, setIndex, name, range, perSide, maxCap })
                  }
                  onSaveCheckin={(updated) => {
                    triggerHaptic(12);
                    updateDayLog((prev) => ({ ...prev, ...updated }), 'Check-in saved');
                  }}
                  onAdjustBreaks={(delta) => {
                    triggerHaptic(10);
                    updateDayLog(
                      (prev) => ({ ...prev, breaks: clamp((prev.breaks || 0) + delta, 0, 60) }),
                      'Desk breaks updated'
                    );
                  }}
                  onToggleHabit={(habit, checked) => {
                    triggerHaptic(10);
                    updateDayLog(
                      (prev) => ({ ...prev, habits: { ...prev.habits, [habit]: checked } }),
                      'Habit updated'
                    );
                  }}
                  onEditProfile={() => setProfileFormState({ isNew: false, initial: activeProfile })}
                  onOpenCustomExercise={() => setExerciseModalState({ initial: null })}
                  wellness={currentWellness}
                  stepGoal={extras.stepGoal}
                  calorieGoal={extras.calorieGoal}
                  onQuickAddWater={(ml) =>
                    updateWellness(
                      (prev) => ({ ...prev, waterMl: Math.min(15000, prev.waterMl + ml) }),
                      `+${ml} ml water`
                    )
                  }
                  onOpenTrackTab={(tab) => {
                    setTrackSubTab(tab);
                    setView('Track');
                    window.scrollTo(0, 0);
                  }}
                  plannerDay={todayPlannerDay}
                  onTogglePlannerTask={(taskId) => {
                    triggerHaptic(10);
                    updatePlannerDay(picked, (prev) => ({
                      ...prev,
                      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)),
                    }));
                  }}
                  onOpenScheduleTab={(tab) => {
                    setPlannerDate(picked);
                    setScheduleSubTab(tab);
                    setView('90-day plan');
                    window.scrollTo(0, 0);
                  }}
                />
              )}

              {view === '90-day plan' && (
                <PlanView
                  profile={activeProfile}
                  picked={picked}
                  monthKey={monthKey}
                  dayPlan={dayPlan}
                  subTab={scheduleSubTab}
                  onChangeSubTab={setScheduleSubTab}
                  plannerDate={plannerDate}
                  onChangePlannerDate={setPlannerDate}
                  plannerDay={selectedPlannerDay}
                  plannerDaysMap={profilePlannerDays}
                  yearGoals={profileYearGoals}
                  onUpdatePlannerDay={updatePlannerDay}
                  onSaveGoal={handleSaveYearGoal}
                  onToggleYearHabit={handleToggleYearHabit}
                  onDeleteGoal={handleDeleteYearGoal}
                  onDownloadIcs={(content, filename) =>
                    downloadFile(content, filename, 'text/calendar;charset=utf-8')
                  }
                  onToast={showToast}
                  onSelectDay={selectDay}
                  onOpenDayInToday={(k) => {
                    selectDay(k);
                    setView('Today');
                    window.scrollTo(0, 0);
                  }}
                  onChangeMonth={changeMonth}
                  onEditPlan={() => setProfileFormState({ isNew: false, initial: activeProfile })}
                />
              )}

              {view === 'Track' && (
                <TrackView
                  picked={picked}
                  weightKg={Number(activeProfile.weight) || 70}
                  units={extras.units}
                  subTab={trackSubTab}
                  onChangeSubTab={setTrackSubTab}
                  wellness={currentWellness}
                  stepGoal={extras.stepGoal}
                  calorieGoal={extras.calorieGoal}
                  proteinGoal={extras.proteinGoal}
                  activities={profileActivities}
                  onUpdateWellness={updateWellness}
                  onSaveActivity={handleSaveActivity}
                  onDeleteActivity={handleDeleteActivity}
                  onImportFitRows={handleImportFitRows}
                  onApplyTemplate={handleApplyTemplate}
                  onIntervalComplete={(mins, label) => {
                    updateDayLog(
                      (prev) => ({
                        ...prev,
                        mins: String((Number(prev.mins) || 0) + mins),
                        status: prev.status || 'Complete',
                      }),
                      `${label} complete · +${mins} min logged`
                    );
                  }}
                  onToast={showToast}
                />
              )}

              {view === 'Progress' && (
                <ProgressView
                  profile={activeProfile}
                  picked={picked}
                  units={extras.units}
                  activities={profileActivities}
                  wellnessMap={profileWellnessMap}
                  onOpenDay={(k) => {
                    selectDay(k);
                    setView('Today');
                    window.scrollTo(0, 0);
                  }}
                  onExportJson={handleExportJson}
                  onExportCsv={handleExportCsv}
                />
              )}

              {view === 'Field guide' && <GuideView profile={activeProfile} />}

              {view === 'Profile' && (
                <ProfileView
                  profile={activeProfile}
                  user={user}
                  cloudEnabled={CLOUD_SYNC_ENABLED}
                  authLoading={authLoading}
                  authError={authError}
                  syncStatus={syncStatus}
                  hasLocalToUpload={hasLocalToUpload}
                  theme={store.theme}
                  units={extras.units}
                  stepGoal={extras.stepGoal}
                  waterGoalMl={extras.waterGoalMl}
                  calorieGoal={extras.calorieGoal}
                  proteinGoal={extras.proteinGoal}
                  hasPin={Boolean(extras.pinHash)}
                  onSignIn={handleSignIn}
                  onSignOut={handleSignOut}
                  onSyncNow={handleSyncNow}
                  onUploadLocalToCloud={handleUploadLocalToCloud}
                  onEditProfile={() => setProfileFormState({ isNew: false, initial: activeProfile })}
                  onOpenProfiles={() => setShowProfilesModal(true)}
                  onOpenFitSync={() => {
                    setTrackSubTab('gps');
                    setView('Track');
                    window.scrollTo(0, 0);
                  }}
                  onExportJson={handleExportJson}
                  onExportCsv={handleExportCsv}
                  onImportJson={() => fileInputRef.current?.click()}
                  onExportIcs={handleExportIcs}
                  onToggleTheme={handleToggleTheme}
                  onUpdateGoals={handleUpdateGoals}
                  onSetPin={(pinHash, pinSalt) => {
                    setExtras((prev) => ({ ...prev, pinHash, pinSalt }));
                    setPinUnlocked(true);
                  }}
                  onAddExercise={() => setExerciseModalState({ initial: null })}
                  onEditExercise={(ex) => setExerciseModalState({ initial: ex })}
                  onDeleteExercise={handleDeleteCustomExercise}
                  backupSnapshots={backupSnapshots}
                  onCreateSnapshot={handleCreateSnapshot}
                  onRestoreSnapshot={handleRestoreSnapshot}
                  onVerifySnapshot={handleVerifySnapshot}
                  onToast={showToast}
                />
              )}
            </Suspense>
          </div>

          <p className="mt-10 text-center text-[11.5px] text-[var(--sub)]">
            Tempo · 2027 life, focus & fitness scheduler · {user ? syncStatus : 'Saved on this device'}
          </p>
        </main>
      </div>

      {/* Android / Mobile Fixed Bottom Tab Bar (<=60px + safe area -> total sticky <=14% of 844px) */}
      <nav
        aria-label="Mobile navigation"
        className="tempo-mobile-nav md:hidden fixed bottom-0 left-0 right-0 z-30 pb-safe no-print"
      >
        <div className="grid grid-cols-6 h-[62px]">
          {NAV_ITEMS.map(({ view: v, short, Icon }) => {
            const active = view === v;
            return (
              <button
                key={v}
                type="button"
                onClick={() => {
                  setView(v);
                  window.scrollTo(0, 0);
                }}
                aria-current={active ? 'page' : undefined}
                aria-label={v}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10.5px] font-semibold transition whitespace-nowrap ${
                  active ? 'text-[var(--blue)]' : 'text-[var(--sub)]'
                }`}
              >
                <span className="tempo-mobile-icon"><Icon className="w-[19px] h-[19px]" /></span>
                <span>{short}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineBanner />

      {/* Hidden File Input for Backup Import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleImportFileChange}
      />

      {/* Modals */}
      {showProfilesModal && (
        <ProfilesModal
          profiles={store.profiles}
          activeId={activeProfile.id}
          isCloud={Boolean(user)}
          onSelect={handleSelectProfile}
          onAddNew={() => {
            setShowProfilesModal(false);
            setProfileFormState({
              isNew: true,
              initial: defaultProfile({ name: '', safety: 'unsure', start: todayKey() }),
            });
          }}
          onImport={() => {
            setShowProfilesModal(false);
            fileInputRef.current?.click();
          }}
          onDelete={handleDeleteProfile}
          onClose={() => setShowProfilesModal(false)}
        />
      )}

      {profileFormState && (
        <ProfileFormModal
          initial={profileFormState.initial}
          isNew={profileFormState.isNew}
          onSave={handleSaveProfileForm}
          onClose={() => setProfileFormState(null)}
        />
      )}

      {setModalState && (
        <SetLoggerModal
          exerciseName={setModalState.name}
          setIndex={setModalState.setIndex}
          range={setModalState.range}
          perSide={setModalState.perSide}
          initialReps={currentLog.sets[setModalState.exerciseKey]?.[setModalState.setIndex] || 0}
          canAddNext={
            setModalState.setIndex + 1 < setModalState.maxCap &&
            setModalState.setIndex ===
              Math.max(
                1,
                (currentLog.sets[setModalState.exerciseKey] || []).length
              ) - 1
          }
          onSave={handleSaveSet}
          onClear={() => handleSaveSet(0, false)}
          onClose={() => setSetModalState(null)}
        />
      )}

      {exerciseModalState && (
        <CustomExerciseModal
          initial={exerciseModalState.initial}
          onSave={handleSaveCustomExercise}
          onClose={() => setExerciseModalState(null)}
        />
      )}

      {pendingImport && (
        <ImportPreviewModal
          pending={pendingImport}
          onConfirm={handleConfirmImport}
          onClose={() => {setPendingImport(null);setPendingYearImport(null);}}
        />
      )}

      {importError && (
        <ModalShell title="Backup not imported" onClose={() => setImportError(null)}>
          <p className="text-[14px] text-[var(--sub)] mb-4">{importError}</p>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setImportError(null)}
              className="min-h-[42px] px-5 rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13px] font-semibold"
            >
              Close
            </button>
          </div>
        </ModalShell>
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[78px] md:bottom-10 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-[var(--ink)] text-[var(--card)] px-4 py-2.5 text-[13px] font-semibold shadow-xl whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TempoApp />
    </ErrorBoundary>
  );
}
