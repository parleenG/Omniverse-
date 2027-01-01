import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createEarthSkyDome } from '../src/world/earth-sky.ts';

test('Earth sky dome uses a lightweight atmospheric gradient shader', () => {
  const sky = createEarthSkyDome();
  assert.ok(sky instanceof THREE.Mesh);
  assert.equal(sky.name, 'EARTH ATMOSPHERIC SKY DOME');
  assert.ok(sky.material instanceof THREE.ShaderMaterial);
  assert.equal(sky.material.depthWrite, false);
  assert.equal(sky.frustumCulled, false);
  assert.ok(sky.material.fragmentShader.includes('sunDirection'));
});
