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
