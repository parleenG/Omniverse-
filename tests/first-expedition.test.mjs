import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceFirstExpedition,
  FIRST_EXPEDITION_START,
  getFirstExpeditionObjective,
  normalizeFirstExpeditionState,
} from '../src/game/first-expedition.ts';

test('first expedition advances only when the current objective is completed', () => {
  let state = { ...FIRST_EXPEDITION_START };
  state = advanceFirstExpedition(state, { type: 'SHIP_LAUNCHED' });
  assert.equal(state.stage, 'GATHER_MATERIALS');

  for (let i = 0; i < 29; i += 1) {
    state = advanceFirstExpedition(state, { type: 'EARTH_RESOURCE_COLLECTED' });
  }
  assert.equal(state.stage, 'GATHER_MATERIALS');
  state = advanceFirstExpedition(state, { type: 'EARTH_RESOURCE_COLLECTED' });
  assert.equal(state.stage, 'BUILD_SHIP');
  assert.equal(state.materialsCollected, 30);
});

test('first expedition covers construction, launch, landing, sample and return', () => {
  let state = { ...FIRST_EXPEDITION_START, materialsCollected: 30, stage: 'BUILD_SHIP' as const };
  state = advanceFirstExpedition(state, { type: 'SHIP_CONSTRUCTED' });
  assert.equal(state.stage, 'LAUNCH');
  state = advanceFirstExpedition(state, { type: 'SHIP_LAUNCHED' });
  assert.equal(state.stage, 'LAND_ON_WORLD');
  state = advanceFirstExpedition(state, { type: 'PLANET_LANDED' });
  assert.equal(state.stage, 'COLLECT_SAMPLE');
  state = advanceFirstExpedition(state, { type: 'RARE_SAMPLE_COLLECTED' });
  assert.equal(state.stage, 'RETURN_TO_EARTH');
  assert.equal(state.samplesCollected, 1);
  state = advanceFirstExpedition(state, { type: 'EARTH_LANDED' });
  assert.equal(state.stage, 'COMPLETE');
  assert.match(getFirstExpeditionObjective(state), /COMPLETE/);
});

test('tutorial save restoration clamps counters and rejects unknown stages', () => {
  assert.deepEqual(normalizeFirstExpeditionState({
    stage: 'HACKED', materialsCollected: 999, samplesCollected: -8,
  }), { stage: 'GATHER_MATERIALS', materialsCollected: 30, samplesCollected: 0 });
  assert.deepEqual(normalizeFirstExpeditionState({
    stage: 'RETURN_TO_EARTH', materialsCollected: 17.8, samplesCollected: 1,
  }), { stage: 'RETURN_TO_EARTH', materialsCollected: 17, samplesCollected: 1 });
});
