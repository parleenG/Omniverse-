import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFoliage, updateFoliageWind } from '../src/world/terrain.ts';

test('Earth foliage remains instanced and bounded', () => {
  const scene = new THREE.Group();
  const leaves = createFoliage(scene);
  const trunks = scene.children.find(child => child instanceof THREE.InstancedMesh && child !== leaves);
  assert.ok(leaves instanceof THREE.InstancedMesh);
  assert.ok(trunks instanceof THREE.InstancedMesh);
  assert.ok(leaves.count > 0 && leaves.count <= 420);
  assert.equal(trunks.count, leaves.count);
  assert.equal(scene.children.length, 2);
});

test('Earth foliage shader applies low-amplitude wind to instanced leaf vertices', () => {
  const leaves = createFoliage(new THREE.Group());
  const material = leaves.material;
  assert.ok(material instanceof THREE.MeshStandardMaterial);
  const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>' };
  material.onBeforeCompile(shader);
  assert.ok(shader.uniforms.uFoliageWindTime);
  assert.ok(shader.vertexShader.includes('foliageSway'));
  assert.ok(shader.vertexShader.includes('instanceMatrix[3]'));
  updateFoliageWind(leaves, 7.25);
  assert.equal(shader.uniforms.uFoliageWindTime.value, 7.25);
});

test('Earth foliage wind clamps invalid elapsed time to a safe value', () => {
  const leaves = createFoliage(new THREE.Group());
  const material = leaves.material;
  const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>' };
  material.onBeforeCompile(shader);
  updateFoliageWind(leaves, Number.NaN);
  assert.equal(shader.uniforms.uFoliageWindTime.value, 0);
});
