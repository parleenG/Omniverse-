import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { NPCConsciousness } from '../src/ai/consciousness.js';

const npc = new NPCConsciousness(0.5);

describe('NPCConsciousness', () => {
  test('should initialize with correct awareness level', () => {
    const state = npc.getState();
    assert.equal(state.simulationAwareness, 0.5);
  });

  test('should add memory with default lived source', () => {
    const memory = npc.addMemory('test experience');
    assert.equal(memory.content, 'test experience');
    assert.equal(memory.simulationFlags.source, 'lived');
    assert.equal(memory.simulationFlags.isConsistent, true);
  });

  test('should add memory with specified source', () => {
    const memory = npc.addMemory('implanted memory', 'implanted');
    assert.equal(memory.simulationFlags.source, 'implanted');
    assert.equal(memory.simulationFlags.authenticityScore, 0.5);
  });

  test('should increase awareness when anomaly detected', () => {
    const initialAwareness = npc.getState().simulationAwareness;
    npc.evaluateAnomaly(0.8); // Above threshold 0.7
    const newState = npc.getState();
    assert.ok(newState.simulationAwareness > initialAwareness);
  });

  test('should not exceed maximum awareness', () => {
    const highAwarenessNpc = new NPCConsciousness(0.95);
    highAwarenessNpc.evaluateAnomaly(0.9);
    assert.equal(highAwarenessNpc.getState().simulationAwareness, 1.0);
  });

  test('should return all memories', () => {
    const memories = npc.getMemories();
    assert.ok(Array.isArray(memories));
    assert.ok(memories.length >= 1);
  });
});
