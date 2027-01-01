import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWater, updateWater } from '../src/world/terrain.ts';

test('Earth lake uses a physical water material with a repeating normal map', () => {
  const scene = new THREE.Group();
  const water = createWater(scene);
  assert.ok(water instanceof THREE.Mesh);
  assert.equal(water.name, 'Frontier lake');
  assert.ok(water.material instanceof THREE.MeshPhysicalMaterial);
  assert.ok(water.material.normalMap instanceof THREE.DataTexture);
  assert.equal(water.material.normalMap.wrapS, THREE.RepeatWrapping);
  assert.equal(water.material.normalMap.wrapT, THREE.RepeatWrapping);
  assert.equal(scene.children.includes(water), true);
});

test('Earth lake normal-map flow advances deterministically from elapsed time', () => {
  const water = createWater(new THREE.Group());
  const normalMap = water.material.normalMap;
  updateWater(water, 10);
  assert.ok(Math.abs(normalMap.offset.x - 0.06) < 1e-9);
  assert.ok(Math.abs(normalMap.offset.y - 0.028) < 1e-9);
  updateWater(water, 200);
  assert.ok(normalMap.offset.x >= 0 && normalMap.offset.x < 1);
  assert.ok(normalMap.offset.y >= 0 && normalMap.offset.y < 1);
});

test('Earth lake update safely handles invalid elapsed time', () => {
  const water = createWater(new THREE.Group());
  updateWater(water, Number.NaN);
  assert.equal(water.material.normalMap.offset.x, 0);
  assert.equal(water.material.normalMap.offset.y, 0);
});
