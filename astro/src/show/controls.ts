// What the Host's keyboard or clicker does. Clickers send Page Down and Page Up.
import type { Direction } from './steps.ts';

type KeyPress = Pick<KeyboardEvent, 'key' | 'repeat' | 'altKey' | 'ctrlKey' | 'metaKey'>;

const DIRECTIONS = new Map<string, Direction>([
  ['ArrowRight', 1], [' ', 1], ['PageDown', 1],
  ['ArrowLeft', -1], ['PageUp', -1],
]);

/** Null when the key is not ours, such as a browser shortcut or a key held down. */
export function directionOfKey({ key, repeat, altKey, ctrlKey, metaKey }: KeyPress): Direction | null {
  if (repeat || altKey || ctrlKey || metaKey) return null;
  return DIRECTIONS.get(key) ?? null;
}
