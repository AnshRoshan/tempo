import assert from 'node:assert/strict';
import test from 'node:test';
import {
  blockDurationMins,
  build2027GoalsIcs,
  buildBalancedDayBlocks,
  buildDayIcs,
  computeDayScheduleStats,
  computeYearOverview,
  findNextBlock,
  fromMinutes,
  MONTHS_2027,
  sortTimeBlocks,
  toMinutes,
} from './yearPlanner';
import { defaultProfile } from './tempoLogic';

test('MONTHS_2027 covers all 12 months and 365 days', () => {
  assert.equal(MONTHS_2027.length, 12);
  const totalDays = MONTHS_2027.reduce((s, m) => s + m.daysInMonth, 0);
  assert.equal(totalDays, 365);
  assert.equal(MONTHS_2027[0].quarter, 'Q1');
  assert.equal(MONTHS_2027[11].quarter, 'Q4');
});

test('time helpers and balanced day generator create sorted valid schedule blocks', () => {
  assert.equal(toMinutes('09:30'), 570);
  assert.equal(fromMinutes(570), '09:30');
  assert.equal(blockDurationMins({ start: '09:00', end: '11:00' }), 120);

  const prof = defaultProfile({ workStart: '09:00', workEnd: '17:30', study: true, train: '18:00' });
  const blocks = buildBalancedDayBlocks(prof);
  assert.ok(blocks.length >= 8);
  assert.ok(blocks.some((b) => b.category === 'study'));
  assert.ok(blocks.some((b) => b.category === 'fitness'));
  assert.ok(blocks.some((b) => b.category === 'focus'));

  for (let i = 1; i < blocks.length; i++) {
    assert.ok(blocks[i].start >= blocks[i - 1].start, 'blocks must be chronologically sorted');
  }
});

test('findNextBlock, computeDayScheduleStats, and computeYearOverview aggregate correctly', () => {
  const blocks = sortTimeBlocks([
    { id: 'b2', start: '14:00', end: '15:00', title: 'Review', category: 'work', done: false },
    { id: 'b1', start: '09:00', end: '10:00', title: 'Focus', category: 'focus', done: true },
  ]);
  const next = findNextBlock(blocks, '11:30');
  assert.equal(next?.id, 'b2');

  const day = {
    dateKey: '2027-01-05',
    intention: 'Ship clean work',
    focusMinutes: 50,
    pomodorosDone: 2,
    blocks,
    tasks: [
      { id: 't1', title: 'Task 1', priority: 'high' as const, category: 'focus' as const, done: true, isTop3: true, estMins: 25 },
      { id: 't2', title: 'Task 2', priority: 'medium' as const, category: 'work' as const, done: false, isTop3: true, estMins: 30 },
    ],
  };
  const dStats = computeDayScheduleStats(day);
  assert.equal(dStats.totalScheduledMins, 120);
  assert.equal(dStats.doneBlocks, 1);
  assert.equal(dStats.doneTasks, 1);
  assert.equal(dStats.top3.length, 2);

  const overview = computeYearOverview(
    { '2027-01-05': day },
    [
      { id: 'g1', title: 'Run 5K', pillar: 'fitness', quarter: 'Q1', progress: 100, targetDate: '2027-03-31', done: true },
      { id: 'g2', title: 'Read 12 books', pillar: 'learning', quarter: 'Year', progress: 25, targetDate: '2027-12-31', done: false },
    ],
    { '2027-01-05': { status: 'Complete', mins: '25' } }
  );
  assert.equal(overview.plannedDays, 1);
  assert.equal(overview.totalFocusMins, 50);
  assert.equal(overview.goalsDone, 1);
  assert.equal(overview.avgGoalProgress, 63);
  assert.equal(overview.fitnessActiveDays2027, 1);
});

test('ICS exporters produce valid VCALENDAR outputs', () => {
  const dayIcs = buildDayIcs('2027-01-01', [
    { id: 'b1', start: '09:00', end: '10:30', title: 'Deep work', category: 'focus', done: false },
  ]);
  assert.ok(dayIcs.includes('BEGIN:VCALENDAR'));
  assert.ok(dayIcs.includes('DTSTART:20270101T090000'));

  const goalIcs = build2027GoalsIcs([
    { id: 'g1', title: 'Finish marathon', pillar: 'fitness', quarter: 'Q4', progress: 40, targetDate: '2027-11-15', done: false },
  ]);
  assert.ok(goalIcs.includes('DTSTART;VALUE=DATE:20271115'));
  assert.ok(goalIcs.includes('END:VCALENDAR'));
});
