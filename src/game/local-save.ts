export type StorageReader = Pick<Storage, 'getItem'>;
export type StorageWriter = Pick<Storage, 'setItem'>;

export function readStorageString(
  key: string,
  getStorage: () => StorageReader = () => localStorage
): string | null {
  try {
    return getStorage().getItem(key);
  } catch {
    return null;
  }
}

export function readJsonSave<T extends object>(
  key: string,
  getStorage: () => StorageReader = () => localStorage
): Partial<T> {
  try {
    const raw = getStorage().getItem(key);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Partial<T>;
  } catch {
    return {};
  }
}

export function writeJsonSave<T extends object>(
  key: string,
  value: T,
  getStorage: () => StorageWriter = () => localStorage
): boolean {
  try {
    getStorage().setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function sanitizeNumericRecord<K extends string>(
  candidate: unknown,
  allowedKeys: readonly K[],
  maximum = 1_000_000
): Partial<Record<K, number>> {
  if (!isRecord(candidate)) return {};
  const clean: Partial<Record<K, number>> = {};
  for (const key of allowedKeys) {
    const value = candidate[key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      clean[key] = Math.max(0, Math.min(maximum, Math.floor(value)));
    }
  }
  return clean;
}

export function sanitizeNumberMap(
  candidate: unknown,
  allowedKeys: readonly string[],
  maximum = 1_000_000
): Record<string, number> {
  if (!isRecord(candidate)) return {};
  const clean: Record<string, number> = {};
  for (const key of allowedKeys) {
    const value = candidate[key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      clean[key] = Math.max(0, Math.min(maximum, Math.floor(value)));
    }
  }
  return clean;
}

export function sanitizeNestedNumberMap(
  candidate: unknown,
  allowedOuterKeys: readonly string[],
  allowedInnerKeys: readonly string[],
  maximum = 1_000_000
): Record<string, Record<string, number>> {
  if (!isRecord(candidate)) return {};
  const clean: Record<string, Record<string, number>> = {};
  for (const outerKey of allowedOuterKeys) {
    const inner = sanitizeNumberMap(candidate[outerKey], allowedInnerKeys, maximum);
    if (Object.keys(inner).length) clean[outerKey] = inner;
  }
  return clean;
}

export function sanitizeIndexArray(candidate: unknown, maximumIndex: number): number[] {
  if (!Array.isArray(candidate)) return [];
  return [...new Set(candidate.filter((value): value is number =>
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < maximumIndex
  ))];
}

export function sanitizeIndexMap(candidate: unknown, maximumIndex: number): Record<string, number[]> {
  if (!isRecord(candidate)) return {};
  const clean: Record<string, number[]> = {};
  for (const [key, value] of Object.entries(candidate)) {
    const indices = sanitizeIndexArray(value, maximumIndex);
    if (indices.length) clean[key] = indices;
  }
  return clean;
}

export function sanitizeStringArray(candidate: unknown, maximumItems = 500, maximumLength = 100): string[] {
  if (!Array.isArray(candidate)) return [];
  const values = candidate.filter((value): value is string =>
    typeof value === 'string' && value.length > 0 && value.length <= maximumLength
  );
  return [...new Set(values)].slice(0, maximumItems);
}

export function sanitizeConfiguration(candidate: unknown): {
  speed: 0 | 1 | 2;
  fuel: 0 | 1 | 2;
  cargo: 0 | 1 | 2;
  durability: 0 | 1 | 2;
} {
  const value = isRecord(candidate) ? candidate : {};
  const tier = (input: unknown): 0 | 1 | 2 =>
    typeof input === 'number' && Number.isFinite(input)
      ? Math.max(0, Math.min(2, Math.floor(input))) as 0 | 1 | 2
      : 0;
  return { speed: tier(value.speed), fuel: tier(value.fuel), cargo: tier(value.cargo), durability: tier(value.durability) };
}

export type SanitizedFleetShipState = {
  shipClass: 'EXPLORER' | 'SCOUT' | 'HAULER';
  configuration: ReturnType<typeof sanitizeConfiguration>;
  fuel: number;
  hullIntegrity: number;
  engineTier: number;
  fuelTankTier: number;
  scannerTier: number;
  suitTier: number;
  suitIntegrity: number;
};

export function sanitizeFleetShipStates(
  candidate: unknown,
  allowedBlueprintIds: readonly string[]
): Record<string, SanitizedFleetShipState> {
  if (!isRecord(candidate)) return {};
  const clean: Record<string, SanitizedFleetShipState> = {};
  const allowed = new Set(allowedBlueprintIds);
  const shipClasses = new Set(['EXPLORER', 'SCOUT', 'HAULER']);
  const bounded = (value: unknown, fallback: number, maximum: number) =>
    typeof value === 'number' && Number.isFinite(value)
      ? Math.max(0, Math.min(maximum, value))
      : fallback;
  for (const id of allowedBlueprintIds) {
    const value = candidate[id];
    if (!allowed.has(id) || !isRecord(value) || !shipClasses.has(String(value.shipClass))) continue;
    clean[id] = {
      shipClass: value.shipClass as SanitizedFleetShipState['shipClass'],
      configuration: sanitizeConfiguration(value.configuration),
      fuel: bounded(value.fuel, 0, 1_000_000),
      hullIntegrity: bounded(value.hullIntegrity, 100, 100),
      engineTier: Math.floor(bounded(value.engineTier, 0, 3)),
      fuelTankTier: Math.floor(bounded(value.fuelTankTier, 0, 3)),
      scannerTier: Math.floor(bounded(value.scannerTier, 0, 3)),
      suitTier: Math.floor(bounded(value.suitTier, 0, 3)),
      suitIntegrity: bounded(value.suitIntegrity, 100, 100)
    };
  }
  return clean;
}

export function chooseVersionedSave<T extends object & { schemaVersion?: number }>(
  current: Partial<T>,
  legacy: Partial<T>,
  expectedVersion: number
): { snapshot: Partial<T>; migrated: boolean } {
  if (current.schemaVersion === expectedVersion) return { snapshot: current, migrated: false };
  if (typeof current.schemaVersion === 'number' && current.schemaVersion > expectedVersion) return { snapshot: {}, migrated: false };
  if (Object.keys(legacy).length > 0) return { snapshot: legacy, migrated: true };
  if (Object.keys(current).length > 0 && current.schemaVersion === undefined) {
    return { snapshot: current, migrated: true };
  }
  return { snapshot: {}, migrated: false };
}
