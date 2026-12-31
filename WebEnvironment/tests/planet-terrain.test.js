import test from 'node:test';
import assert from 'node:assert/strict';
import { planetTerrainHeight } from '../planet-terrain.js';

test('planet terrain is deterministic for a fixed seed and coordinate',()=>{
  assert.equal(planetTerrainHeight(125,-95,481),planetTerrainHeight(125,-95,481));
});
test('planet terrain changes with location and seed',()=>{
  assert.notEqual(planetTerrainHeight(0,0,481),planetTerrainHeight(250,170,481));
  assert.notEqual(planetTerrainHeight(0,0,481),planetTerrainHeight(0,0,482));
});
test('planet terrain remains finite across the playable region',()=>{
  for(let x=-500;x<=500;x+=50)for(let z=-500;z<=500;z+=50)assert.ok(Number.isFinite(planetTerrainHeight(x,z,991)));
});
test('planet terrain rejects non-finite inputs',()=>{
  assert.throws(()=>planetTerrainHeight(Number.NaN,0,1),TypeError);
});
