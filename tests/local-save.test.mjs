import test from 'node:test';
import assert from 'node:assert/strict';
import { readJsonSave, readStorageString, writeJsonSave } from '../src/game/local-save.ts';

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    values
  };
}

test('save reader returns parsed object and tolerates missing or malformed values', () => {
  const storage = memoryStorage({ good: '{"credits":12}', bad: '{oops', array: '[1,2]' });
  assert.deepEqual(readJsonSave('good', () => storage), { credits: 12 });
  assert.deepEqual(readJsonSave('missing', () => storage), {});
  assert.deepEqual(readJsonSave('bad', () => storage), {});
  assert.deepEqual(readJsonSave('array', () => storage), {});
});

test('save reader handles storage access being blocked', () => {
  assert.deepEqual(readJsonSave('save', () => { throw new Error('SecurityError'); }), {});
});


test('ship preference reads safely when browser storage is unavailable', () => {
  const storage = memoryStorage({ ship: 'SCOUT' });
  assert.equal(readStorageString('ship', () => storage), 'SCOUT');
  assert.equal(readStorageString('missing', () => storage), null);
  assert.equal(readStorageString('ship', () => { throw new Error('SecurityError'); }), null);
});

test('save writer serializes snapshots and reports unavailable storage', () => {
  const storage = memoryStorage();
  assert.equal(writeJsonSave('slot', { credits: 7 }, () => storage), true);
  assert.equal(storage.getItem('slot'), '{"credits":7}');
  assert.equal(writeJsonSave('slot', { credits: 8 }, () => { throw new Error('SecurityError'); }), false);
});
