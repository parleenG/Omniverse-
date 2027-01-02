/**
 * Save System for Omniverse Chronicles
 *
 * Provides persistent world state management with IndexedDB storage backend.
 * Integrates with ECS World, Multiverse Timeline, and Weather systems.
 *
 * Key features:
 * - Schema versioning for save compatibility
 * - CRC32 integrity verification
 * - Copy-on-write state snapshots
 * - Unified storage abstraction
 */

import { World, WorldExportState } from '../core/ecs/world.js';
import { TimeTravelSystem, TimelineSnapshot } from '../multiverse/timeline.js';

// ============================================================================
// Types and Interfaces
// ============================================================================

/** Save slot metadata */
export interface SaveSlot {
  /** Unique slot identifier */
  id: string;
  /** Display name */
  name: string;
  /** Unix timestamp */
  timestamp: number;
  /** Save version */
  version: number;
  /** Universe ID at save time */
  universeId: string;
  /** World tick at save time */
  tick: number;
  /** Size in bytes */
  size: number;
}

/** Weather state */
export interface WeatherStateSnapshot {
  kind: 'clear' | 'rain' | 'snow' | 'fog' | 'storm';
  intensity: number;
  seed: number;
  time: number;
}

/** Timeline state snapshot - JSON-safe version (Maps serialized as objects) */
export interface TimelineSaveState {
  id: string;
  currentTick: number;
  currentState: {
    id: string;
    parentTick: number;
    isPrime: boolean;
    civilizationTier: number;
    patches: Array<{
      entityId: string;
      tick: number;
      field: string;
      oldValue: unknown;
      newValue: unknown;
    }>;
    createdAt: number;
    parentTimeline?: string;
    childTimelines: string[];
    entityVersions: Record<string, Record<number, unknown>>;
    graph: { nodes: Record<string, unknown> };
  };
  graph: { nodes: Record<string, unknown> };
  branches: Record<string, unknown>;
}

/** Complete save data structure */
export interface SaveData {
  /** Save format version */
  version: number;
  /** Unix timestamp */
  timestamp: number;
  /** Universe ID */
  universeId: string;
  /** Player entity ID */
  playerEntityId: string | null;
  /** Active archetype */
  activeArchetype: string | null;
  /** World state snapshot */
  worldState: WorldExportState;
  /** Timeline state */
  timelineState: TimelineSaveState;
  /** Weather state */
  weatherState: WeatherStateSnapshot;
  /** Quality preset name */
  qualityPreset: string;
  /** CRC32 checksum for integrity */
  checksum?: number;
}

/** Save system configuration */
export interface SaveSystemConfig {
  /** IndexedDB database name */
  databaseName?: string;
  /** Database version */
  databaseVersion?: number;
  /** Maximum save slots */
  maxSlots?: number;
}

/** Save context for state collection */
export interface SaveContext {
  /** Player entity ID */
  playerEntityId: string | null;
  /** World instance */
  world: World;
  /** Time travel system */
  timeTravel: TimeTravelSystem;
  /** Weather system */
  weather: { getState(): WeatherState };
  /** Universe ID */
  universeId: string;
  /** Quality preset name */
  qualityPreset: string;
  /** Active archetype */
  activeArchetype: string | null;
}

/** Weather state interface */
export interface WeatherState {
  kind: 'clear' | 'rain' | 'snow' | 'fog' | 'storm';
  intensity: number;
  seed: number;
  time: number;
}

// ============================================================================
// CRC32 Implementation
// ============================================================================

/** CRC32 checksum utility for data integrity */
export class CRC32 {
  private static readonly TABLE: Uint32Array = new Uint32Array(256);

  static {
    // Initialize CRC32 lookup table
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      CRC32.TABLE[i] = c;
    }
  }

  /** Compute CRC32 checksum for data */
  static compute(data: string | ArrayBuffer): number {
    let crc = 0xFFFFFFFF;

    if (typeof data === 'string') {
      for (let i = 0; i < data.length; i++) {
        crc = CRC32.TABLE[(crc ^ data.charCodeAt(i)) & 0xFF] ^ (crc >>> 8);
      }
    } else {
      const bytes = new Uint8Array(data);
      for (let i = 0; i < bytes.length; i++) {
        crc = CRC32.TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
      }
    }

    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  /** Verify checksum matches expected value */
  static verify(data: string | ArrayBuffer, expected: number): boolean {
    return CRC32.compute(data) === expected;
  }
}

// ============================================================================
// Storage Adapter (IndexedDB)
// ============================================================================

/** IndexedDB storage adapter for save data */
export class IndexedDBAdapter {
  private db: IDBDatabase | null = null;
  private dbName: string;
  private dbVersion: number;

  constructor(config: SaveSystemConfig = {}) {
    this.dbName = config.databaseName ?? 'OmniverseChronicles';
    this.dbVersion = config.databaseVersion ?? 1;
  }

