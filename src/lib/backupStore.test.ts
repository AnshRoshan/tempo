import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeChecksum,
  createSnapshot,
  upsertRollingSnapshot,
  verifySnapshot,
} from './backupStore.ts';
import { defaultProfile } from './tempoLogic.ts';
import { defaultYearPlannerState } from './yearPlanner.ts';

test('createSnapshot and verifySnapshot detect tampering accurately', () => {
  const prof = defaultProfile({ id: 'home', name: 'Main' });
  const store = { version: 2 as const, active: 'home', theme: 'light' as const, profiles: { home: prof } };
  const planner = defaultYearPlannerState();
  const snap = createSnapshot(store, planner, 'Auto daily backup');

  assert.equal(verifySnapshot(snap), true);
  assert.equal(snap.profileCount, 1);
  assert.equal(computeChecksum('abc'), computeChecksum('abc'));

  const tampered = structuredClone(snap);
  tampered.payload.store.theme = 'dark';
  assert.equal(verifySnapshot(tampered), false);
});

test('upsertRollingSnapshot dedupes same-day auto backups and enforces cap', () => {
  const prof = defaultProfile({ id: 'home', name: 'Main' });
  const store = { version: 2 as const, active: 'home', theme: 'light' as const, profiles: { home: prof } };
  const planner = defaultYearPlannerState();

  const a1 = createSnapshot(store, planner, 'Auto daily backup', new Date('2027-01-01T08:00:00Z'));
  const a2 = createSnapshot(store, planner, 'Auto daily backup', new Date('2027-01-01T12:00:00Z'));
  let list = upsertRollingSnapshot([], a1, true, 3);
  list = upsertRollingSnapshot(list, a2, true, 3);
  assert.equal(list.length, 1);
  assert.equal(list[0].id, a2.id);

  const m1 = { ...createSnapshot(store, planner, 'Manual save 1'), dateKey: '2027-01-02' };
  const m2 = { ...createSnapshot(store, planner, 'Manual save 2'), dateKey: '2027-01-03' };
  const m3 = { ...createSnapshot(store, planner, 'Manual save 3'), dateKey: '2027-01-04' };
  list = upsertRollingSnapshot(list, m1, false, 3);
  list = upsertRollingSnapshot(list, m2, false, 3);
  list = upsertRollingSnapshot(list, m3, false, 3);
  assert.equal(list.length, 3);
});
