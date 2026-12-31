import { test } from 'node:test';
import assert from 'node:assert/strict';
import {accountStorageKey} from './accountStorage';
test('guest, two accounts and all storage areas use separate keys', () => {
 const bases=['tempo.store','tempo.extras','tempo.planner','tempo.backup'];
 const keys=bases.flatMap(base=>[accountStorageKey(base),accountStorageKey(base,'A'),accountStorageKey(base,'B')]);
 assert.equal(new Set(keys).size, keys.length);
 for(const base of bases) assert.equal(accountStorageKey(base),base);
});
