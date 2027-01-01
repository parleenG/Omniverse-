import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createEarthAtmosphereEffects, updateEarthAtmosphereEffects } from '../src/world/earth-atmosphere-effects.ts';
import { getEarthQualityProfile } from '../src/world/earth-quality.ts';

test('Earth atmosphere effects use a bounded instanced-style point draw with deterministic particle count', () => {
  const parent = new THREE.Group();
  const effects = createEarthAtmosphereEffects(parent, getEarthQualityProfile('low'));
  assert.equal(parent.children.includes(effects.group), true);
  assert.ok(effects.particles instanceof THREE.Points);
  assert.equal(effects.state.phases.length, 73);
  assert.equal(effects.shafts.length, 3);
  assert.equal(effects.particles.material.depthWrite, false);
});

test('Earth pollen simulation updates one position buffer and clamps invalid time inputs', () => {
  const effects = createEarthAtmosphereEffects(new THREE.Group(), getEarthQualityProfile('medium'));
  const attribute = effects.particles.geometry.getAttribute('position');
  const before = attribute.getX(0);
  const versionBefore = attribute.version;
  updateEarthAtmosphereEffects(effects, 0.04, 12);
  assert.notEqual(attribute.getX(0), before);
  assert.ok(attribute.version > versionBefore);
  updateEarthAtmosphereEffects(effects, Number.NaN, Number.NaN);
  assert.ok(Number.isFinite(attribute.getX(0)));
  assert.ok(effects.shafts.every((shaft) => (shaft.material).opacity >= 0.028));
});
