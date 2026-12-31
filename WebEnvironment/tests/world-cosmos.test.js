import test from 'node:test';
import assert from 'node:assert/strict';
import { generateUniverseSector, generateUniverseNeighborhood, generateMultiverseCatalog, civilizationLabel } from '../world-cosmos.js';

test('same sector coordinates and seed produce identical catalogues', () => {
  const a = generateUniverseSector({ seed: 90210, x: -2, y: 1, z: 4 });
  const b = generateUniverseSector({ seed: 90210, x: -2, y: 1, z: 4 });
  assert.deepEqual(a, b);
});

test('different sectors have distinct stable identities', () => {
  const a = generateUniverseSector({ seed: 1847, x: 0, y: 0, z: 0 });
  const b = generateUniverseSector({ seed: 1847, x: 1, y: 0, z: 0 });
  assert.notEqual(a.id, b.id);
  assert.ok(a.systems.length >= 3 && a.systems.length <= 7);
});

test('generated star systems contain valid planets and bounded fictional civilization tiers', () => {
  const sector = generateUniverseSector({ seed: 7, x: 3, y: -1, z: 8 });
  for (const system of sector.systems) {
    assert.ok(system.planets.length >= 2 && system.planets.length <= 8);
    for (const planet of system.planets) {
      assert.ok(planet.id && planet.name && planet.kind);
      assert.ok(planet.radius > 0 && planet.orbitAU > 0 && planet.surfaceGravity > 0);
      assert.ok(planet.civilizationTier === null || (planet.civilizationTier >= 0 && planet.civilizationTier <= 10));
    }
  }
});

test('neighborhood generation returns the complete cubic sector region', () => {
  assert.equal(generateUniverseNeighborhood({ seed: 1 }, 1).length, 27);
  assert.equal(generateUniverseNeighborhood({ seed: 1 }, 0).length, 1);
  assert.throws(() => generateUniverseNeighborhood({}, 5), RangeError);
});

test('civilization tier labels are bounded and safely handle unknown values', () => {
  assert.equal(civilizationLabel(0), 'Pre-industrial');
  assert.equal(civilizationLabel(10), 'Cosmic');
  assert.equal(civilizationLabel(11), 'Unclassified');
});

test('multiverse catalogues contain stable universes with distinct fictional law profiles', () => {
  const a = generateMultiverseCatalog({ seed: 1847, radius: 0 }, 16);
  const b = generateMultiverseCatalog({ seed: 1847, radius: 0 }, 7);
  assert.deepEqual(a, b);
  assert.equal(a.length, 16);
  assert.equal(new Set(a.map(universe => universe.id)).size, 16);
  assert.notEqual(a[0].rules.gravityScale, a[3].rules.gravityScale);
  assert.notDeepEqual(a[1].rules.preferredPlanetKinds, a[7].rules.preferredPlanetKinds);
  for (const universe of a) {
    assert.ok(universe.name && universe.laws && universe.gravity && universe.spacetime);
    assert.equal(universe.galaxies.length, 1);
  }
});

test('multiverse catalogue enforces safe generation bounds', () => {
  assert.throws(() => generateMultiverseCatalog({}, 0), RangeError);
  assert.throws(() => generateMultiverseCatalog({}, 17), RangeError);
});

test('sector generation tolerates missing or malformed universe rule overrides', () => {
  assert.doesNotThrow(() => generateUniverseSector({ seed: 11, rules: null }));
  assert.doesNotThrow(() => generateUniverseSector({ seed: 11, rules: { preferredPlanetKinds: ['not-a-planet'], gravityScale: 999 } }));
});
