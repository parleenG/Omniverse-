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


test('black hole accretion disk uses an animated procedural shader', () => {
  const atlas = createMultiverseAtlas();
  let diskMaterial;
  atlas.group.traverse(object => {
    if (object instanceof THREE.Mesh && object.geometry instanceof THREE.TorusGeometry && object.geometry.parameters.tube === 1.35) {
      diskMaterial = object.material;
    }
  });
  assert.ok(diskMaterial instanceof THREE.ShaderMaterial);
  assert.ok(diskMaterial.uniforms.diskTime);
  const before = diskMaterial.uniforms.diskTime.value;
  atlas.update(3);
  assert.ok(diskMaterial.uniforms.diskTime.value > before);
});


test('Earth atlas cloud deck uses an animated procedural cloud shader', () => {
  const atlas = createMultiverseAtlas();
  const earth = atlas.destinations.get('EARTH');
  assert.ok(earth);
  let cloudMaterial;
  earth.traverse(object => {
    if (object instanceof THREE.Mesh && object.name === 'EARTH · ANIMATED CLOUD DECK') cloudMaterial = object.material;
  });
  assert.ok(cloudMaterial instanceof THREE.ShaderMaterial);
  assert.ok(cloudMaterial.uniforms.cloudTime);
  assert.ok(cloudMaterial.fragmentShader.includes('coverage'));
  atlas.update(6);
  assert.equal(cloudMaterial.uniforms.cloudTime.value, 6);
});

test('wormhole event horizon uses an animated radial-flow shader', () => {
  const atlas = createMultiverseAtlas();
  let portalMaterial;
  atlas.group.traverse(object => {
    if (object instanceof THREE.Mesh && object.name === 'WORMHOLE · ANIMATED EVENT HORIZON') portalMaterial = object.material;
  });
  assert.ok(portalMaterial instanceof THREE.ShaderMaterial);
  assert.ok(portalMaterial.uniforms.portalTime);
  assert.ok(portalMaterial.fragmentShader.includes('swirl'));
  atlas.update(2.75);
  assert.equal(portalMaterial.uniforms.portalTime.value, 2.75);
});

test('starfield contains separately animated near, middle and distant depth layers', () => {
  const atlas = createMultiverseAtlas();
  const layers = [];
  atlas.group.traverse(object => {
    if (object instanceof THREE.Points && object.name.startsWith('STARFIELD')) layers.push(object);
  });
  assert.equal(layers.length, 3);
  assert.ok(layers.some(layer => layer.name.includes('NEAR')));
  assert.ok(layers.some(layer => layer.name.includes('MID DISTANCE')));
  assert.ok(layers.some(layer => layer.name.includes('DISTANT')));
  atlas.update(8);
  assert.notEqual(layers.find(layer => layer.name.includes('DISTANT')).rotation.y, 0);
});

test('nebula uses layered animated procedural cloud shaders', () => {
  const atlas = createMultiverseAtlas();
  const nebulaMaterials = [];
  atlas.group.traverse(object => {
    if (object instanceof THREE.Mesh && object.material instanceof THREE.ShaderMaterial && object.material.uniforms.nebulaTime) {
      nebulaMaterials.push(object.material);
    }
  });
  assert.equal(nebulaMaterials.length, 3);
  const before = nebulaMaterials.map(material => material.uniforms.nebulaTime.value);
  atlas.update(4.5);
  nebulaMaterials.forEach((material, index) => {
    assert.ok(material.uniforms.nebulaTime.value > before[index]);
    assert.ok(material.fragmentShader.includes('density'));
  });
});

test('Saturn ring system uses a procedural band-and-gap shader', () => {
  const atlas = createMultiverseAtlas();
  const saturn = atlas.destinations.get('SATURN');
  assert.ok(saturn);
  let ringMaterial;
  saturn.traverse(object => {
    if (object instanceof THREE.Mesh && object.geometry instanceof THREE.RingGeometry) ringMaterial = object.material;
  });
  assert.ok(ringMaterial instanceof THREE.ShaderMaterial);
  assert.ok(ringMaterial.fragmentShader.includes('radial'));
});
