import test from 'node:test';
import assert from 'node:assert/strict';
import { normaliseFlightSave, loadFlightSave, persistFlightSave } from '../flight-save.js';

test('flight save sanitises position and deduplicates survey IDs',()=>{
  assert.deepEqual(normaliseFlightSave({position:[1800,NaN,-40],surveyed:['a','a','b',4]}),{position:[1000000,0,-40],surveyed:['a','b']});
});
test('flight save rejects malformed structures and uses safe defaults',()=>{
  assert.deepEqual(normaliseFlightSave(null),{position:[0,0,95],surveyed:[]});
  assert.deepEqual(normaliseFlightSave({position:'bad',surveyed:{}}),{position:[0,0,95],surveyed:[]});
});
test('flight save persists and restores through a storage adapter',()=>{
  const values=new Map(),storage={getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)};
  const state={position:[12,34,-56],surveyed:['planet-a']};
  assert.equal(persistFlightSave(storage,'save',state),true);
  assert.deepEqual(loadFlightSave(storage,'save'),state);
});
test('flight save safely handles unavailable storage',()=>{
  const storage={getItem(){throw new Error('blocked')},setItem(){throw new Error('blocked')}};
  assert.deepEqual(loadFlightSave(storage,'save'),{position:[0,0,95],surveyed:[]});
  assert.equal(persistFlightSave(storage,'save',{position:[0,0,0]}),false);
});
