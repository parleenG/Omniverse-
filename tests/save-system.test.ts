/**
 * Tests for Save System
 * Following TDD: Write tests first, then implement
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { SaveSystem, SaveSlot, SaveData, createSaveSystem, CRC32 } from '../src/save/save-system.js';
import { World, createWorld, WorldExportState } from '../src/core/ecs/world.js';
import { TimeTravelSystem, createTimeTravelSystem } from '../src/multiverse/timeline.js';

// Check if we're in a browser-like environment with IndexedDB
const hasIndexedDB = typeof globalThis.indexedDB !== 'undefined';

describe('SaveSystem', () => {
  let saveSystem: SaveSystem | null = null;
  let world: World;
  let timeTravelSystem: TimeTravelSystem;

  beforeEach(() => {
    world = createWorld({ maxEntities: 100, defaultUniverseId: 'prime' });
    timeTravelSystem = createTimeTravelSystem('prime');

    if (hasIndexedDB) {
      saveSystem = createSaveSystem({ databaseName: 'TestDB' });
    }
  });

  afterEach(async () => {
    if (saveSystem) {
      await saveSystem.destroy();
    }
  });

  describe('SaveSlot interface', () => {
    it('should create a valid save slot', () => {
      const slot: SaveSlot = {
        id: 'test_slot_1',
        name: 'Test Save',
        timestamp: Date.now(),
        version: 1,
        universeId: 'prime',
        tick: 1000,
        size: 1024,
      };
      assert.equal(slot.id, 'test_slot_1');
      assert.equal(slot.name, 'Test Save');
      assert.equal(slot.version, 1);
    });
  });

  describe('SaveData interface', () => {
    it('should have correct save data structure', () => {
      const data: Partial<SaveData> = {
        version: 1,
        timestamp: Date.now(),
        universeId: 'prime',
        playerEntityId: 'player_1',
        activeArchetype: 'anchor',
        worldState: {
          tick: 0,
          version: 0,
          entities: [],
          archetypes: [],
          diffs: [],
          events: [],
          entityArchetypes: {},
        } as WorldExportState,
        timelineState: {
          id: 'tl_1',
          currentTick: 0,
          currentState: {
            id: 'state_1',
            parentTick: 0,
            isPrime: true,
            civilizationTier: 0,
            patches: [],
            createdAt: 0,
            childTimelines: [],
            entityVersions: {},
            graph: { nodes: new Map() },
          },
          graph: { nodes: new Map() },
          branches: new Map(),
        },
        weatherState: {
          kind: 'clear',
          intensity: 0.5,
          seed: 12345,
          time: 0,
        },
        qualityPreset: 'high',
      };
      assert.equal(data.version, 1);
      assert.equal(data.universeId, 'prime');
    });
  });

  describe('initialization', () => {
    it('should create save system without errors', async () => {
      if (!hasIndexedDB) return; // Skip in Node.js
      const system = createSaveSystem();
      assert.ok(system);
      await system.destroy();
    });

    it('should list empty slots on fresh system', async () => {
      if (!hasIndexedDB || !saveSystem) return; // Skip in Node.js
      const slots = await saveSystem.listSlots();
      assert.equal(slots.length, 0);
    });
  });

  describe('saveGame', () => {
    it('should save game state successfully', async () => {
      if (!hasIndexedDB || !saveSystem) return; // Skip in Node.js
      // Create a test entity
      const entity = world.createEntity(['Transform', 'Character']);

      // Create mock weather system
      const mockWeather = {
        getState: () => ({ kind: 'clear' as const, intensity: 0.5, seed: 12345, time: 0 }),
      };

      // Set up save data
      const slotId = await saveSystem.saveGame('test_save', {
        playerEntityId: entity.id,
        world: world,
        timeTravel: timeTravelSystem,
        weather: mockWeather,
        universeId: 'prime',
        qualityPreset: 'high',
        activeArchetype: 'anchor',
      });

      assert.ok(slotId);
    });
  });

  describe('loadGame', () => {
    it('should load saved game state', async () => {
      if (!hasIndexedDB || !saveSystem) return; // Skip in Node.js
      // Create a test entity
      const entity = world.createEntity(['Transform', 'Character']);

      const mockWeather = {
        getState: () => ({ kind: 'clear' as const, intensity: 0.5, seed: 12345, time: 0 }),
      };

      // Create and save
      await saveSystem.saveGame('load_test', {
        playerEntityId: entity.id,
        world: world,
        timeTravel: timeTravelSystem,
        weather: mockWeather,
        universeId: 'prime',
        qualityPreset: 'high',
        activeArchetype: 'anchor',
      });

      // Load
      const loadedData = await saveSystem.loadGame('load_test');

      assert.ok(loadedData);
      assert.equal(loadedData?.playerEntityId, entity.id);
    });

    it('should return null for non-existent save', async () => {
      if (!hasIndexedDB || !saveSystem) return; // Skip in Node.js
      const result = await saveSystem.loadGame('non_existent_slot');
      assert.equal(result, null);
    });
  });

  describe('deleteSave', () => {
    it('should delete an existing save', async () => {
      if (!hasIndexedDB || !saveSystem) return; // Skip in Node.js
      const mockWeather = {
        getState: () => ({ kind: 'clear' as const, intensity: 0.5, seed: 12345, time: 0 }),
      };

      // Create save
      await saveSystem.saveGame('delete_test', {
        playerEntityId: 'player_1',
        world: world,
        timeTravel: timeTravelSystem,
        weather: mockWeather,
        universeId: 'prime',
        qualityPreset: 'high',
        activeArchetype: 'anchor',
      });

      // Verify exists
      const beforeDelete = await saveSystem.listSlots();
      const hasBefore = beforeDelete.some(s => s.name === 'delete_test');
      assert.ok(hasBefore);

      // Delete
      await saveSystem.deleteSave('delete_test');

      // Verify deleted
      const afterDelete = await saveSystem.listSlots();
      const hasAfter = afterDelete.some(s => s.name === 'delete_test');
      assert.ok(!hasAfter);
    });
  });

  describe('listSlots', () => {
    it('should return all save slots sorted by timestamp', async () => {
      if (!hasIndexedDB || !saveSystem) return; // Skip in Node.js
      const mockWeather = {
        getState: () => ({ kind: 'clear' as const, intensity: 0.5, seed: 12345, time: 0 }),
      };

      await saveSystem.saveGame('slot1', {
        playerEntityId: 'player_1',
        world: world,
        timeTravel: timeTravelSystem,
        weather: mockWeather,
        universeId: 'prime',
        qualityPreset: 'high',
        activeArchetype: 'anchor',
      });

      // Small delay to ensure different timestamp
      await new Promise(r => setTimeout(r, 10));

      const entity2 = world.createEntity(['Transform']);
      await saveSystem.saveGame('slot2', {
        playerEntityId: entity2.id,
        world: world,
        timeTravel: timeTravelSystem,
        weather: mockWeather,
        universeId: 'prime',
        qualityPreset: 'high',
        activeArchetype: 'drifter',
      });

      const slots = await saveSystem.listSlots();
      assert.equal(slots.length, 2);
      // Should be sorted by timestamp (most recent first)
      assert.ok(slots[0].timestamp >= slots[1].timestamp);
    });
  });

  describe('getSaveMetadata', () => {
    it('should return metadata for existing save', async () => {
      if (!hasIndexedDB || !saveSystem) return; // Skip in Node.js
      const mockWeather = {
        getState: () => ({ kind: 'clear' as const, intensity: 0.5, seed: 12345, time: 0 }),
      };

      await saveSystem.saveGame('meta_test', {
        playerEntityId: 'player_1',
        world: world,
        timeTravel: timeTravelSystem,
        weather: mockWeather,
        universeId: 'prime',
        qualityPreset: 'high',
        activeArchetype: 'anchor',
      });

      const metadata = await saveSystem.getSaveMetadata('meta_test');
      assert.ok(metadata);
      assert.equal(metadata?.version, 1);
    });

    it('should return null for non-existent save', async () => {
      if (!hasIndexedDB || !saveSystem) return; // Skip in Node.js
      const metadata = await saveSystem.getSaveMetadata('non_existent');
      assert.equal(metadata, null);
    });
  });
});

describe('CRC32 Integrity', () => {
  describe('compute', () => {
    it('should compute consistent CRC32 checksums', () => {
      const data = { test: 'data', number: 42 };
      const checksum = CRC32.compute(JSON.stringify(data));
      assert.equal(typeof checksum, 'number');
      assert.ok(checksum >= 0 && checksum <= 0xFFFFFFFF);
    });

    it('should compute different checksums for different data', () => {
      const data1 = JSON.stringify({ value: 123 });
      const data2 = JSON.stringify({ value: 456 });
      const checksum1 = CRC32.compute(data1);
      const checksum2 = CRC32.compute(data2);
      assert.notEqual(checksum1, checksum2);
    });
  });

  describe('verify', () => {
    it('should verify correct checksum', () => {
      const data = JSON.stringify({ value: 123 });
      const checksum = CRC32.compute(data);
      assert.ok(CRC32.verify(data, checksum));
    });

    it('should detect data corruption', () => {
      const data = JSON.stringify({ value: 123 });
      const checksum = CRC32.compute(data);
      const corruptedData = data.replace('1', '9');
      assert.ok(!CRC32.verify(corruptedData, checksum));
    });
  });
});

describe('World State Export/Import', () => {
  let world: World;

  beforeEach(() => {
    world = createWorld({ maxEntities: 100 });
  });

  describe('exportState', () => {
    it('should export world state as a snapshot', () => {
      const entity = world.createEntity(['Transform', 'Character']);
      const snapshot = world.exportState();

      assert.ok(snapshot);
      assert.equal(snapshot.version, 0);
      assert.ok(Array.isArray(snapshot.entities));
      assert.ok(Array.isArray(snapshot.archetypes));
    });

    it('should include current tick in export', () => {
      world.tick();
      world.tick();
      const snapshot = world.exportState();

      assert.equal(snapshot.tick, 2);
    });
  });

  describe('importState', () => {
    it('should import state into world', () => {
      // Create and export
      const entity = world.createEntity(['Transform', 'Character']);
      world.tick();
      const exported = world.exportState();

      // Create new world and import
      const newWorld = createWorld({ maxEntities: 100 });
      newWorld.importState(exported);

      // Verify state was restored
      const importedState = newWorld.exportState();
      assert.equal(importedState.tick, exported.tick);
    });
  });
});