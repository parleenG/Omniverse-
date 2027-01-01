import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHIP_BLUEPRINTS,
  STARTER_BLUEPRINT_ID,
  getBlueprintUnlockTier,
  getMaterialSearchIntel,
  getShipBlueprint,
} from '../src/game/ship-blueprints.ts';

test('blueprint catalogue contains 120 unique, addressable designs', () => {
  assert.equal(SHIP_BLUEPRINTS.length, 120);
  const ids = SHIP_BLUEPRINTS.map((blueprint) => blueprint.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(getShipBlueprint(STARTER_BLUEPRINT_ID).id, STARTER_BLUEPRINT_ID);
  assert.equal(getShipBlueprint('missing-blueprint').id, STARTER_BLUEPRINT_ID);
});

test('every blueprint has valid progression and positive performance stats', () => {
  for (const blueprint of SHIP_BLUEPRINTS) {
    assert.ok(blueprint.tier >= 0 && blueprint.tier <= 10, blueprint.id);
    assert.equal(getBlueprintUnlockTier(blueprint), blueprint.tier);
    for (const stat of ['speed', 'fuel', 'cargo', 'durability', 'range']) {
      assert.ok(Number.isFinite(blueprint[stat]) && blueprint[stat] > 0, `${blueprint.id}: ${stat}`);
    }
  }
});

test('every blueprint material requirement is a positive integer', () => {
  for (const blueprint of SHIP_BLUEPRINTS) {
    for (const [material, amount] of Object.entries(blueprint.materials)) {
      assert.ok(Number.isInteger(amount) && amount > 0, `${blueprint.id}: ${material}`);
    }
  }
});

test('variant material costs never decrease within a blueprint family', () => {
  for (let familyIndex = 0; familyIndex < 12; familyIndex += 1) {
    const family = SHIP_BLUEPRINTS.slice(familyIndex * 10, familyIndex * 10 + 10);
    const materials = new Set(family.flatMap((blueprint) => Object.keys(blueprint.materials)));
    for (const material of materials) {
      for (let variant = 1; variant < family.length; variant += 1) {
        const previous = family[variant - 1].materials[material] ?? 0;
        const current = family[variant].materials[material] ?? 0;
        assert.ok(current >= previous, `${family[variant].id}: ${material} cost decreased`);
      }
    }
  }
});

test('regional material intel gives broad search guidance without exact coordinates', () => {
  const materials = ['alloy', 'crystal', 'polymer', 'energyCell', 'xenocrystal', 'isotope', 'biofibre'];
  for (const material of materials) {
    const intel = getMaterialSearchIntel(material);
    assert.ok(intel.includes('search broadly'), material);
    assert.doesNotMatch(intel, /-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?/, material);
  }
});
