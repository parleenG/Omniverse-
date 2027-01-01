import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createEarthSkyDome, updateEarthWeather } from '../src/world/earth-sky.ts';

test('Earth sky dome uses a lightweight atmospheric gradient shader', () => {
  const sky = createEarthSkyDome();
  assert.ok(sky instanceof THREE.Mesh);
  assert.equal(sky.name, 'EARTH ATMOSPHERIC SKY DOME');
  assert.ok(sky.material instanceof THREE.ShaderMaterial);
  assert.equal(sky.material.depthWrite, false);
  assert.equal(sky.frustumCulled, false);
  assert.ok(sky.material.fragmentShader.includes('sunDirection'));
});

test('Earth sky weather updates cloud movement and bounded coverage', () => {
  const sky = createEarthSkyDome();
  assert.ok(sky.material.fragmentShader.includes('cloudNoise'));
  updateEarthWeather(sky, 120, 0.9);
  assert.equal(sky.material.uniforms.weatherTime.value, 120);
  assert.equal(sky.material.uniforms.cloudCoverage.value, 0.9);
  updateEarthWeather(sky, Number.NaN, 4);
  assert.equal(sky.material.uniforms.weatherTime.value, 0);
  assert.equal(sky.material.uniforms.cloudCoverage.value, 1);
});
