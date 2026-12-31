import test from 'node:test';
import assert from 'node:assert/strict';
import { landmarkData, storyStages, endlessLeads, getStoryStage } from '../world-data.js';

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
  assert.equal(getStoryStage(storyStages.length).title, endlessLeads[0].title);
});

test('story progression remains defined beyond the initial Earth slice', () => {
  assert.match(getStoryStage(999).title, /EXPEDITION/);
  assert.ok(storyStages.length >= 6);
  assert.ok(endlessLeads.length >= 5);
});
