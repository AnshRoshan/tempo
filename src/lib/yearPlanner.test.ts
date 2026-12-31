import assert from 'node:assert/strict';
import test from 'node:test';
import {
  blockDurationMins,
  build2027GoalsIcs,
  buildBalancedDayBlocks,
  buildDayIcs,
  buildYearPlanIcs,
  computeDayScheduleStats,
  computeYearOverview,
  findNextBlock,
  fromMinutes,
  MONTHS_2027,
  clamp2027Date,
  monthDateCells,
  is2027Date,
  yearHabitStats,
  hasFitnessActivity,
  hasPlannedDay,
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

test('full-year summary includes exactly 365 unique real local dates, aligned Monday first', () => {
  const months = MONTHS_2027.map(m => monthDateCells(m.idx));
  assert.ok(months.every(cells => cells.length === 42));
  const dates = months.flat().filter(Boolean);
  assert.equal(dates.length, 365);
  assert.equal(new Set(dates).size, 365);
  assert.equal(dates[0], '2027-01-01');
  assert.equal(dates.at(-1), '2027-12-31');
  assert.equal(months[0][4], '2027-01-01');
  assert.equal(months[1][0], '2027-02-01');
  assert.equal(is2027Date('2027-02-29'), false);
  assert.equal(clamp2027Date('2026-12-31'), '2027-01-01');
  assert.equal(clamp2027Date('2028-01-01'), '2027-12-31');
});

test('annual habit totals include December and exclude future, prior years and stale habits', () => {
  const logs = {
    '2026-12-31': {habits:{Read:true}},
    '2027-01-01': {habits:{Read:true,Walk:true}},
    '2027-11-30': {habits:{Old:true}},
    '2027-12-30': {habits:{Read:true}},
    '2027-12-31': {habits:{Walk:true}},
  };
  assert.deepEqual(yearHabitStats(logs, ['Read','Walk'], '2027-12-30'), {
    completed:[{habit:'Read',days:2},{habit:'Walk',days:1}], activeDays:2, checkIns:3
  });
  assert.equal(yearHabitStats(logs, ['Read','Walk'], '2027-12-31').checkIns, 4);
  assert.equal(yearHabitStats(logs, ['Read','Walk'], '2026-12-31').checkIns, 0);
});
test('rest and missed entries are not mislabeled fitness days', () => {
  assert.equal(hasFitnessActivity({status:'Rest'}),false);
  assert.equal(hasFitnessActivity({status:'Missed'}),false);
  assert.equal(hasFitnessActivity({status:'Partial'}),true);
  assert.equal(hasFitnessActivity({sets:{squat:[5]}}),true);
  assert.equal(hasPlannedDay(undefined),false);
  assert.equal(computeYearOverview({},[],{'2027-01-01':{status:'Rest'},'2027-01-02':{walk:'10'}}).fitnessActiveDays2027,1);
});

test('suggested schedules do not overlap for daytime, late or overnight work',()=>{
  for(const [workStart,workEnd,mob,train] of [['09:00','17:30','13:00','18:00'],['12:00','21:00','15:30','18:30'],['22:00','06:00','02:00','17:00']]){
    const blocks=buildBalancedDayBlocks(defaultProfile({workStart,workEnd,mob,train,study:true}));
    assert.ok(blocks.length>0);
    for(let i=0;i<blocks.length;i++){
      assert.ok(blockDurationMins(blocks[i])>0);
      if(i)assert.ok(blocks[i-1].end<=blocks[i].start);
    }
  }
});
test('annual ICS includes late-year blocks and goal deadlines without duplicate UIDs',()=>{
  const b={id:'shared',start:'09:00',end:'10:00',title:'Plan, review; repeat',category:'work' as const,done:false};
  const day=(dateKey:string)=>({dateKey,intention:'',focusMinutes:0,pomodorosDone:0,tasks:[],blocks:[b]});
  const result=buildYearPlanIcs({'2027-01-01':day('2027-01-01'),'2027-12-31':day('2027-12-31'),'2026-12-31':day('2026-12-31')},[
    {id:'g1',title:'Finish a project',pillar:'career',quarter:'Year',progress:0,targetDate:'2027-12-31',done:false}
  ]);
  assert.equal(result.match(/BEGIN:VEVENT/g)?.length,3);
  assert.ok(result.includes('DTSTAMP:'));
  assert.ok(result.includes('DTSTART:20271231T090000'));
  assert.ok(result.includes('DTEND;VALUE=DATE:20280101'));
  const ids=result.split(String.fromCharCode(13,10)).filter(l=>l.startsWith('UID:'));
  assert.equal(new Set(ids).size,3);
});