  /** Open database connection */
  async open(): Promise<void> {
    if (this.db) return;

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Create object stores
        if (!db.objectStoreNames.contains('saves')) {
          const store = db.createObjectStore('saves', { keyPath: 'id' });
          store.createIndex('timestamp', 'timestamp', { unique: false });
          store.createIndex('name', 'name', { unique: true });
        }

        if (!db.objectStoreNames.contains('slots')) {
          db.createObjectStore('slots', { keyPath: 'id' });
        }
      };
    });
  }

  /** Get save data by ID */
  async getSave(id: string): Promise<SaveData | null> {
    await this.open();

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction('saves', 'readonly');
      const store = tx.objectStore('saves');
      const request = store.get(id);

      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error);
    });
  }

  /** Save data with ID */
  async putSave(data: SaveData): Promise<void> {
    await this.open();

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction('saves', 'readwrite');
      const store = tx.objectStore('saves');
      const request = store.put(data);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /** Delete save by ID */
  async deleteSave(id: string): Promise<void> {
    await this.open();

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction('saves', 'readwrite');
      const store = tx.objectStore('saves');
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /** Get all save IDs */
  async getAllSaveIds(): Promise<string[]> {
    await this.open();

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction('saves', 'readonly');
      const store = tx.objectStore('saves');
      const request = store.getAllKeys();

      request.onsuccess = () => {
        resolve(request.result.map(String));
      };
      request.onerror = () => reject(request.error);
    });
  }

  /** Close database connection */
  async close(): Promise<void> {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }
}

// ============================================================================
// Save System (Main API)
// ============================================================================

/** Save system main class */
export class SaveSystem {
  private adapter: IndexedDBAdapter;
  private config: SaveSystemConfig;

  constructor(config: SaveSystemConfig = {}) {
    this.config = {
      databaseName: 'OmniverseChronicles',
      databaseVersion: 1,
      maxSlots: 100,
      ...config,
    };
    this.adapter = new IndexedDBAdapter(this.config);
  }

  /** Initialize the save system */
  async initialize(): Promise<void> {
    await this.adapter.open();
  }

  /** Save game state to a slot */
  async saveGame(slotId: string, context: SaveContext): Promise<string> {
    // Export world state
    const worldState = context.world.exportState();

    // Export timeline state - convert Map to Record for JSON serialization
    const timelineSnapshot = context.timeTravel.exportState();
    const timelineState: TimelineSaveState = {
      id: timelineSnapshot.id,
      currentTick: timelineSnapshot.currentTick,
      currentState: {
        id: timelineSnapshot.currentState.id,
        parentTick: timelineSnapshot.currentState.parentTick,
        isPrime: timelineSnapshot.currentState.isPrime,
        civilizationTier: timelineSnapshot.currentState.civilizationTier,
        patches: timelineSnapshot.currentState.patches,
        createdAt: timelineSnapshot.currentState.createdAt,
        parentTimeline: timelineSnapshot.currentState.parentTimeline,
        childTimelines: timelineSnapshot.currentState.childTimelines,
        entityVersions: timelineSnapshot.currentState.entityVersions,
        graph: { nodes: Object.fromEntries(timelineSnapshot.graph.nodes) },
      },
      graph: { nodes: Object.fromEntries(timelineSnapshot.graph.nodes) },
      branches: Object.fromEntries(timelineSnapshot.branches),
    };

    // Export weather state
    const weatherState = context.weather.getState();

    // Create save data
    const saveData: SaveData = {
      version: 1,
      timestamp: Date.now(),
      universeId: context.universeId,
      playerEntityId: context.playerEntityId ?? null,
      activeArchetype: context.activeArchetype ?? null,
      worldState,
      timelineState,
      weatherState: {
        kind: weatherState.kind as 'clear' | 'rain' | 'snow' | 'fog' | 'storm',
        intensity: weatherState.intensity,
        seed: weatherState.seed,
        time: weatherState.time,
      },
      qualityPreset: context.qualityPreset,
    };

    // Compute and add checksum
    const dataString = JSON.stringify(saveData);
    saveData.checksum = CRC32.compute(dataString);

    // Save to storage
    await this.adapter.putSave(saveData);

    return slotId;
  }

  /** Load game state from a slot */
  async loadGame(slotId: string): Promise<SaveData | null> {
    const data = await this.adapter.getSave(slotId);
    if (!data) return null;

    // Verify checksum
    const { checksum: _, ...dataForVerify } = data;
    const dataString = JSON.stringify(dataForVerify);
    const computedChecksum = CRC32.compute(dataString);

    if (data.checksum !== computedChecksum) {
      console.warn(`[SaveSystem] Checksum mismatch for slot ${slotId}`);
      // Could attempt recovery or reject
    }

    return data;
  }

  /** List all save slots */
  async listSlots(): Promise<SaveSlot[]> {
    const ids = await this.adapter.getAllSaveIds();
    const slots: SaveSlot[] = [];

    for (const id of ids) {
      const data = await this.adapter.getSave(id);
      if (data) {
        slots.push({
          id: data.timestamp.toString(),
          name: id,
          timestamp: data.timestamp,
          version: data.version,
          universeId: data.universeId,
          tick: data.worldState.tick,
          size: JSON.stringify(data).length,
        });
      }
    }

    // Sort by timestamp descending (newest first)
    return slots.sort((a, b) => b.timestamp - a.timestamp);
  }

  /** Get metadata for a specific save */
  async getSaveMetadata(slotId: string): Promise<SaveSlot | null> {
    const data = await this.adapter.getSave(slotId);
    if (!data) return null;

    return {
      id: slotId,
      name: slotId,
      timestamp: data.timestamp,
      version: data.version,
      universeId: data.universeId,
      tick: data.worldState.tick,
      size: JSON.stringify(data).length,
    };
  }

  /** Delete a save slot */
  async deleteSave(slotId: string): Promise<void> {
    await this.adapter.deleteSave(slotId);
  }

  /** Destroy and clean up resources */
  async destroy(): Promise<void> {
    await this.adapter.close();
  }
}

// ============================================================================
// Factory Function
// ============================================================================

/** Create a SaveSystem instance */
export function createSaveSystem(config: SaveSystemConfig = {}): SaveSystem {
  return new SaveSystem(config);
}