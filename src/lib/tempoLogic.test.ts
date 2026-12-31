import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  blankDayLog,
  buildScheduleIcs,
  cleanDayLog,
  cleanProfile,
  computeDayPlan,
  computeProgressStats,
  computeProteinRange,
  defaultProfile,
  exportProfileBackup,
  exportProfileToCsv,
  importBackupPayload,
  isValidDateKey,
  lastSevenDaysSeries,
  phaseOfDay,
  validateProfileDraft,
} from './tempoLogic';

test('date validation and day arithmetic work across month boundaries', () => {
  assert.equal(isValidDateKey('2027-01-31'), true);
  assert.equal(isValidDateKey('2027-02-30'), false);
  assert.equal(isValidDateKey('1999-12-31'), false);
  assert.equal(addDays('2027-01-31', 1), '2027-02-01');
  assert.equal(addDays('2027-03-01', -1), '2027-02-28');
});

test('phase mapping and day plan respect safety holds and walking mode', () => {
  assert.equal(phaseOfDay(1), 0);
  assert.equal(phaseOfDay(14), 0);
  assert.equal(phaseOfDay(15), 1);
  assert.equal(phaseOfDay(43), 2);
  assert.equal(phaseOfDay(71), 3);

  const strengthProfile = defaultProfile({
    start: '2027-01-04', // Monday
    pair: '1,5',
    safety: 'none',
    routine: 'strength',
    goal: 'strength',
  });
  const monPlan = computeDayPlan('2027-01-04', strengthProfile);
  assert.equal(monPlan.kind, 'strength');
  assert.equal(monPlan.sets, 1);

  const tuePlan = computeDayPlan('2027-01-05', strengthProfile);
  assert.equal(tuePlan.kind, 'walk');

  const flaggedProfile = { ...strengthProfile, safety: 'unsure' as const };
  assert.equal(computeDayPlan('2027-01-04', flaggedProfile).kind, 'hold');

  const gateProfile = { ...strengthProfile, gate: true };
  assert.equal(computeDayPlan('2027-02-07', gateProfile).kind, 'protected');
});

test('sanitization blocks out-of-range numbers, unknown habits, and invalid sets', () => {
  const log = cleanDayLog(
    {
      mins: 9999,
      walk: -5,
      breaks: 120,
      energy: 'InvalidEnergy',
      status: 'Complete',
      notes: 'a'.repeat(1500),
      sets: {
        squat: [8, 120, 0, 5],
        evilKey: [5, 5],
      },
      habits: {
        Walk: true,
        Injected: true,
      },
    },
    ['Walk']
  );

  assert.equal(log.mins, '600');
  assert.equal(log.walk, '0');
  assert.equal(log.breaks, 60);
  assert.equal(log.energy, '');
  assert.equal(log.status, 'Complete');
  assert.equal(log.notes.length, 1200);
  assert.deepEqual(log.sets.squat, [8]);
  assert.equal(log.sets.evilKey, undefined);
  assert.deepEqual(log.habits, { Walk: true });
});

test('backup export and round-trip import preserve profile and legacy v1 format', () => {
  const profile = defaultProfile({
    name: 'Alex',
    start: '2027-01-04',
    logs: {
      '2027-01-04': {
        ...blankDayLog(),
        mins: '18',
        walk: '12',
        status: 'Complete',
        sets: { squat: [6, 7] },
      },
    },
  });
  const backup = exportProfileBackup(profile);
  const restored = importBackupPayload(backup);
  assert.equal(restored.name, 'Alex');
  assert.equal(restored.logs['2027-01-04']?.mins, '18');
  assert.deepEqual(restored.logs['2027-01-04']?.sets.squat, [6, 7]);

  const legacy = importBackupPayload({
    version: 1,
    logs: {
      '2027-01-05': {
        minutes: 20,
        walk: 10,
        status: 'strength',
        exercises: { squat: '8,8' },
      },
    },
    measurements: {
      '2027-01-05': { weight: 72.5, waist: 82 },
    },
  });
  assert.equal(legacy.name, 'Legacy journal');
  assert.equal(legacy.logs['2027-01-05']?.status, 'Complete');
  assert.equal(legacy.logs['2027-01-05']?.weight, '72.5');
});

test('progress stats, protein range, CSV, and ICS exports produce valid outputs', () => {
  const profile = cleanProfile({
    name: 'Sam, Runner',
    start: '2027-01-01',
    logs: {
      '2027-01-01': { mins: '20', walk: '10', breaks: 3, status: 'Complete', sets: { squat: [8, 8] } },
      '2027-01-02': { mins: '0', walk: '15', breaks: 1, status: 'Complete' },
    },
  });
  const stats = computeProgressStats(profile);
  assert.equal(stats.daysLogged, 2);
  assert.equal(stats.totalMinutes, 45);
  assert.equal(stats.totalSets, 2);
  assert.equal(stats.totalBreaks, 4);

  const series = lastSevenDaysSeries(profile, '2027-01-02');
  assert.equal(series.length, 7);
  assert.equal(series[5].minutes, 30);
  assert.equal(series[6].minutes, 15);

  assert.deepEqual(computeProteinRange(70), { low: 84, high: 112 });
  assert.equal(computeProteinRange(''), null);

  const csv = exportProfileToCsv(profile);
  assert.ok(csv.includes('2027-01-01,1,Complete'));

  const ics = buildScheduleIcs(profile);
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('RRULE:FREQ=DAILY;COUNT=90'));

  assert.ok(validateProfileDraft({ name: '   ', workStart: '09:00', workEnd: '17:00', start: '2027-01-01' }, 0));
  assert.ok(validateProfileDraft({ name: 'A', workStart: '09:00', workEnd: '09:00', start: '2027-01-01' }, 1));
  assert.equal(validateProfileDraft({ name: 'A', workStart: '09:00', workEnd: '17:00', start: '2027-01-01' }, 1), null);
});
