import { isItem, rewardById } from './catalog';
import { isFull, type Held } from './held';

// What a player has won (inventory.tsx): the rewards owned for good, and
// how many of each item they hold. The one place that says whether they can
// be given a reward, so the payout never offers one that giving would
// refuse (src/arcade/payout.ts).
export type Have = { owned: ReadonlySet<string>; held: Held };

// Whether the player can be given this reward: an item, while they hold
// fewer than anyone can (held.ts isFull); anything else, until they own it.
// Never one the catalog doesn't know.
export function canGive(have: Have, id: string): boolean {
  if (!rewardById(id)) return false;
  return isItem(id) ? !isFull(have.held, id) : !have.owned.has(id);
}
