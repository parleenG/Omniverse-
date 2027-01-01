import test from 'node:test';
import assert from 'node:assert/strict';
import { getEarthQualityProfile } from '../src/world/earth-quality.ts';

test('Earth quality profiles provide bounded low, medium and high budgets', () => {
  const low = getEarthQualityProfile('low');
  const medium = getEarthQualityProfile('medium');
  const high = getEarthQualityProfile('high');
  for (const profile of [low, medium, high]) {
    assert.ok(profile.terrainSegments > 0);
    assert.ok(profile.shadowMapSize > 0);
    assert.ok(profile.anisotropy >= 1);
    assert.ok(profile.foliageInstances > 0);
    assert.ok(profile.pixelRatioCap > 0);
  }
  assert.ok(low.terrainSegments < medium.terrainSegments);
  assert.ok(medium.terrainSegments < high.terrainSegments);
  assert.ok(low.foliageInstances < medium.foliageInstances);
  assert.ok(medium.foliageInstances < high.foliageInstances);
});

test('Earth quality profile is immutable', () => {
  assert.equal(Object.isFrozen(getEarthQualityProfile('medium')), true);
});
