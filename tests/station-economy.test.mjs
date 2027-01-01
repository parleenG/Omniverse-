import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canDockAtStation,
  canRepairAtStation,
  calculateStationRefuel,
  depositStationCargo,
  withdrawStationCargo,
  analyseStationSamples,
  canBuildStationModule,
  purchaseStationModule
} from '../src/game/orbital-station.ts';

test('docking requires both a safe range and a safe speed', () => {
  assert.equal(canDockAtStation(16, 4), true);
  assert.equal(canDockAtStation(16.01, 4), false);
  assert.equal(canDockAtStation(10, 4.01), false);
  assert.equal(canDockAtStation(-1, 0), false);
  assert.equal(canDockAtStation(Number.NaN, 0), false);
});


test('station repair requires docking, an installed bay, damage and exact materials', () => {
  assert.equal(canRepairAtStation(true, true, 99, 100, 4, 3), true);
  assert.equal(canRepairAtStation(false, true, 50, 50, 10, 10), false);
  assert.equal(canRepairAtStation(true, false, 50, 50, 10, 10), false);
  assert.equal(canRepairAtStation(true, true, 100, 100, 10, 10), false);
  assert.equal(canRepairAtStation(true, true, 50, 50, 3, 3), false);
  assert.equal(canRepairAtStation(true, true, 50, 50, 4, 2), false);
});

test('station refuelling spends two cells and caps fuel at tank capacity', () => {
  assert.deepEqual(calculateStationRefuel(60, 100, 4), { fuel: 100, energyCells: 2, changed: true });
  assert.deepEqual(calculateStationRefuel(90, 100, 2), { fuel: 100, energyCells: 0, changed: true });
  assert.deepEqual(calculateStationRefuel(100, 100, 4), { fuel: 100, energyCells: 4, changed: false });
  assert.deepEqual(calculateStationRefuel(20, 100, 1), { fuel: 20, energyCells: 1, changed: false });
});

test('cargo deposit transfers every rare sample without changing totals', () => {
  const result = depositStationCargo(
    { xenocrystal: 3, isotope: 2, biofibre: 5 },
    { xenocrystal: 1, isotope: 4, biofibre: 0 }
  );
  assert.deepEqual(result.inventory, { xenocrystal: 0, isotope: 0, biofibre: 0 });
  assert.deepEqual(result.storage, { xenocrystal: 4, isotope: 6, biofibre: 5 });
  assert.equal(result.transferred, 10);
});

test('cargo retrieval respects available hold capacity and preserves stored remainder', () => {
  const result = withdrawStationCargo(
    { xenocrystal: 1, isotope: 0, biofibre: 0 },
    { xenocrystal: 4, isotope: 3, biofibre: 2 },
    5
  );
  assert.deepEqual(result.inventory, { xenocrystal: 5, isotope: 1, biofibre: 0 });
  assert.deepEqual(result.storage, { xenocrystal: 0, isotope: 2, biofibre: 2 });
  assert.equal(result.transferred, 5);
});

test('cargo retrieval handles zero or negative free capacity safely', () => {
  const inventory = { xenocrystal: 0, isotope: 0, biofibre: 0 };
  const storage = { xenocrystal: 2, isotope: 2, biofibre: 2 };
  assert.equal(withdrawStationCargo(inventory, storage, 0).transferred, 0);
  assert.equal(withdrawStationCargo(inventory, storage, -4).transferred, 0);
});

test('science lab consumes the required samples and awards research only when affordable', () => {
  assert.deepEqual(analyseStationSamples({ xenocrystal: 3, isotope: 2, biofibre: 7 }), {
    storage: { xenocrystal: 1, isotope: 0, biofibre: 7 },
    researchAwarded: 8
  });
  assert.equal(analyseStationSamples({ xenocrystal: 1, isotope: 9, biofibre: 0 }), null);
  assert.equal(analyseStationSamples({ xenocrystal: 9, isotope: 1, biofibre: 0 }), null);
});


test('station module construction enforces ship, Earth, one-time and command-core gates', () => {
  const modules = { CORE: 0, FUEL_DEPOT: 0, REPAIR_BAY: 0, CARGO_VAULT: 0, SCIENCE_LAB: 0 };
  const inventory = { alloy: 100, crystal: 100, polymer: 100, energyCell: 100, xenocrystal: 100, isotope: 100, biofibre: 100 };
  assert.equal(canBuildStationModule('CORE', modules, inventory, false, true), false);
  assert.equal(canBuildStationModule('CORE', modules, inventory, true, false), false);
  assert.equal(canBuildStationModule('FUEL_DEPOT', modules, inventory, true, true), false);
  assert.equal(canBuildStationModule('CORE', modules, inventory, true, true), true);
});

test('station module purchase charges exact materials and installs only one module', () => {
  const modules = { CORE: 0, FUEL_DEPOT: 0, REPAIR_BAY: 0, CARGO_VAULT: 0, SCIENCE_LAB: 0 };
  const inventory = { alloy: 20, crystal: 12, polymer: 14, energyCell: 8, xenocrystal: 0, isotope: 0, biofibre: 0 };
  const result = purchaseStationModule('CORE', modules, inventory, true, true);
  assert.ok(result);
  assert.deepEqual(result.modules, { CORE: 1, FUEL_DEPOT: 0, REPAIR_BAY: 0, CARGO_VAULT: 0, SCIENCE_LAB: 0 });
  assert.deepEqual(result.inventory, { alloy: 0, crystal: 0, polymer: 0, energyCell: 0, xenocrystal: 0, isotope: 0, biofibre: 0 });
  assert.equal(purchaseStationModule('CORE', result.modules, result.inventory, true, true), null);
  assert.equal(purchaseStationModule('SCIENCE_LAB', result.modules, result.inventory, true, true), null);
});
