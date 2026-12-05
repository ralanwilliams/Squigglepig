import { CARRY } from '../../src/items/catalog';
import { isItem } from '../../src/rewards/catalog';
import type { Have } from '../../src/rewards/have';

// What a player has won, for the payout's tests (src/arcade/payout.ts).

// The rewards owned, and how many of each item held.
export const have = (owned: string[] = [], held: Record<string, number> = {}): Have => ({ owned: new Set(owned), held });

// Everything in `list` won: each reward owned, and each item held as many
// times as it can be (an item is never owned, only held).
export const wonAll = (list: readonly { id: string }[]): Have =>
  have(
    list.filter((r) => !isItem(r.id)).map((r) => r.id),
    Object.fromEntries(list.filter((r) => isItem(r.id)).map((r) => [r.id, CARRY]))
  );
