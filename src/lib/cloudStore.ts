import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  cleanDayLog,
  cleanProfile,
  MAX_CUSTOM_EXERCISES,
  MAX_EX_NAME_LEN,
  MAX_EX_RANGE_LEN,
  MAX_EX_TIP_LEN,
  MAX_HABITS,
  MAX_HABIT_LEN,
  MAX_NAME_LEN,
  MAX_NOTES_LEN,
  sanitizeText,
} from './tempoLogic';
import type {
  CustomExercise,
  DayLog,
  ThemeMode,
  TrainingProfile,
  UserAccountInfo,
} from './tempoTypes';

const toProfileWritePayload = (ownerId: string, profile: TrainingProfile, isCreate: boolean) => {
  const base = {
    ownerId,
    name: sanitizeText(profile.name, MAX_NAME_LEN).trim() || 'My training plan',
    start: profile.start,
    age: sanitizeText(profile.age, 10),
    weight: sanitizeText(profile.weight, 10),
    height: sanitizeText(profile.height, 10),
    goal: profile.goal,
    level: profile.level,
    routine: profile.routine,
    safety: profile.safety,
    pair: profile.pair,
    third: Boolean(profile.third),
    workStart: profile.workStart,
    workEnd: profile.workEnd,
    mob: profile.mob,
    train: profile.train,
    walking: Math.min(30, Math.max(5, Math.round(Number(profile.walking) || 10))),
    study: Boolean(profile.study),
    gate: Boolean(profile.gate),
    habits: profile.habits.slice(0, MAX_HABITS).map((h) => sanitizeText(h, MAX_HABIT_LEN).trim()).filter(Boolean),
    updatedAt: serverTimestamp(),
  };
  return isCreate ? { ...base, createdAt: serverTimestamp() } : base;
};

const toExerciseWritePayload = (ownerId: string, ex: CustomExercise, isCreate: boolean) => {
  const base = {
    ownerId,
    name: sanitizeText(ex.name, MAX_EX_NAME_LEN).trim(),
    tip: sanitizeText(ex.tip, MAX_EX_TIP_LEN).trim(),
    sets: Math.min(3, Math.max(1, Math.round(ex.sets || 1))),
    repsRange: sanitizeText(ex.repsRange, MAX_EX_RANGE_LEN).trim() || '6–10',
    perSide: Boolean(ex.perSide),
    updatedAt: serverTimestamp(),
  };
  return isCreate ? { ...base, createdAt: serverTimestamp() } : base;
};

const toLogWritePayload = (
  ownerId: string,
  dateKey: string,
  log: DayLog,
  habits: string[],
  extraKeys: string[]
) => {
  const cleaned = cleanDayLog(log, habits, extraKeys);
  return {
    ownerId,
    dateKey,
    sets: cleaned.sets,
    mins: sanitizeText(cleaned.mins, 10),
    walk: sanitizeText(cleaned.walk, 10),
    breaks: cleaned.breaks,
    energy: cleaned.energy,
    status: cleaned.status,
    notes: sanitizeText(cleaned.notes, MAX_NOTES_LEN),
    weight: sanitizeText(cleaned.weight, 10),
    waist: sanitizeText(cleaned.waist, 10),
    habits: cleaned.habits,
    updatedAt: serverTimestamp(),
  };
};

export async function upsertUserAccount(
  user: UserAccountInfo,
  theme: ThemeMode,
  activeProfileId?: string
): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: sanitizeText(user.displayName, 80),
        email: sanitizeText(user.email, 180),
        photoURL: sanitizeText(user.photoURL, 500),
        activeProfileId: activeProfileId || 'home',
        theme,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: sanitizeText(user.displayName, 80),
        email: sanitizeText(user.email, 180),
        photoURL: sanitizeText(user.photoURL, 500),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, snapSafeOp(err), path);
  }
}

const snapSafeOp = (_err: unknown): OperationType => OperationType.WRITE;

