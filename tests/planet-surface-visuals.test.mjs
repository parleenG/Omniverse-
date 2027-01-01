import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPlanetSurface } from '../src/world/planet-surface.ts';

test('planetary biome terrain uses generated normal and roughness maps', () => {
  const surface = createPlanetSurface('TEST ICE WORLD', 'ICE SHELF', 14);
  const terrain = surface.group.children.find(child => child.name === 'PROCEDURAL BIOME TERRAIN');
  assert.ok(terrain instanceof THREE.Mesh);
  assert.ok(terrain.material instanceof THREE.MeshPhysicalMaterial);
  assert.ok(terrain.material.normalMap instanceof THREE.DataTexture);
  assert.ok(terrain.material.roughnessMap instanceof THREE.DataTexture);
  assert.ok(terrain.material.clearcoat > 0);
});

test('biome terrain geometry has dense spherical chunks and valid vertex normals', () => {
  const surface = createPlanetSurface('TEST VOLCANIC WORLD', 'VOLCANIC BADLANDS', 14);
  const chunks = surface.group.children.filter(child => child.name === 'PROCEDURAL BIOME TERRAIN');
  assert.equal(chunks.length, 8);
  for (const chunk of chunks) {
    assert.ok(chunk instanceof THREE.Mesh);
    assert.ok(chunk.geometry.attributes.position.count > 3000);
    assert.ok(chunk.geometry.attributes.normal.count === chunk.geometry.attributes.position.count);
    assert.ok(chunk.geometry.attributes.color.count === chunk.geometry.attributes.position.count);
  }
});
