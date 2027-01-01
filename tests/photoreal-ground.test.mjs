import test from 'node:test';
import assert from 'node:assert/strict';
import { POLYHAVEN_FOREST_GROUND_ASSETS } from '../src/world/photoreal-ground.ts';

test('Earth photoreal ground uses the three required Poly Haven PBR maps', () => {
  assert.equal(POLYHAVEN_FOREST_GROUND_ASSETS.length, 3);
  assert.match(POLYHAVEN_FOREST_GROUND_ASSETS[0], /forrest_ground_01_diff_1k\.jpg$/);
  assert.match(POLYHAVEN_FOREST_GROUND_ASSETS[1], /forrest_ground_01_nor_gl_1k\.jpg$/);
  assert.match(POLYHAVEN_FOREST_GROUND_ASSETS[2], /forrest_ground_01_rough_1k\.jpg$/);
  for (const url of POLYHAVEN_FOREST_GROUND_ASSETS) {
    assert.equal(new URL(url).hostname, 'dl.polyhaven.org');
    assert.match(url, /\/Textures\/jpg\/1k\//);
  }
});
