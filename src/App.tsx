import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  BookOpen,
  CalendarDays,
  LineChart,
  LayoutGrid,
  Moon,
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
  const initialLocal = useMemo(() => loadLocalState(), []);
  const [store, setStore] = useState<LocalStoreState>(initialLocal.state);
  const [extras, setExtras] = useState<ExtrasStore>(() => loadExtrasStore());
  const [planner, setPlanner] = useState<YearPlannerState>(() => loadYearPlannerState());
  const [backupSnapshots, setBackupSnapshots] = useState<BackupSnapshot[]>(() => loadBackupSnapshots());
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [trackSubTab, setTrackSubTab] = useState<TrackSubTab>('gps');
  const [scheduleSubTab, setScheduleSubTab] = useState<ScheduleSubTab>('year');
  const [storageOk, setStorageOk] = useState(initialLocal.ok);
  const [storageMsg, setStorageMsg] = useState(initialLocal.error);

  const [view, setView] = useState<ViewName>(getInitialViewFromUrl);
  const [user, setUser] = useState<UserAccountInfo | null>(null);
  const [authReady, setAuthReady] = useState(false);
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
      metaTheme.setAttribute('content', store.theme === 'dark' ? '#0d1412' : '#f4f7f5');
    }
  }, [store.theme]);

  // Persist local cache whenever store changes (when signed out OR as offline cache)
  useEffect(() => {
    if (!storageOk) return;
    const ok = saveLocalState(store);
    if (!ok) {
      setStorageOk(false);
      setStorageMsg('Browser storage is full or unavailable. Export a backup before closing.');
    }
  }, [store, storageOk]);

  useEffect(() => {
    saveExtrasStore(extras);
  }, [extras]);

  useEffect(() => {
    if (!saveYearPlannerState(planner)) setStorageMsg("Could not save planner data. Export a JSON backup before closing.");
  }, [planner]);

  // Automated rolling daily snapshot (runs quietly once per day, keeps last 5)
  useEffect(() => {
    const today = todayKey();
    const alreadySavedToday = backupSnapshots.some(
      (s) => s.dateKey === today && s.label.startsWith('Auto')
    );
    if (!alreadySavedToday) {
      const snap = createSnapshot(store, planner, 'Auto daily backup');
      const next = upsertRollingSnapshot(backupSnapshots, snap, true);
      setBackupSnapshots(next);
      saveBackupSnapshots(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Initial Firestore connectivity probe
  useEffect(() => {
    if (CLOUD_SYNC_ENABLED) void import('./lib/firebase').then(m => m.testFirestoreConnection());
  }, []);

  // Firebase Auth listener & cloud workspace loader
  useEffect(() => {
    if (!CLOUD_SYNC_ENABLED) { setAuthReady(true); return; }
    let cancelled = false;
    let unsub = () => {};
    void Promise.all([import('firebase/auth'), import('./lib/firebase')]).then(([{ onAuthStateChanged }, {auth}]) => {
      if (cancelled) return;
      unsub = onAuthStateChanged(auth, async (fbUser) => {
        if (cancelled) return;
      if (!fbUser) {
        setUser(null);
        setAuthReady(true);
        setSyncStatus('Local on this device');
        setHasLocalToUpload(false);
        return;
      }

      const info: UserAccountInfo = {
        uid: fbUser.uid,
        displayName: fbUser.displayName || '',
        email: fbUser.email || '',
        photoURL: fbUser.photoURL || '',
      };
      setUser(info);
      setAuthReady(true);
      setSyncStatus('Syncing…');

      try {
        await upsertUserAccount(info, store.theme, store.active);
        const cloud = await fetchUserWorkspace(info.uid);
        const cloudIds = Object.keys(cloud.profiles);

        if (cloudIds.length > 0) {
          const localHasMeaningful = Object.values(initialLocal.state.profiles).some((p) =>
            Object.values(p.logs).some(isMeaningfulLog)
          );
          setHasLocalToUpload(localHasMeaningful);

          const nextActive =
            cloud.activeProfileId && cloud.profiles[cloud.activeProfileId]
              ? cloud.activeProfileId
              : cloudIds[0];
          const nextTheme: ThemeMode = cloud.theme || store.theme;

          setStore({
            version: 2,
            active: nextActive,
            theme: nextTheme,
            profiles: cloud.profiles,
          });
          const nextDay = activePlanDay(cloud.profiles[nextActive]);
          setPicked(nextDay);
          setMonthKey(`${nextDay.slice(0, 7)}-01`);
          const [cloudExtras, cloudPlanner] = await Promise.all([
            fetchCloudExtras(info.uid, nextActive),
            fetchCloudPlanner(info.uid, nextActive),
          ]);
          setExtras((prev) => ({
            ...prev,
            wellnessByProfile: {
              ...prev.wellnessByProfile,
              [nextActive]: {
                ...(prev.wellnessByProfile[nextActive] || {}),
                ...cloudExtras.wellness,
              },
            },
            activitiesByProfile: {
              ...prev.activitiesByProfile,
              [nextActive]:
                cloudExtras.activities.length > 0
                  ? cloudExtras.activities
                  : prev.activitiesByProfile[nextActive] || [],
            },
          }));
          setPlanner((prev) => ({
            ...prev,
            daysByProfile: {
              ...prev.daysByProfile,
              [nextActive]: {
                ...(prev.daysByProfile[nextActive] || {}),
                ...cloudPlanner.days,
              },
            },
            goalsByProfile: {
              ...prev.goalsByProfile,
              [nextActive]:
                cloudPlanner.goals.length > 0
                  ? cloudPlanner.goals
                  : prev.goalsByProfile[nextActive] || [],
            },
          }));
          setSyncStatus('Synced to cloud');
        } else {
          // New Google user: seed their first cloud dashboard cleanly from local starter or fresh default
          const seedProfile = defaultProfile({
            id: generateId('p'),
            name: info.displayName ? `${info.displayName.split(' ')[0]}'s plan` : 'My 90-day plan',
            start: todayKey(),
          });
          await uploadProfileBundleToCloud(info.uid, seedProfile);
          await saveUserPreferences(info.uid, { activeProfileId: seedProfile.id });
          setStore({
            version: 2,
            active: seedProfile.id,
            theme: store.theme,
            profiles: { [seedProfile.id]: seedProfile },
          });
          const nextDay = activePlanDay(seedProfile);
          setPicked(nextDay);
          setMonthKey(`${nextDay.slice(0, 7)}-01`);
          setHasLocalToUpload(
            Object.values(initialLocal.state.profiles).some((p) =>
              Object.values(p.logs).some(isMeaningfulLog)
            )
          );
          setSyncStatus('Synced to cloud');
        }
      } catch (err) {
        console.error('Cloud sync failed:', err);
        setSyncStatus('Offline · using device cache');
        showToast('Could not reach cloud — using local copy');
      }
    });
    }).catch(() => { if (!cancelled) { setAuthReady(true); setSyncStatus('Cloud preview unavailable'); } });
    return () => { cancelled = true; unsub(); };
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
    setSyncStatus('Syncing…');
    try {
      const cloud = await fetchUserWorkspace(user.uid);
      if (Object.keys(cloud.profiles).length > 0) {
        setStore((prev) => ({
          ...prev,
          profiles: cloud.profiles,
          active: cloud.profiles[prev.active] ? prev.active : Object.keys(cloud.profiles)[0],
        }));
      }
      const [cloudExtras, cloudPlanner] = await Promise.all([
        fetchCloudExtras(user.uid, activeProfile.id),
        fetchCloudPlanner(user.uid, activeProfile.id),
      ]);
      setExtras((prev) => ({
        ...prev,
        wellnessByProfile: {
          ...prev.wellnessByProfile,
          [activeProfile.id]: {
            ...(prev.wellnessByProfile[activeProfile.id] || {}),
            ...cloudExtras.wellness,
          },
        },
        activitiesByProfile: {
          ...prev.activitiesByProfile,
          [activeProfile.id]:
            cloudExtras.activities.length > 0
              ? cloudExtras.activities
              : prev.activitiesByProfile[activeProfile.id] || [],
        },
      }));
      setPlanner((prev) => ({
        ...prev,
        daysByProfile: {
          ...prev.daysByProfile,
          [activeProfile.id]: {
            ...(prev.daysByProfile[activeProfile.id] || {}),
            ...cloudPlanner.days,
          },
        },
        goalsByProfile: {
          ...prev.goalsByProfile,
          [activeProfile.id]:
            cloudPlanner.goals.length > 0
              ? cloudPlanner.goals
              : prev.goalsByProfile[activeProfile.id] || [],
        },
      }));
      setSyncStatus('Synced to cloud');
      showToast('Cloud data synced');
    } catch {
      setSyncStatus('Offline · using device cache');
      showToast('Could not reach cloud right now');
    }
  };

  const handleSignOut = async () => {
    const [{signOut},{auth}] = await Promise.all([import('firebase/auth'),import('./lib/firebase')]);
    await signOut(auth);
    const local = loadLocalState();
    setStore(local.state);
    const p = local.state.profiles[local.state.active] || Object.values(local.state.profiles)[0];
    const nextDay = activePlanDay(p);
    setPicked(nextDay);
    setMonthKey(`${nextDay.slice(0, 7)}-01`);
    showToast('Signed out · switched to local workspace');
  };

  const handleUploadLocalToCloud = async () => {
    if (!user) return;
    try {
      setSyncStatus('Uploading…');
      const local = loadLocalState().state;
      const newProfiles: Record<string, TrainingProfile> = { ...store.profiles };
      let lastId = store.active;
      for (const lp of Object.values(local.profiles)) {
        if (!Object.values(lp.logs).some(isMeaningfulLog)) continue;
        const copyId = generateId('imp');
        const copy: TrainingProfile = { ...lp, id: copyId, name: `${lp.name} (local)` };
        await uploadProfileBundleToCloud(user.uid, copy);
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
      setPlanner((prev) => {
        const pMap = prev.daysByProfile[activeProfile.id] || {};
        const base = pMap[dateKey] || blankDailyPlanner(dateKey);
        const next: DailyPlannerData = { ...updater(base), dateKey };
        if (user) {
          saveCloudPlannerDay(user.uid, activeProfile.id, next).catch(() => {});
        }
        return {
          ...prev,
          daysByProfile: {
            ...prev.daysByProfile,
            [activeProfile.id]: { ...pMap, [dateKey]: next },
          },
        };
      });
      if (msg) showToast(msg);
    },
    [activeProfile.id, user, showToast]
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
      saveCloudWellness(user.uid, activeProfile.id, next).catch(() => {});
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
      saveCloudActivity(user.uid, activeProfile.id, act).catch(() => {});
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
      deleteCloudActivity(user.uid, activeProfile.id, id).catch(() => {});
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
          saveCloudWellness(user.uid, activeProfile.id, wMap[r.dateKey]).catch(() => {});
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
        // Offline safe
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
      saveUserPreferences(user.uid, { theme: next }).catch(() => {});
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
      saveUserPreferences(user.uid, { activeProfileId: id }).catch(() => {});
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
        // Ignore offline delete error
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
      saveCloudExercise(user.uid, activeProfile.id, ex, isCreate).catch(() => {});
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
      deleteCloudExercise(user.uid, activeProfile.id, exId).catch(() => {});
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
    saveBackupSnapshots(next);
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
        // Offline safe
      }
    }
    showToast('Backup imported as a new dashboard');
  };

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
    <div className="min-h-screen md:grid md:grid-cols-[224px_minmax(0,1fr)] bg-[var(--bg)] text-[var(--ink)]">
      <a
        href="#main"
        className="fixed left-2 -top-20 focus:top-2 z-50 rounded-lg bg-[var(--card)] px-3 py-2 text-sm font-semibold shadow-lg"
      >
        Skip to journal
      </a>

      {/* Desktop Left Navigation Rail — married to active theme */}
      <aside className="hidden md:flex flex-col sticky top-0 h-dvh bg-[var(--nav)] text-[var(--nav-ink)] border-r border-[var(--line)] px-4 pt-7 pb-5 overflow-y-auto no-print">
        <div className="flex items-center gap-2.5 px-2">
          <TempoMark />
          <span className="font-display text-[23px] font-extrabold tracking-[-0.04em] text-[var(--nav-ink)]">
            Tempo
          </span>
        </div>

        <p className="text-[11.5px] font-medium text-[var(--nav-sub)] px-3 mt-8 mb-2.5">
          Life & Fitness 2027
        </p>

        <nav className="flex flex-col gap-1" aria-label="Main navigation">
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
                className={`flex items-center gap-3 px-3 min-h-[42px] rounded-xl text-[13.5px] transition text-left whitespace-nowrap ${
                  active
                    ? 'bg-[var(--nav-active)] text-[var(--nav-ink)] font-semibold border border-[var(--line)] shadow-[var(--shadow)]'
                    : 'text-[var(--nav-sub)] border border-transparent hover:bg-[var(--nav-hover)] hover:text-[var(--nav-ink)] font-medium'
                }`}
              >
                <Icon className={`w-[17px] h-[17px] shrink-0 ${active ? 'text-[var(--blue)]' : ''}`} />
                <span>{desktopLabel}</span>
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
            className="w-full flex items-center gap-2.5 px-2 py-2 rounded-xl hover:bg-[var(--nav-hover)] transition text-left"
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
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold truncate text-[var(--nav-ink)]">
                {activeProfile.name}
              </span>
              <span className="block text-[11px] text-[var(--nav-sub)] truncate">
                {user ? 'Cloud synced' : 'Local profile'}
              </span>
            </span>
            <ArrowLeftRight className="w-4 h-4 text-[var(--nav-sub)] shrink-0" />
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="min-w-0 flex flex-col">
        {/* Top Bar (compact <=56px on mobile for 15% sticky cap) */}
        <header className="sticky top-0 z-30 h-[56px] md:h-[64px] bg-[var(--card)]/95 backdrop-blur-md border-b border-[var(--line)] flex items-center justify-between gap-3 px-4 md:px-8 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="md:hidden">
              <TempoMark className="w-7 h-7" />
            </span>
            <span className="md:hidden font-display font-extrabold text-[17px] tracking-[-0.04em] whitespace-nowrap">
              Tempo
            </span>
            <span className="hidden md:inline text-[13px] text-[var(--sub)] whitespace-nowrap">
              {activeProfile.name}
            </span>
            <span className="hidden md:inline text-[var(--line)]">/</span>
            <span className="hidden md:inline text-[13.5px] font-bold whitespace-nowrap">
              {NAV_ITEMS.find((n) => n.view === view)?.desktopLabel || view}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden lg:inline text-[12px] text-[var(--sub)] mr-1 whitespace-nowrap">
              {syncStatus}
            </span>
            <PWAInstallButton variant="compact" onToast={showToast} />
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
          className="flex-1 w-full max-w-[1400px] mx-auto px-4 md:px-8 pt-5 pb-[88px] md:pb-12 outline-none"
        >
          {(!storageOk || storageMsg) && (
            <div className="mb-4 rounded-xl border border-[var(--warn)]/40 bg-[var(--warn-bg)] px-4 py-3 text-[13px] text-[var(--warn)]">
              {storageMsg}
            </div>
          )}

          {CLOUD_SYNC_ENABLED && authReady && !user && view === 'Today' && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 shadow-[var(--shadow)]">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[var(--ink)] leading-snug">
                  Optional Google account sync (preview)
                </p>
                <p className="text-[12px] text-[var(--sub)] leading-snug mt-0.5">
                  Sign in with Google to save workouts, GPS routes, meals & goals privately across devices.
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
            Tempo · 2027 life, focus & fitness scheduler · {user ? 'Synced with Google' : 'Saved on this device'}
          </p>
        </main>
      </div>

      {/* Android / Mobile Fixed Bottom Tab Bar (<=60px + safe area -> total sticky <=14% of 844px) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[var(--card)]/95 backdrop-blur-md border-t border-[var(--line)] pb-safe no-print"
      >
        <div className="grid grid-cols-6 h-[58px]">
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
                <Icon className="w-[20px] h-[20px]" />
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
