import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { planetChunkCoordinates, createPlanetChunkStreamer } from '../planet-chunks.js';
import { SpatialCollisionGrid } from '../world-collision.js';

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

test('planet chunk streamer loads a local window, recenters and releases old chunks',()=>{
  const scene=new THREE.Group(),collision=new SpatialCollisionGrid(48);
  const streamer=createPlanetChunkStreamer(scene,123,'Forest',collision,{isTouch:true,chunkSize:100,radius:1});
  assert.equal(streamer.update(0,0),true);
  assert.equal(streamer.getLoadedChunkCount(),9);
  assert.equal(scene.children.length,9);
  assert.equal(streamer.update(0,0),false);
  assert.equal(streamer.update(101,0),true);
  assert.equal(streamer.getLoadedChunkCount(),9);
  assert.equal(scene.children.length,9);
  streamer.dispose();
  assert.equal(streamer.getLoadedChunkCount(),0);
  assert.equal(scene.children.length,0);
});
