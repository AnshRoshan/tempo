import assert from 'node:assert/strict';
import test from 'node:test';
import {defaultProfile,blankDayLog,exportProfileBackup} from './tempoLogic';
import {blankDailyPlanner} from './yearPlanner';
import {exportYearProfile,readYearProfile} from './yearBackup';

test('portable backup retains late-year habits, plans and resolutions under a new ID',()=>{
  const profile=defaultProfile({id:'original',habits:['Read'],logs:{'2027-12-31':{...blankDayLog(),habits:{Read:true}}}});
  const day={...blankDailyPlanner('2027-12-31'),intention:'Review the year'};
  const original=exportYearProfile(profile,{'2027-12-31':day},[{id:'g1',title:'Read 12 books',pillar:'learning',quarter:'Year',progress:75,targetDate:'2027-12-31',done:false}]);
  const {profile:copy,planner}=readYearProfile(JSON.parse(JSON.stringify(original)));
  assert.notEqual(copy.id,profile.id);
  assert.equal(copy.logs['2027-12-31'].habits.Read,true);
  assert.equal(planner.days['2027-12-31'].intention,day.intention);
  assert.equal(planner.goals[0].progress,75);
});
test('legacy v2 backup still imports and invalid planner input is rejected',()=>{
  const p=defaultProfile({id:'legacy'});
  assert.deepEqual(readYearProfile(exportProfileBackup(p)).planner,{days:{},goals:[]});
  const invalid={...exportYearProfile(p,{},[]),planner2027:{version:1,days:{'2027-02-29':blankDailyPlanner('2027-02-29')},goals:[]}};
  assert.throws(()=>readYearProfile(invalid),/date/);
  const bad={...exportYearProfile(p,{},[]),planner2027:{version:1,days:{},goals:[{id:'g',pillar:'__proto__'}]}};
  assert.throws(()=>readYearProfile(bad),/category/);
});
