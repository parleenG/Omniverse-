import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPlanetaryVisualLayers } from '../src/world/planetary-visuals.ts';

test('planetary visual layers create an atmosphere for every world', () => {
  const layers = createPlanetaryVisualLayers('MARS', 14, 'RED DESERT');
  assert.equal(layers.group.name, 'MARS ATMOSPHERE AND CLOUD LAYERS');
  assert.equal(layers.group.children.length, 1);
  const atmosphere = layers.group.children[0];
  assert.ok(atmosphere instanceof THREE.Mesh);
  assert.equal(atmosphere.name, 'FRESNEL PLANETARY ATMOSPHERE');
  assert.ok(atmosphere.material instanceof THREE.ShaderMaterial);
});

test('cloud-bearing worlds receive an animated cloud shell', () => {
  const layers = createPlanetaryVisualLayers('EARTH', 14, 'ALIEN FOREST');
  assert.equal(layers.group.children.length, 2);
  const cloudShell = layers.group.children.find(child => child.name === 'PROCEDURAL CLOUD DECK');
  assert.ok(cloudShell instanceof THREE.Mesh);
  assert.ok(cloudShell.material instanceof THREE.ShaderMaterial);
  const before = cloudShell.material.uniforms.cloudTime.value;
  layers.update(0.05);
  assert.ok(cloudShell.material.uniforms.cloudTime.value > before);
});

test('unknown biome worlds still receive safe atmosphere colors and no cloud deck', () => {
  const layers = createPlanetaryVisualLayers('UNMAPPED WORLD', 14, 'TWILIGHT PLAINS');
  assert.equal(layers.group.children.length, 1);
  assert.doesNotThrow(() => layers.update(0.05));
});
