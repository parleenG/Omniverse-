import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceFirstExpedition,
  FIRST_EXPEDITION_START,
  getFirstExpeditionObjective,
  getFirstExpeditionEngineerDialogue,
  normalizeFirstExpeditionState,
} from '../src/game/first-expedition.ts';

test('first expedition requires the exact starter material mix, not only a total count', () => {
  let state = { ...FIRST_EXPEDITION_START, starterMaterials: { ...FIRST_EXPEDITION_START.starterMaterials } };
  for (let i = 0; i < 30; i += 1) {
    state = advanceFirstExpedition(state, { type: 'EARTH_RESOURCE_COLLECTED', material: 'alloy' });
  }
  assert.equal(state.stage, 'GATHER_MATERIALS');
  assert.equal(state.starterMaterials.alloy, 12);
  for (const [material, amount] of Object.entries({ crystal: 6, polymer: 8, energyCell: 4 })) {
    for (let i = 0; i < amount; i += 1) {
      state = advanceFirstExpedition(state, { type: 'EARTH_RESOURCE_COLLECTED', material });
    }
  }
  assert.equal(state.stage, 'BUILD_SHIP');
  assert.equal(state.materialsCollected, 30);
});

test('first expedition covers construction, launch, landing, sample and return', () => {
  let state = normalizeFirstExpeditionState({
    stage: 'BUILD_SHIP',
    starterMaterials: { alloy: 12, crystal: 6, polymer: 8, energyCell: 4 }
  });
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

test('tutorial save restoration clamps each material and rejects unknown stages', () => {
  assert.deepEqual(normalizeFirstExpeditionState({
    stage: 'HACKED',
    starterMaterials: { alloy: 999, crystal: -8, polymer: 2.8, energyCell: 'bad' },
    samplesCollected: -8,
  }), {
    stage: 'GATHER_MATERIALS',
    materialsCollected: 14,
    starterMaterials: { alloy: 12, crystal: 0, polymer: 2, energyCell: 0 },
    samplesCollected: 0
  });
});


test('engineer guidance changes with the active expedition objective', () => {
  const gather = normalizeFirstExpeditionState({});
  assert.match(getFirstExpeditionEngineerDialogue(gather), /12 alloy/);
  const launch = normalizeFirstExpeditionState({ stage: 'LAUNCH' });
  assert.match(getFirstExpeditionEngineerDialogue(launch), /pilot manually/);
  const returnHome = normalizeFirstExpeditionState({ stage: 'RETURN_TO_EARTH' });
  assert.match(getFirstExpeditionEngineerDialogue(returnHome), /bring your ship home/);
});
