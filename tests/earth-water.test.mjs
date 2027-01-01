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
  assert.ok(water.userData.reflectionCapture.target.texture instanceof THREE.CubeTexture);
  assert.equal(water.material.envMap, null);
  assert.equal(water.material.envMapIntensity, 0.58);
  assert.equal(water.userData.reflectionCapture.intervalFrames, 90);
  assert.equal(water.userData.reflectionCapture.target.width, 64);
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


test('Earth lake has a shallow-to-deep vertex tint and animated shoreline foam shader', () => {
  const water = createWater(new THREE.Group());
  assert.equal(water.material.vertexColors, true);
  assert.equal(water.geometry.getAttribute('color').count, water.geometry.getAttribute('position').count);
  const shader = { uniforms: {}, vertexShader: '#include <common>', fragmentShader: '#include <common>\\n#include <color_fragment>\\n#include <output_fragment>' };
  water.material.onBeforeCompile(shader);
  assert.ok(shader.fragmentShader.includes('uWaterTime'));
  assert.ok(shader.fragmentShader.includes('shoreFoam'));
  assert.ok(shader.fragmentShader.includes('waterFresnel'));
  assert.ok(shader.fragmentShader.includes('outgoingLight=mix'));
  updateWater(water, 12);
  assert.equal(shader.uniforms.uWaterTime.value, 12);
});

test('Earth lake update safely handles invalid elapsed time', () => {
  const water = createWater(new THREE.Group());
  updateWater(water, Number.NaN);
  assert.equal(water.material.normalMap.offset.x, 0);
  assert.equal(water.material.normalMap.offset.y, 0);
});

test('Earth lake refreshes local reflections on a throttled frame interval', () => {
  const water = createWater(new THREE.Group());
  const state = water.userData.reflectionCapture;
  let captures = 0;
  state.camera.update = () => { captures += 1; };
  const scene = new THREE.Scene();
  for (let frame = 0; frame < state.intervalFrames - 1; frame += 1) {
    updateWater(water, frame, {}, scene);
  }
  assert.equal(captures, 0);
  updateWater(water, 90, {}, scene);
  assert.equal(captures, 1);
  assert.equal(water.visible, true);
  assert.equal(water.material.envMap, state.target.texture);
  assert.equal(state.frame, 0);
});
