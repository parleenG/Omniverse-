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


test('numeric save records whitelist keys and clamp invalid or extreme values', async () => {
  const { sanitizeNumericRecord } = await import('../src/game/local-save.ts');
  assert.deepEqual(
    sanitizeNumericRecord({ alloy: 12.8, crystal: -5, polymer: 1e12, unknown: 99, energyCell: NaN }, ['alloy', 'crystal', 'polymer', 'energyCell'], 500),
    { alloy: 12, crystal: 0, polymer: 500 }
  );
});

test('nested workshop deposits reject unknown blueprints and malformed material values', async () => {
  const { sanitizeNestedNumberMap } = await import('../src/game/local-save.ts');
  assert.deepEqual(
    sanitizeNestedNumberMap({
      'wayfarer-01': { alloy: 4.9, crystal: -2, exploit: 100 },
      'unknown-ship': { alloy: 999 },
      'comet-01': 'invalid'
    }, ['wayfarer-01', 'comet-01'], ['alloy', 'crystal']),
    { 'wayfarer-01': { alloy: 4, crystal: 0 } }
  );
});

test('index and string collections are deduplicated and bounded', async () => {
  const { sanitizeIndexArray, sanitizeIndexMap, sanitizeStringArray } = await import('../src/game/local-save.ts');
  assert.deepEqual(sanitizeIndexArray([0, 2, 2, -1, 4, 1.5, '3'], 4), [0, 2]);
  assert.deepEqual(sanitizeIndexMap({ moon: [1, 1, 99, -1], bad: 'oops' }, 5), { moon: [1] });
  assert.deepEqual(sanitizeStringArray(['Europa', 'Europa', '', 2, 'Mars'], 10, 20), ['Europa', 'Mars']);
});

test('ship configurations and fleet states are normalized to supported ranges', async () => {
  const { sanitizeConfiguration, sanitizeFleetShipStates } = await import('../src/game/local-save.ts');
  assert.deepEqual(sanitizeConfiguration({ speed: 99, fuel: -1, cargo: 1.9, durability: 'bad' }), {
    speed: 2, fuel: 0, cargo: 1, durability: 0
  });
  assert.deepEqual(sanitizeFleetShipStates({
    'wayfarer-01': {
      shipClass: 'SCOUT', configuration: { speed: 1, fuel: 1, cargo: 1, durability: 1 },
      fuel: 99999999, hullIntegrity: 180, engineTier: 9, fuelTankTier: -1,
      scannerTier: 2, suitTier: 1, suitIntegrity: 40
    },
    'comet-01': { shipClass: 'HACKED' },
    'not-a-blueprint': { shipClass: 'EXPLORER' }
  }, ['wayfarer-01', 'comet-01']), {
    'wayfarer-01': {
      shipClass: 'SCOUT', configuration: { speed: 1, fuel: 1, cargo: 1, durability: 1 },
      fuel: 1000000, hullIntegrity: 100, engineTier: 3, fuelTankTier: 0,
      scannerTier: 2, suitTier: 1, suitIntegrity: 40
    }
  });
});


test('versioned save selection prefers the current schema and migrates legacy snapshots', async () => {
  const { chooseVersionedSave } = await import('../src/game/local-save.ts');
  const current = { schemaVersion: 2, credits: 25 };
  const legacy = { credits: 10 };
  assert.deepEqual(chooseVersionedSave(current, legacy, 2), { snapshot: current, migrated: false });
  assert.deepEqual(chooseVersionedSave({}, legacy, 2), { snapshot: legacy, migrated: true });
  assert.deepEqual(chooseVersionedSave({ credits: 7 }, {}, 2), { snapshot: { credits: 7 }, migrated: true });
  assert.deepEqual(chooseVersionedSave({ schemaVersion: 3, credits: 7 }, legacy, 2), { snapshot: {}, migrated: false });
});
