import { accountStorageKey } from './accountStorage';
import type { LocalStoreState } from './tempoTypes';
import type { YearPlannerState } from './yearPlanner';
import { todayKey } from './tempoLogic';

export interface BackupSnapshot {
  id: string;
  dateKey: string;
  createdAtIso: string;
  label: string;
  checksum: string;
  profileCount: number;
  plannerDaysCount: number;
  goalsCount: number;
  sizeBytes: number;
  payload: {
    store: LocalStoreState;
    planner: YearPlannerState;
  };
}

export const BACKUP_STORAGE_KEY = 'tempo.auto.backups.v1';
export const MAX_BACKUP_SNAPSHOTS = 5;

/** Deterministic lightweight FNV-1a checksum to verify backup integrity before restore. */
export function computeChecksum(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function createSnapshot(
  store: LocalStoreState,
  planner: YearPlannerState,
  label = 'Auto daily backup',
  now = new Date()
): BackupSnapshot {
  const dateKey = todayKey();
  const payload = { store, planner };
  const serialized = JSON.stringify(payload);
  const checksum = computeChecksum(serialized);
  const plannerDaysCount = Object.values(planner.daysByProfile).reduce(
    (sum, days) => sum + Object.keys(days).length,
    0
  );
  const goalsCount = Object.values(planner.goalsByProfile).reduce(
    (sum, goals) => sum + goals.length,
    0
  );
  return {
    id: `bk-${dateKey}-${now.getTime().toString(36)}`,
    dateKey,
    createdAtIso: now.toISOString(),
    label: label.slice(0, 48),
    checksum,
    profileCount: Object.keys(store.profiles).length,
    plannerDaysCount,
    goalsCount,
    sizeBytes: serialized.length,
    payload,
  };
}

export function upsertRollingSnapshot(
  existing: BackupSnapshot[],
  next: BackupSnapshot,
  dedupeSameDay = false,
  maxKeep = MAX_BACKUP_SNAPSHOTS
): BackupSnapshot[] {
  const base = dedupeSameDay
    ? existing.filter((s) => !(s.dateKey === next.dateKey && s.label.startsWith('Auto')))
    : existing;
  return [next, ...base].slice(0, Math.max(1, maxKeep));
}

export function verifySnapshot(snap: BackupSnapshot): boolean {
  try {
    if (!snap || !snap.payload || !snap.payload.store || !snap.payload.planner) return false;
    return computeChecksum(JSON.stringify(snap.payload)) === snap.checksum;
  } catch {
    return false;
  }
}

export function loadBackupSnapshots(uid?: string): BackupSnapshot[] {
  try {
    const raw = localStorage.getItem(accountStorageKey(BACKUP_STORAGE_KEY, uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_BACKUP_SNAPSHOTS).filter((s) => s && typeof s.id === 'string' && s.payload);
  } catch {
    return [];
  }
}

export function saveBackupSnapshots(snapshots: BackupSnapshot[], uid?: string): boolean {
  try {
    localStorage.setItem(accountStorageKey(BACKUP_STORAGE_KEY, uid), JSON.stringify(snapshots.slice(0, MAX_BACKUP_SNAPSHOTS)));
    return true;
  } catch {
    return false;
  }
}
