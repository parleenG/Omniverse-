import test from 'node:test';
import assert from 'node:assert/strict';
import { POLYHAVEN_FOREST_GROUND_ASSETS, POLYHAVEN_ROCK_GROUND_ASSETS, POLYHAVEN_FOREST_HDRI } from '../src/world/photoreal-ground.ts';

test('Earth forest and rocky terrain use CC0 Poly Haven PBR maps', () => {
  assert.equal(POLYHAVEN_FOREST_GROUND_ASSETS.length, 3);
  assert.match(POLYHAVEN_FOREST_GROUND_ASSETS[0], /forrest_ground_01_diff_1k\.jpg$/);
  assert.match(POLYHAVEN_FOREST_GROUND_ASSETS[1], /forrest_ground_01_nor_gl_1k\.jpg$/);
  assert.match(POLYHAVEN_FOREST_GROUND_ASSETS[2], /forrest_ground_01_rough_1k\.jpg$/);
  assert.equal(POLYHAVEN_ROCK_GROUND_ASSETS.length, 2);
  assert.match(POLYHAVEN_ROCK_GROUND_ASSETS[0], /rock_ground_diff_1k\\.jpg$/);
  assert.match(POLYHAVEN_ROCK_GROUND_ASSETS[1], /rock_ground_rough_1k\\.jpg$/);
  for (const url of [...POLYHAVEN_FOREST_GROUND_ASSETS, ...POLYHAVEN_ROCK_GROUND_ASSETS]) {
    assert.equal(new URL(url).hostname, 'dl.polyhaven.org');
    assert.match(url, /\/Textures\/jpg\/1k\//);
  }
});

test('Earth image-based lighting uses the mobile 1K Poly Haven HDRI', () => {
  const url = new URL(POLYHAVEN_FOREST_HDRI);
  assert.equal(url.hostname, 'dl.polyhaven.org');
  assert.match(url.pathname, /HDRIs\/hdr\/1k\/autumn_forest_01_1k\.hdr$/);
});
