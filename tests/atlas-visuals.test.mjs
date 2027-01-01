import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createMultiverseAtlas } from '../src/multiverse/atlas.ts';

test('celestial atlas planets use generated color textures instead of flat-only materials', () => {
  const atlas = createMultiverseAtlas();
  for (const name of ['EARTH', 'MARS', 'JUPITER', 'SATURN', 'NEPTUNE']) {
    const destination = atlas.destinations.get(name);
    assert.ok(destination, name + ' destination exists');
    let textured = false;
    destination.traverse(object => {
      if (object instanceof THREE.Mesh && object.material instanceof THREE.MeshStandardMaterial && object.material.map instanceof THREE.DataTexture) {
        textured = true;
      }
    });
    assert.equal(textured, true, name + ' has procedural albedo');
  }
});

test('gas giant atlas albedo maps are mipmapped and color-space tagged', () => {
  const atlas = createMultiverseAtlas();
  const jupiter = atlas.destinations.get('JUPITER');
  assert.ok(jupiter);
  let texture;
  jupiter.traverse(object => {
    if (object instanceof THREE.Mesh && object.material instanceof THREE.MeshStandardMaterial && object.material.map) texture = object.material.map;
  });
  assert.ok(texture instanceof THREE.DataTexture);
  assert.equal(texture.colorSpace, THREE.SRGBColorSpace);
  assert.equal(texture.generateMipmaps, true);
  assert.equal(texture.image.width, 256);
  assert.equal(texture.image.height, 128);
});
