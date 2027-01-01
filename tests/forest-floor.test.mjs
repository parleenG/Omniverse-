import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createForestFloorScatter, updateForestFloorWind } from '../src/world/forest-floor.ts';

test('Earth forest floor uses bounded instanced grass, ferns, stones and fallen timber', () => {
  const parent = new THREE.Group();
  const floor = createForestFloorScatter(parent);
  assert.equal(parent.children.length, 1);
  assert.equal(floor.name, 'EARTH FOREST FLOOR SCATTER');
  assert.equal(floor.children.length, 4);
  const names = floor.children.map((child) => child.name);
  assert.ok(names.some((name) => name.includes('grass clumps')));
  assert.ok(names.some((name) => name.includes('fern clusters')));
  assert.ok(names.some((name) => name.includes('scattered stones')));
  assert.ok(names.some((name) => name.includes('fallen timber')));
  for (const child of floor.children) {
    assert.ok(child instanceof THREE.InstancedMesh);
    assert.ok(child.count > 0);
  }
});

test('forest floor grass has tapered blade geometry and a time-driven wind uniform', () => {
  const floor = createForestFloorScatter(new THREE.Group());
  const grass = floor.children.find((child) => child.name.includes('grass clumps'));
  assert.ok(grass instanceof THREE.InstancedMesh);
  assert.ok(grass.geometry.getAttribute('position').count > 60);
  const material = grass.material;
  assert.ok(material instanceof THREE.MeshStandardMaterial);
  const shader = { uniforms: {}, vertexShader: '#include <common>\\n#include <begin_vertex>' };
  material.onBeforeCompile(shader);
  updateForestFloorWind(floor, 4.5);
  assert.equal(shader.uniforms.uFloorWindTime.value, 4.5);
  updateForestFloorWind(floor, Number.NaN);
  assert.equal(shader.uniforms.uFloorWindTime.value, 0);
});
