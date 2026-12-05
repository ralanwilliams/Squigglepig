import { ITEMS, type Item } from './catalog';
import { canHit, canUse, landsOn, type Refusal, type StageNow } from './rules';

// What the game's tray shows (ItemTray.tsx), worked out from the same rules
// the keeper answers an ask by (./rules.ts), so the tray never offers what
// the keeper would turn away, and fades what it would, saying why. No React,
// so it's tested on its own (tests/item-tray.test.ts).

// The items the game offers: every one, less those still coming soon
// (catalog.ts `soon`), which only a development build offers, as the payout
// does (src/arcade/payout.ts). With none to offer, there's no tray.
export function offeredItems(includeSoon = typeof __DEV__ !== 'undefined' && __DEV__): Item[] {
  return ITEMS.filter((item) => includeSoon || !item.soon);
}

// One item in the tray: how many the player holds, and why they can't use
// it now (null if they can).
export type TraySlot = { item: Item; count: number; why: Refusal | null };

// Why `by` can't use `item` now, whoever they'd aim it at: Lightning also
// needs someone it would land on.
function whyNot(s: StageNow, by: string, item: Item): Refusal | null {
  const why = canUse(s, by, item);
  if (why || item.aim !== 'all') return why;
  const landing = landsOn(s, by, item, '');
  return 'why' in landing ? landing.why : null;
}

// The items `by` holds of those offered, in the catalog's order.
export function traySlots(s: StageNow, by: string, count: (id: string) => number, offered: readonly Item[]): TraySlot[] {
  return offered.filter((item) => count(item.id) > 0).map((item) => ({ item, count: count(item.id), why: whyNot(s, by, item) }));
}

// The players `item` can be aimed at, in the order the tray shows their
// heads: those it can hit first, the highest score first (ties as they sit
// in the round), so the likeliest target is in view without scrolling; then
// those it can't (handed in, away, hit enough, at the floor), as they sit.
// Only players in the round: not `by`, nor anyone who has left it. The tray
// keeps this order while it's open, so a head never slides under a finger.
export function aimOrder(s: StageNow, by: string, item: Item, scores: Readonly<Record<string, number>>): string[] {
  const seat = (name: string) => s.roster.indexOf(name);
  const why = new Map(s.roster.map((name) => [name, canHit(s, by, name, item)]));
  const others = s.roster.filter((name) => why.get(name) !== 'target');
  const can = others.filter((name) => why.get(name) === null);
  const cant = others.filter((name) => why.get(name) !== null);
  can.sort((a, b) => (scores[b] ?? 0) - (scores[a] ?? 0) || seat(a) - seat(b));
  return [...can, ...cant];
}

// One head in the tray: why `item` can't be thrown at them now (null if it can).
export type Target = { name: string; why: Refusal | null };

// The heads in the order given (aimOrder, as the tray opened), each as it
// stands now.
export function targetsOf(s: StageNow, by: string, item: Item, order: readonly string[]): Target[] {
  return order.map((name) => ({ name, why: canHit(s, by, name, item) }));
}
