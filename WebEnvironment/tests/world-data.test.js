import test from 'node:test';
import assert from 'node:assert/strict';
import { landmarkData, storyStages, getStoryStage } from '../world-data.js';

test('landmarks have unique IDs and complete discovery records', () => {
  assert.ok(landmarkData.length >= 5);
  assert.equal(new Set(landmarkData.map(item => item.id)).size, landmarkData.length);
  for (const item of landmarkData) {
    assert.ok(item.name && item.title && item.text && item.objective && item.event);
    assert.ok(Number.isFinite(item.x) && Number.isFinite(item.z));
  }
});

test('story progression advances as discoveries are recorded', () => {
  assert.equal(getStoryStage(0).title, storyStages[0].title);
  assert.equal(getStoryStage(1).title, storyStages[1].title);
  assert.equal(getStoryStage(landmarkData.length).title, storyStages[landmarkData.length].title);
});

test('story progression remains defined beyond the initial Earth slice', () => {
  assert.equal(getStoryStage(999).title, storyStages.at(-1).title);
  assert.ok(storyStages.length >= 6);
});
