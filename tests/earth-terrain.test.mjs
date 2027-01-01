import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { earthTerrainColorAt, heightAt } from '../src/world/terrain.ts';

test('Earth terrain biome tint is deterministic and returns valid linear colors', () => {
  const a = earthTerrainColorAt(8, 0.1);
  const b = earthTerrainColorAt(8, 0.1);
  assert.ok(a instanceof THREE.Color);
  assert.deepEqual(a.toArray(), b.toArray());
  assert.ok(a.toArray().every((channel) => Number.isFinite(channel) && channel >= 0 && channel <= 1));
});

test('Earth terrain biome tint changes across elevation and slope bands', () => {
  const grass = earthTerrainColorAt(2, 0.05);
  const rock = earthTerrainColorAt(12, 1);
  const alpine = earthTerrainColorAt(38, 0.1);
  assert.notDeepEqual(grass.toArray(), rock.toArray());
  assert.notDeepEqual(grass.toArray(), alpine.toArray());
});

test('Earth terrain height field remains deterministic', () => {
  assert.equal(heightAt(14, -22), heightAt(14, -22));
  assert.ok(Number.isFinite(heightAt(-100, 75)));
});
