import test from 'node:test';
import assert from 'node:assert/strict';
import { planetChunkCoordinates } from '../planet-chunks.js';

test('planet chunk coordinates map positive and negative world positions consistently',()=>{
  assert.deepEqual(planetChunkCoordinates(0,0,260),{x:0,z:0});
  assert.deepEqual(planetChunkCoordinates(259,-1,260),{x:0,z:-1});
  assert.deepEqual(planetChunkCoordinates(260,-260,260),{x:1,z:-1});
  assert.deepEqual(planetChunkCoordinates(-261,521,260),{x:-2,z:2});
});
test('planet chunk coordinate helper rejects invalid dimensions',()=>{
  assert.throws(()=>planetChunkCoordinates(0,0,0),TypeError);
  assert.throws(()=>planetChunkCoordinates(Number.NaN,0,260),TypeError);
});
