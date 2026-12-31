import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateBmrTdee,
  calculateHrZones,
  computeElevationGainM,
  computeMilestones,
  computeReadinessScore,
  computeSleepHours,
  computeStreaks,
  estimateKcal,
  estimateOneRepMax,
  generateGpx,
  haversineKm,
  parseGoogleFitCsv,
  parseGpxPoints,
  totalRouteDistanceKm,
} from './fitnessTools';
import { defaultProfile, blankDayLog } from './tempoLogic';

test('haversineKm and totalRouteDistanceKm compute realistic GPS distance', () => {
  const d = haversineKm(28.6139, 77.209, 28.6229, 77.209); // ~1 km north
  assert.ok(d > 0.95 && d < 1.05, `expected ~1km, got ${d}`);

  const total = totalRouteDistanceKm([
    { lat: 28.6139, lng: 77.209, alt: 210, t: 1000 },
    { lat: 28.6184, lng: 77.209, alt: 214, t: 2000 },
    { lat: 28.6229, lng: 77.209, alt: 212, t: 3000 },
  ]);
  assert.ok(total > 0.95 && total < 1.05);
  assert.equal(
    computeElevationGainM([
      { lat: 0, lng: 0, alt: 100, t: 1 },
      { lat: 0, lng: 0, alt: 105, t: 2 },
      { lat: 0, lng: 0, alt: 103, t: 3 },
      { lat: 0, lng: 0, alt: 110, t: 4 },
    ]),
    12
  );
});

test('estimateKcal, calculateBmrTdee, HR zones, and 1RM produce valid numbers', () => {
  const kcal = estimateKcal('run', 1800, 70);
  assert.equal(kcal, 315);

  const bmr = calculateBmrTdee({ weightKg: 70, heightCm: 175, age: 30, sex: 'male', activityFactor: 1.55 });
  assert.ok(bmr !== null);
  assert.equal(bmr!.bmr, 1649);
  assert.equal(bmr!.bmiCategory, 'Typical range');

  const zones = calculateHrZones(30);
  assert.equal(zones.length, 5);
  assert.equal(zones[4].max, 190);

  assert.equal(estimateOneRepMax(100, 10), 133.3);
});

test('GPX roundtrip preserves coordinates and title', () => {
  const gpx = generateGpx({
    id: 'act-1',
    dateKey: '2027-01-01',
    type: 'walk',
    title: 'New Year Morning Walk',
    source: 'gps',
    durationSec: 600,
    distanceKm: 1.0,
    kcal: 50,
    points: [
      { lat: 12.9716, lng: 77.5946, alt: 920, t: Date.parse('2027-01-01T07:00:00Z') },
      { lat: 12.9756, lng: 77.5946, alt: 924, t: Date.parse('2027-01-01T07:10:00Z') },
    ],
    createdAt: '2027-01-01T07:10:00Z',
  });
  const parsed = parseGpxPoints(gpx);
  assert.equal(parsed.title, 'New Year Morning Walk');
  assert.equal(parsed.dateKey, '2027-01-01');
  assert.equal(parsed.points.length, 2);
  assert.equal(parsed.points[0].alt, 920);
});

test('parseGoogleFitCsv parses Google Fit daily metrics CSV safely', () => {
  const csv = [
    'Date,Move Minutes count,Calories (kcal),Distance (m),Step count',
    '2027-01-01,42,2150,4850,6420',
    'bad-row,10,100,100,100',
    '2027-01-02,65,2480,7200,9850',
  ].join('\n');
  const rows = parseGoogleFitCsv(csv);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].steps, 6420);
  assert.equal(rows[0].distanceKm, 4.85);
  assert.equal(rows[1].activeMinutes, 65);
});

test('sleep hours, readiness score, streaks, and milestones compute accurately', () => {
  assert.equal(computeSleepHours('23:00', '07:00'), 8);
  assert.equal(computeSleepHours('00:30', '07:00'), 6.5);

  const ready = computeReadinessScore({
    sleepHours: 8,
    sleepQuality: 5,
    soreness: 1,
    stress: 1,
    motivation: 5,
  });
  assert.equal(ready.score, 100);
  assert.equal(ready.label, 'Ready to push');

  const p = defaultProfile({ start: '2027-01-01' });
  p.logs['2027-01-01'] = { ...blankDayLog(), status: 'Complete', mins: '25' };
  p.logs['2027-01-02'] = { ...blankDayLog(), status: 'Complete', walk: '80' };
  const s = computeStreaks(p, '2027-01-02');
  assert.equal(s.current, 2);
  assert.equal(s.best, 2);

  const badges = computeMilestones(p, [], {});
  assert.equal(badges.find((b) => b.id === 'first-step')?.unlocked, true);
  assert.equal(badges.find((b) => b.id === 'mins-100')?.unlocked, true);
  assert.equal(badges.find((b) => b.id === 'week-one')?.unlocked, false);
});