export async function saveUserPreferences(
  uid: string,
  prefs: { theme?: ThemeMode; activeProfileId?: string }
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const updateData: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (prefs.theme) updateData.theme = prefs.theme;
    if (prefs.activeProfileId) updateData.activeProfileId = prefs.activeProfileId;
    await updateDoc(ref, updateData);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchUserWorkspace(uid: string): Promise<{
  theme?: ThemeMode;
  activeProfileId?: string;
  profiles: Record<string, TrainingProfile>;
}> {
  const userPath = `users/${uid}`;
  let theme: ThemeMode | undefined;
  let activeProfileId: string | undefined;
  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (userSnap.exists()) {
      const data = userSnap.data();
      theme = data.theme === 'dark' ? 'dark' : 'light';
      if (typeof data.activeProfileId === 'string') {
        activeProfileId = data.activeProfileId;
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  const profilesPath = `users/${uid}/profiles`;
  const profiles: Record<string, TrainingProfile> = {};
  try {
    const profSnap = await getDocs(
      query(collection(db, profilesPath), where('ownerId', '==', uid), limit(25))
    );
    // Eliminate sequential N+1 reads by fetching all profiles' exercises & logs in parallel batches
    const loadedEntries = await Promise.all(
      profSnap.docs.map(async (pDoc) => {
        const pid = pDoc.id;
        const pData = pDoc.data();
        const exPath = `users/${uid}/profiles/${pid}/exercises`;
        const logPath = `users/${uid}/profiles/${pid}/logs`;
        const [exSnap, logSnap] = await Promise.all([
          getDocs(
            query(collection(db, exPath), where('ownerId', '==', uid), limit(MAX_CUSTOM_EXERCISES + 4))
          ),
          getDocs(
            query(collection(db, logPath), where('ownerId', '==', uid), limit(400))
          ),
        ]);
        const customExercises: CustomExercise[] = exSnap.docs.map((d) => ({
          id: d.id,
          name: String(d.data().name || ''),
          tip: String(d.data().tip || ''),
          sets: Number(d.data().sets || 1),
          repsRange: String(d.data().repsRange || '6–10'),
          perSide: d.data().perSide === true,
        }));
        const logs: Record<string, unknown> = {};
        for (const lDoc of logSnap.docs) {
          logs[lDoc.id] = lDoc.data();
        }
        return [pid, cleanProfile({ ...pData, id: pid, customExercises, logs }, pid)] as const;
      })
    );
    for (const [pid, prof] of loadedEntries) {
      profiles[pid] = prof;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, profilesPath);
  }

  return { theme, activeProfileId, profiles };
}

export async function saveCloudProfile(
  uid: string,
  profile: TrainingProfile,
  isCreate: boolean
): Promise<void> {
  const path = `users/${uid}/profiles/${profile.id}`;
  const ref = doc(db, 'users', uid, 'profiles', profile.id);
  try {
    if (isCreate) {
      await setDoc(ref, toProfileWritePayload(uid, profile, true));
    } else {
      await updateDoc(ref, toProfileWritePayload(uid, profile, false));
    }
  } catch (err) {
    handleFirestoreError(err, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCloudProfile(uid: string, profileId: string): Promise<void> {
  const path = `users/${uid}/profiles/${profileId}`;
  try {
    const batch = writeBatch(db);
    const exSnap = await getDocs(
      query(collection(db, `${path}/exercises`), where('ownerId', '==', uid), limit(30))
    );
    exSnap.docs.forEach((d) => batch.delete(d.ref));
    const logSnap = await getDocs(
      query(collection(db, `${path}/logs`), where('ownerId', '==', uid), limit(400))
    );
    logSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'users', uid, 'profiles', profileId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveCloudExercise(
  uid: string,
  profileId: string,
  exercise: CustomExercise,
  isCreate: boolean
): Promise<void> {
  const path = `users/${uid}/profiles/${profileId}/exercises/${exercise.id}`;
  const ref = doc(db, 'users', uid, 'profiles', profileId, 'exercises', exercise.id);
  try {
    if (isCreate) {
      await setDoc(ref, toExerciseWritePayload(uid, exercise, true));
    } else {
      await updateDoc(ref, toExerciseWritePayload(uid, exercise, false));
    }
  } catch (err) {
    handleFirestoreError(err, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCloudExercise(
  uid: string,
  profileId: string,
  exerciseId: string
): Promise<void> {
  const path = `users/${uid}/profiles/${profileId}/exercises/${exerciseId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'profiles', profileId, 'exercises', exerciseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveCloudDayLog(
  uid: string,
  profile: TrainingProfile,
  dateKey: string,
  log: DayLog
): Promise<void> {
  const path = `users/${uid}/profiles/${profile.id}/logs/${dateKey}`;
  const ref = doc(db, 'users', uid, 'profiles', profile.id, 'logs', dateKey);
  const extraKeys = profile.customExercises.map((e) => e.id);
  try {
    await setDoc(ref, toLogWritePayload(uid, dateKey, log, profile.habits, extraKeys));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function uploadProfileBundleToCloud(
  uid: string,
  profile: TrainingProfile
): Promise<void> {
  const path = `users/${uid}/profiles/${profile.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'profiles', profile.id), toProfileWritePayload(uid, profile, true));
    let batch = writeBatch(db);
    let ops = 0;
    for (const ex of profile.customExercises.slice(0, MAX_CUSTOM_EXERCISES)) {
      batch.set(
        doc(db, 'users', uid, 'profiles', profile.id, 'exercises', ex.id),
        toExerciseWritePayload(uid, ex, true)
      );
      ops++;
    }
    const extraKeys = profile.customExercises.map((e) => e.id);
    for (const [dateKey, log] of Object.entries(profile.logs).slice(0, 2500)) {
      if (ops >= 400) { await batch.commit(); batch = writeBatch(db); ops = 0; }
      batch.set(
        doc(db, 'users', uid, 'profiles', profile.id, 'logs', dateKey),
        toLogWritePayload(uid, dateKey, log, profile.habits, extraKeys)
      );
      ops++;
    }
    if (ops > 0) await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveCloudWellness(
  uid: string,
  profileId: string,
  w: import('./fitnessTools').DailyWellness
): Promise<void> {
  const path = `users/${uid}/profiles/${profileId}/wellness/${w.dateKey}`;
  const ref = doc(db, 'users', uid, 'profiles', profileId, 'wellness', w.dateKey);
  const safeTime = (t: string, fb: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? t : fb);
  try {
    await setDoc(ref, {
      ownerId: uid,
      dateKey: w.dateKey,
      steps: Math.min(200000, Math.max(0, Math.round(Number(w.steps) || 0))),
      waterMl: Math.min(20000, Math.max(0, Math.round(Number(w.waterMl) || 0))),
      waterGoalMl: Math.min(10000, Math.max(500, Math.round(Number(w.waterGoalMl) || 2500))),
      sleepHours: Math.min(24, Math.max(0, Number(w.sleepHours) || 0)),
      sleepQuality: Math.min(5, Math.max(0, Math.round(Number(w.sleepQuality) || 0))),
      soreness: Math.min(5, Math.max(1, Math.round(Number(w.soreness) || 2))),
      stress: Math.min(5, Math.max(1, Math.round(Number(w.stress) || 2))),
      motivation: Math.min(5, Math.max(1, Math.round(Number(w.motivation) || 4))),
      bedTime: safeTime(w.bedTime, '23:00'),
      wakeTime: safeTime(w.wakeTime, '07:00'),
      fastingActive: Boolean(w.fastingActive),
      fastingStartIso: sanitizeText(w.fastingStartIso, 40),
      fastingHoursGoal: Math.min(24, Math.max(8, Math.round(Number(w.fastingHoursGoal) || 16))),
      meals: (w.meals || []).slice(0, 30),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveCloudActivity(
  uid: string,
  profileId: string,
  a: import('./fitnessTools').ActivityRecord
): Promise<void> {
  const path = `users/${uid}/profiles/${profileId}/activities/${a.id}`;
  const ref = doc(db, 'users', uid, 'profiles', profileId, 'activities', a.id);
  const ptsJson = JSON.stringify((a.points || []).slice(0, 180)).slice(0, 45000);
  try {
    await setDoc(ref, {
      ownerId: uid,
      dateKey: a.dateKey,
      type: a.type,
      title: sanitizeText(a.title, 80).trim() || 'Workout',
      source: a.source,
      durationSec: Math.min(86400, Math.max(0, Math.round(Number(a.durationSec) || 0))),
      distanceKm: Math.min(500, Math.max(0, Number(a.distanceKm) || 0)),
      kcal: Math.min(20000, Math.max(0, Math.round(Number(a.kcal) || 0))),
      steps: Math.min(200000, Math.max(0, Math.round(Number(a.steps) || 0))),
      avgPaceSecPerKm: Math.min(7200, Math.max(0, Math.round(Number(a.avgPaceSecPerKm) || 0))),
      elevationGainM: Math.min(15000, Math.max(0, Math.round(Number(a.elevationGainM) || 0))),
      pointsJson: ptsJson,
      createdAt: sanitizeText(a.createdAt, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudActivity(
  uid: string,
  profileId: string,
  activityId: string
): Promise<void> {
  const path = `users/${uid}/profiles/${profileId}/activities/${activityId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'profiles', profileId, 'activities', activityId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchCloudExtras(
  uid: string,
  profileId: string
): Promise<{
  wellness: Record<string, import('./fitnessTools').DailyWellness>;
  activities: import('./fitnessTools').ActivityRecord[];
}> {
  const wellness: Record<string, import('./fitnessTools').DailyWellness> = {};
  const activities: import('./fitnessTools').ActivityRecord[] = [];
  const wPath = `users/${uid}/profiles/${profileId}/wellness`;
  try {
    const wSnap = await getDocs(
      query(collection(db, wPath), where('ownerId', '==', uid), limit(120))
    );
    for (const d of wSnap.docs) {
      const data = d.data();
      wellness[d.id] = {
        dateKey: d.id,
        steps: Number(data.steps || 0),
        waterMl: Number(data.waterMl || 0),
        waterGoalMl: Number(data.waterGoalMl || 2500),
        sleepHours: Number(data.sleepHours || 0),
        sleepQuality: Number(data.sleepQuality || 0),
        soreness: Number(data.soreness || 2),
        stress: Number(data.stress || 2),
        motivation: Number(data.motivation || 4),
        bedTime: String(data.bedTime || '23:00'),
        wakeTime: String(data.wakeTime || '07:00'),
        fastingActive: Boolean(data.fastingActive),
        fastingStartIso: String(data.fastingStartIso || ''),
        fastingHoursGoal: Number(data.fastingHoursGoal || 16),
        meals: Array.isArray(data.meals) ? data.meals : [],
      };
    }
  } catch (err) {
    console.warn('Could not load wellness subcollection:', err);
  }

  const aPath = `users/${uid}/profiles/${profileId}/activities`;
  try {
    const aSnap = await getDocs(
      query(collection(db, aPath), where('ownerId', '==', uid), limit(120))
    );
    for (const d of aSnap.docs) {
      const data = d.data();
      let points: import('./fitnessTools').GpsPoint[] = [];
      try {
        if (typeof data.pointsJson === 'string' && data.pointsJson.length > 2) {
          const parsed = JSON.parse(data.pointsJson);
          if (Array.isArray(parsed)) points = parsed;
        }
      } catch {
        // Ignore corrupt route JSON
      }
      activities.push({
        id: d.id,
        dateKey: String(data.dateKey || ''),
        type: data.type || 'walk',
        title: String(data.title || 'Activity'),
        source: data.source || 'manual',
        durationSec: Number(data.durationSec || 0),
        distanceKm: Number(data.distanceKm || 0),
        kcal: Number(data.kcal || 0),
        steps: Number(data.steps || 0),
        avgPaceSecPerKm: Number(data.avgPaceSecPerKm || 0),
        elevationGainM: Number(data.elevationGainM || 0),
        points,
        createdAt: String(data.createdAt || ''),
      });
    }
    activities.sort((x, y) => y.createdAt.localeCompare(x.createdAt));
  } catch (err) {
    console.warn('Could not load activities subcollection:', err);
  }

  return { wellness, activities };
}

export async function saveCloudPlannerDay(
  uid: string,
  profileId: string,
  d: import('./yearPlanner').DailyPlannerData
): Promise<void> {
  const path = `users/${uid}/profiles/${profileId}/planner/${d.dateKey}`;
  const ref = doc(db, 'users', uid, 'profiles', profileId, 'planner', d.dateKey);
  try {
    await setDoc(ref, {
      ownerId: uid,
      dateKey: d.dateKey,
      intention: sanitizeText(d.intention, 240),
      focusMinutes: Math.min(1440, Math.max(0, Math.round(Number(d.focusMinutes) || 0))),
      pomodorosDone: Math.min(100, Math.max(0, Math.round(Number(d.pomodorosDone) || 0))),
      blocksJson: JSON.stringify((d.blocks || []).slice(0, 40)).slice(0, 30000),
      tasksJson: JSON.stringify((d.tasks || []).slice(0, 60)).slice(0, 30000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveCloudYearGoal(
  uid: string,
  profileId: string,
  g: import('./yearPlanner').YearGoal
): Promise<void> {
  const path = `users/${uid}/profiles/${profileId}/yearGoals/${g.id}`;
  const ref = doc(db, 'users', uid, 'profiles', profileId, 'yearGoals', g.id);
  try {
    await setDoc(ref, {
      ownerId: uid,
      title: sanitizeText(g.title, 120).trim() || '2027 Goal',
      pillar: g.pillar,
      quarter: g.quarter,
      progress: Math.min(100, Math.max(0, Math.round(Number(g.progress) || 0))),
      targetDate: g.targetDate,
      done: Boolean(g.done),
      note: sanitizeText(g.note || '', 300),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudYearGoal(
  uid: string,
  profileId: string,
  goalId: string
): Promise<void> {
  const path = `users/${uid}/profiles/${profileId}/yearGoals/${goalId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'profiles', profileId, 'yearGoals', goalId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchCloudPlanner(
  uid: string,
  profileId: string
): Promise<{
  days: Record<string, import('./yearPlanner').DailyPlannerData>;
  goals: import('./yearPlanner').YearGoal[];
}> {
  const days: Record<string, import('./yearPlanner').DailyPlannerData> = {};
  const goals: import('./yearPlanner').YearGoal[] = [];

  try {
    const pSnap = await getDocs(
      query(
        collection(db, `users/${uid}/profiles/${profileId}/planner`),
        where('ownerId', '==', uid),
        limit(370)
      )
    );
    for (const d of pSnap.docs) {
      const data = d.data();
      let blocks: import('./yearPlanner').TimeBlock[] = [];
      let tasks: import('./yearPlanner').PlannerTask[] = [];
      try {
        if (typeof data.blocksJson === 'string') blocks = JSON.parse(data.blocksJson);
      } catch {
        // Ignore corrupt JSON
      }
      try {
        if (typeof data.tasksJson === 'string') tasks = JSON.parse(data.tasksJson);
      } catch {
        // Ignore corrupt JSON
      }
      days[d.id] = {
        dateKey: d.id,
        intention: String(data.intention || ''),
        focusMinutes: Number(data.focusMinutes || 0),
        pomodorosDone: Number(data.pomodorosDone || 0),
        blocks: Array.isArray(blocks) ? blocks : [],
        tasks: Array.isArray(tasks) ? tasks : [],
      };
    }
  } catch (err) {
    console.warn('Could not load planner subcollection:', err);
  }

  try {
    const gSnap = await getDocs(
      query(
        collection(db, `users/${uid}/profiles/${profileId}/yearGoals`),
        where('ownerId', '==', uid),
        limit(60)
      )
    );
    for (const d of gSnap.docs) {
      const data = d.data();
      goals.push({
        id: d.id,
        title: String(data.title || ''),
        pillar: data.pillar || 'fitness',
        quarter: data.quarter || 'Year',
        progress: Number(data.progress || 0),
        targetDate: String(data.targetDate || '2027-12-31'),
        done: Boolean(data.done),
        note: String(data.note || ''),
      });
    }
  } catch (err) {
    console.warn('Could not load yearGoals subcollection:', err);
  }

  return { days, goals };
}
