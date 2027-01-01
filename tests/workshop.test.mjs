import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceWorkshopConstruction,
  canDepositWorkshopMaterials,
  depositWorkshopMaterials,
  workshopMaterialsReady,
} from '../src/game/workshop.ts';

test('workshop deposits only the outstanding required amount', () => {
  const inventory = { alloy: 20, crystal: 3, polymer: 8 };
  const first = depositWorkshopMaterials(inventory, { alloy: 4 }, { alloy: 12, crystal: 6, polymer: 8 });
  assert.deepEqual(first.inventory, { alloy: 12, crystal: 0, polymer: 0 });
  assert.deepEqual(first.deposits, { alloy: 12, crystal: 3, polymer: 8 });
  assert.deepEqual(first.submitted, { alloy: 8, crystal: 3, polymer: 8 });
  assert.equal(canDepositWorkshopMaterials(first.inventory, first.deposits, { alloy: 12, crystal: 6, polymer: 8 }), false);
});

test('workshop accepts partial deposits and preserves inventory when nothing can be submitted', () => {
  const inventory = { alloy: 2, crystal: 0 };
  const result = depositWorkshopMaterials(inventory, {}, { alloy: 12, crystal: 6 });
  assert.deepEqual(result.inventory, { alloy: 0, crystal: 0 });
  assert.deepEqual(result.deposits, { alloy: 2 });
  assert.deepEqual(depositWorkshopMaterials(result.inventory, result.deposits, { alloy: 12, crystal: 6 }).submitted, {});
  assert.equal(workshopMaterialsReady(result.deposits, { alloy: 12, crystal: 6 }), false);
});

test('workshop readiness requires every configured material threshold', () => {
  assert.equal(workshopMaterialsReady({ alloy: 12, crystal: 6 }, { alloy: 12, crystal: 6 }), true);
  assert.equal(workshopMaterialsReady({ alloy: 12, crystal: 5 }, { alloy: 12, crystal: 6 }), false);
  assert.equal(workshopMaterialsReady({}, {}), true);
});

test('construction timer clamps invalid values and advances only by non-negative time', () => {
  assert.equal(advanceWorkshopConstruction(14, 4), 10);
  assert.equal(advanceWorkshopConstruction(2, 5), 0);
  assert.equal(advanceWorkshopConstruction(-3, 1), 0);
  assert.equal(advanceWorkshopConstruction(8, -2), 8);
  assert.equal(advanceWorkshopConstruction(Number.NaN, 1), 0);
});
