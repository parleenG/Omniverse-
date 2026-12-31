import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPrimeTimeline,
  buildUniverseState,
  TimeTravelSystem,
  TimeTravelOptions,
  TemporalAnchor,
  ParadoxType,
  CivilizationTier,
  StatePatch,
  UniverseState,
} from '../../src/multiverse/timeline.js';

function buildAnchor(entityId: string = 'anchor_ent', value: unknown = 'anchor_val'): TemporalAnchor {
  return {
    id: `anchor_${Math.random().toString(36).slice(2, 8)}`,
    anchorTick: 0,
    entityId,
    persistedValue: value,
    isActive: true,
    consumedBy: [],
  };
}

describe('buildUniverseState', () => {
  test('creates a valid universe state', () => {
    const state = buildUniverseState(42, true);
    assert.equal(state.parentTick, 42);
    assert.equal(state.isPrime, true);
    assert.equal(state.civilizationTier, 0);
    assert.ok(Array.isArray(state.patches));
    assert.equal(state.patches.length, 0);
    assert.ok(state.id);
    assert.ok(state.createdAt);
  });

  test('non-prime state has isPrime false', () => {
    const state = buildUniverseState(10, false);
    assert.equal(state.isPrime, false);
  });
});

describe('buildPrimeTimeline', () => {
  test('creates prime timeline with currentTick 0', () => {
    const prime = buildPrimeTimeline();
    assert.equal(prime.currentTick, 0);
    assert.equal(prime.currentState.isPrime, true);
    assert.ok(prime.graph);
    assert.equal(prime.branches.size, 0);
  });

  test('prime timeline has valid ID', () => {
    const prime = buildPrimeTimeline();
    assert.ok(prime.id.startsWith('prime_tl_'));
  });
});

describe('TimeTravelSystem', () => {
  test('initializes with prime timeline as current', () => {
    const system = new TimeTravelSystem();
    const current = system.getCurrentTimeline();
    assert.equal(current.isPrime, true);
    assert.equal(current.parentTick, 0);
  });

  test('jumpToTick forward creates new timeline', () => {
    const system = new TimeTravelSystem();
    const result = system.jumpToTick(100, { createBranch: false });

    assert.equal(result.success, true);
    assert.ok(result.newState);
    assert.equal(result.newState.parentTick, 100);
    assert.ok(result.executionTimeMs < 500);
  });

  test('jumpToTick forward with branch under 50ms', () => {
    const system = new TimeTravelSystem();
    const result = system.jumpToTick(200, { createBranch: true });

    assert.equal(result.success, true);
    assert.equal(result.newBranch, true);
    assert.ok(result.executionTimeMs < 50);
  });

  test('jumpToTick backward creates timeline', () => {
    const system = new TimeTravelSystem();
    system.jumpToTick(300, { createBranch: false });

    const result = system.jumpToTick(10, { createBranch: false });

    assert.equal(result.success, true);
    assert.ok(result.newState.parentTick === 10);
  });

  test('rejects negative tick', () => {
    const system = new TimeTravelSystem();
    const result = system.jumpToTick(-5);

    assert.equal(result.success, false);
    assert.ok(result.paradox);
    assert.equal(result.paradox?.type, ParadoxType.GRANDFATHER);
  });

  test('createBranch creates branch from given tick', () => {
    const system = new TimeTravelSystem();
    const result = system.createBranch(50);

    assert.equal(result.success, true);
    assert.equal(result.newState.parentTick, 50);
    assert.equal(result.newState.isPrime, false);
    assert.ok(result.executionTimeMs < 50);
  });

  test('createBranch tracks parent-child relationship', () => {
    const system = new TimeTravelSystem();
    const result = system.createBranch(10);

    assert.equal(result.success, true);
    assert.ok(result.newState.parentTimeline);
    assert.ok(result.newState.childTimelines);
  });

  test('temporal anchors persist across timelines', () => {
    const system = new TimeTravelSystem();
    const anchor = buildAnchor('player_health', 100);
    system.addTemporalAnchor(anchor);

    const result = system.createBranch(5, { anchors: [anchor] });

    assert.equal(result.success, true);
    const anchors = system.getTemporalAnchors();
    assert.ok(anchors.length >= 1);
    assert.ok(anchors[0].consumedBy.includes(result.newState.id));
  });

  test('mergeBranch works on simple case', () => {
    const system = new TimeTravelSystem();
    const branchResult = system.createBranch(10);

    const mergeResult = system.mergeBranch(branchResult.newState.id);

    assert.equal(mergeResult.success, true);
    assert.ok(mergeResult.newState);
  });

  test('mergeBranch rejects missing branch', () => {
    const system = new TimeTravelSystem();
    const result = system.mergeBranch('nonexistent');

    assert.equal(result.success, false);
  });

  test('resolveParadox returns resolved state', () => {
    const system = new TimeTravelSystem();

    // Inject paradox-like state
    const paradox = {
      type: ParadoxType.TIME_LOOP,
      severity: 'high' as const,
      description: 'Test paradox',
      affectedEntities: [],
    };

    const result = system.resolveParadox(paradox);

    assert.equal(result.success, true);
    assert.ok(result.newState);
  });

  test('applyStatePatch adds differential patch', () => {
    const system = new TimeTravelSystem();
    const patch: StatePatch = {
      entityId: 'ent_1',
      tick: 5,
      field: 'health',
      oldValue: 100,
      newValue: 80,
    };

    system.applyStatePatch(patch);
    const state = system.getCurrentTimeline();

    assert.ok(state.patches.find(p => p.entityId === 'ent_1' && p.tick === 5));
    assert.ok(state.entityVersions['ent_1']);
    assert.equal(state.entityVersions['ent_1'][0], 80);
  });

  test('getTimeline returns stored timeline by ID', () => {
    const system = new TimeTravelSystem();
    const result = system.createBranch(20);

    const retrieved = system.getTimeline(result.newState.id);

    assert.ok(retrieved);
    assert.equal(retrieved?.id, result.newState.id);
  });

  test('civilizationTier persists through jumps', () => {
    const system = new TimeTravelSystem();
    system.jumpToTick(50);
    const state = system.getCurrentTimeline();
    assert.equal(state.civilizationTier, 0);
  });

  test('graph node added on jump', () => {
    const system = new TimeTravelSystem();
    system.jumpToTick(50);

    const prime = system.getPrimeTimeline();
    assert.ok(prime.graph.getAllNodes().length >= 1);
  });
});

