import { CARRY } from '../items/catalog';

// The items a player holds (src/items/catalog.ts), as a count of each, by
// id: what the inventory keeps for them (inventory.tsx). Unlike the other
// rewards, which are owned once, an item is used up and can be won again.
// Plain functions, so the counting can be tested without a phone.

export type Held = Readonly<Record<string, number>>;

export const NONE: Held = {};

// The biggest saved count that's read as real; anything over is junk.
const MOST_SAVED = 999;

const has = (held: Held, id: string) => Object.prototype.hasOwnProperty.call(held, id);

// How many of an item are held.
export const countOf = (held: Held, id: string): number => (has(held, id) ? held[id] : 0);

// Whether the player holds as many of an item as anyone can (CARRY).
export const isFull = (held: Held, id: string) => countOf(held, id) >= CARRY;

// The saved counts, read defensively: on the web anyone can edit them. Only
// item ids (`item.<name>`) with whole counts from 1 are kept, one from a
// newer version of the app included, as an owned id the catalog doesn't
// list is kept. A count over CARRY is kept as saved: CARRY only limits what
// can be given.
export function readHeld(saved: unknown): Held {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return NONE;
  const held: Record<string, number> = {};
  for (const [id, n] of Object.entries(saved)) {
    if (id.startsWith('item.') && Number.isInteger(n) && n >= 1 && n <= MOST_SAVED) held[id] = n;
  }
  return held;
}

// One more of an item, or null when the player already holds CARRY of it.
export function giveOne(held: Held, id: string): Held | null {
  return isFull(held, id) ? null : { ...held, [id]: countOf(held, id) + 1 };
}

// One fewer of an item, used up, or null when the player holds none.
export function spendOne(held: Held, id: string): Held | null {
  const n = countOf(held, id);
  if (n < 1) return null;
  const rest = { ...held };
  if (n === 1) delete rest[id];
  else rest[id] = n - 1;
  return rest;
}
