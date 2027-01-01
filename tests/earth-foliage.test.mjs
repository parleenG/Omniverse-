import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFoliage, updateFoliageWind } from '../src/world/terrain.ts';
import {
  EARTH_TREE_MODEL_URL,
  EARTH_TREE_ASSET_LICENSE,
  EARTH_TREE_NEAR_LOD_DISTANCE,
  EARTH_TREE_SPECIES,
  isFarLodTreeBatch
} from '../src/world/earth-vegetation.ts';

test('Earth vegetation uses instanced branching trunks and clustered canopy far LOD', () => {
  const scene = new THREE.Group();
  const foliage = createFoliage(scene);
  const leaves = foliage.children.find(child => child instanceof THREE.InstancedMesh && child.name.includes('canopies'));
  const trunks = foliage.children.find(child => child instanceof THREE.InstancedMesh && child.name.includes('trunks'));
  assert.ok(foliage instanceof THREE.Group);
  assert.ok(leaves instanceof THREE.InstancedMesh);
  assert.ok(trunks instanceof THREE.InstancedMesh);
  assert.ok(leaves.count > 0 && leaves.count <= 420);
  assert.equal(trunks.count, leaves.count);
  assert.equal(scene.children.length, 1);
  assert.notEqual(leaves.geometry.type, 'ConeGeometry');
  assert.ok(leaves.geometry.getAttribute('position').count > 100);
  assert.ok(trunks.geometry.getAttribute('position').count > 100);
});

test('Earth vegetation shader applies low-amplitude wind across instanced canopy vertices', () => {
  const foliage = createFoliage(new THREE.Group());
  const leaves = foliage.children.find(child => child instanceof THREE.InstancedMesh && child.name.includes('canopies'));
  const material = leaves.material;
  assert.ok(material instanceof THREE.MeshStandardMaterial);
  const shader = { uniforms: {}, vertexShader: '#include <common>\\n#include <begin_vertex>' };
  material.onBeforeCompile(shader);
  assert.ok(shader.uniforms.uFoliageWindTime);
  assert.ok(shader.vertexShader.includes('foliageSway'));
  assert.ok(shader.vertexShader.includes('instanceMatrix[3]'));
  updateFoliageWind(foliage, 7.25);
  assert.equal(shader.uniforms.uFoliageWindTime.value, 7.25);
});

test('Earth vegetation wind clamps invalid elapsed time to a safe value', () => {
  const foliage = createFoliage(new THREE.Group());
  const leaves = foliage.children.find(child => child instanceof THREE.InstancedMesh && child.name.includes('canopies'));
  const material = leaves.material;
  const shader = { uniforms: {}, vertexShader: '#include <common>\\n#include <begin_vertex>' };
  material.onBeforeCompile(shader);
  updateFoliageWind(foliage, Number.NaN);
  assert.equal(shader.uniforms.uFoliageWindTime.value, 0);
});

test('authored near LOD uses a lightweight CC0 tree model with a bounded transition', () => {
  assert.equal(EARTH_TREE_ASSET_LICENSE, 'CC0 1.0 Universal');
  assert.equal(new URL(EARTH_TREE_MODEL_URL).hostname, 'cdn.3dassets.dev');
  assert.ok(EARTH_TREE_NEAR_LOD_DISTANCE >= 40 && EARTH_TREE_NEAR_LOD_DISTANCE <= 100);
});

test('authored near LOD covers four CC0 woodland species within the 180-tree mobile budget', () => {
  assert.equal(EARTH_TREE_SPECIES.length, 4);
  assert.equal(EARTH_TREE_SPECIES.reduce((sum, species) => sum + species.count, 0), 180);
  assert.deepEqual(EARTH_TREE_SPECIES.map((species) => species.name), [
    'Ash · old',
    'Rowan · old',
    'Norway spruce · mature',
    'Hazel · mature'
  ]);
  for (const species of EARTH_TREE_SPECIES) {
    assert.equal(new URL(species.url).hostname, 'cdn.3dassets.dev');
    assert.equal(new URL(species.source).hostname, '3dassets.dev');
    assert.ok(species.min > 0 && species.max > species.min);
  }
});

test('only procedural far-LOD batches receive the far-distance visibility gate', () => {
  const far = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial(), 1);
  far.name = 'Far LOD clustered canopies';
  const near = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial(), 1);
  near.name = 'Ash · old instances';
  assert.equal(isFarLodTreeBatch(far), true);
  assert.equal(isFarLodTreeBatch(near), false);
});