describe('StatePatch type integrity', () => {
  test('patch stores old and new values', () => {
    const patch: StatePatch = {
      entityId: 'e1',
      tick: 1,
      field: 'position',
      oldValue: { x: 0, y: 0 },
      newValue: { x: 1, y: 1 },
    };
    assert.equal(patch.tick, 1);
    assert.equal(patch.field, 'position');
  });

  test('patch entityId is retained', () => {
    const patch: StatePatch = {
      entityId: 'player',
      tick: 10,
      field: 'inventory',
      oldValue: [],
      newValue: ['sword'],
    };
    assert.equal(patch.entityId, 'player');
  });
});

describe('Performance benchmarks', () => {
  test('branch creation is under 50ms', () => {
    const system = new TimeTravelSystem();
    let maxMs = 0;
    for (let i = 0; i < 100; i++) {
      const result = system.createBranch(i);
      if (result.executionTimeMs > maxMs) maxMs = result.executionTimeMs;
    }
    assert.ok(maxMs < 50, `Branch creation took ${maxMs}ms, expected < 50ms`);
  });

  test('timeline switch is under 500ms', () => {
    const system = new TimeTravelSystem();
    system.jumpToTick(1000);
    let maxMs = 0;
    for (let i = 0; i < 50; i++) {
      const result = system.jumpToTick(i * 10);
      if (result.executionTimeMs > maxMs) maxMs = result.executionTimeMs;
    }
    assert.ok(maxMs < 500, `Timeline switch took ${maxMs}ms, expected < 500ms`);
  });

  test('memory pressure test: many branches remain bounded', () => {
    const system = new TimeTravelSystem();
    for (let i = 0; i < 500; i++) {
      system.createBranch(i % 100);
    }
    const count = system.getPrimeTimeline().graph.getAllNodes().length;
    assert.ok(count <= 500 + 1, `Node count ${count} exceeds expected bound`);
  });
});
