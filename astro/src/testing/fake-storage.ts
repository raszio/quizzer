// The browser's storage, for tests.
import type { StorageSource } from '../storage.ts';

/** Like localStorage, which keeps only text. A full one refuses to store more. */
export function fakeStorage({ full = false } = {}): StorageSource {
  const items = new Map<string, string>();
  const storage = {
    getItem: (key: string) => items.get(key) ?? null,
    setItem(key: string, value: string) {
      if (full) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      items.set(key, value);
    },
    removeItem: (key: string) => void items.delete(key),
  };
  return () => storage;
}

/** Like a browser that blocks site data: even looking at localStorage fails. */
export const blockedStorage: StorageSource = () => {
  throw new DOMException('The operation is insecure.', 'SecurityError');
};
