// Values kept in the browser, as JSON.

/** Gives localStorage or sessionStorage. A function, because a browser that blocks site data already fails there. */
export type StorageSource = () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * One value under `key`; `empty` stands for nothing stored. Never throws: what
 * the browser refuses to store is kept in memory, until the page is closed.
 */
export function jsonStore<Value>(storage: StorageSource, key: string, empty: Value) {
  /** Set while the storage does not have the latest value. */
  let unsaved: { value: Value } | undefined;

  return {
    load(): Value {
      if (unsaved) return unsaved.value;
      try {
        return JSON.parse(storage().getItem(key) ?? 'null') ?? empty;
      } catch {
        return empty;
      }
    },
    save(value: Value) {
      try {
        storage().setItem(key, JSON.stringify(value));
        unsaved = undefined;
      } catch {
        unsaved = { value };
      }
    },
    clear() {
      try {
        storage().removeItem(key);
        unsaved = undefined;
      } catch {
        unsaved = { value: empty };
      }
    },
  };
}
