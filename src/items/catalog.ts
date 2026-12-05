import type { Tier } from '../rewards/catalog';
import type { TurnPhase } from '../state/rules';

// The in-game items: one-time things a player uses in the middle of a
// multiplayer game. They're won in the arcade like every other reward
// (src/rewards/catalog.ts lists them as the `item` kind), but they're used
// up: a player holds a count of each (src/rewards/held.ts), up to CARRY.
//
// An item is what it does (its effect) and who it's aimed at:
//   self — the player who uses it; it isn't thrown at anyone;
//   one  — another player, of the user's choosing;
//   all  — everyone else.
//
// To add an item that does what one already does by a different amount (a
// −10 s, a longer mud), add a line to ITEMS. To add a new kind of effect,
// add it to Effect and EFFECTS, and give it a builder like mud() below.
// Ids are saved on the phone, so once an item has shipped its id never
// changes.
//
// Plain data with no React Native in it, like the rewards catalog, so the
// previews build from it too.

// The most of one item a player can hold. Holding this many, they can't be
// given another (src/rewards/held.ts giveOne).
export const CARRY = 5;

export const AIMS = ['self', 'one', 'all'] as const;
export type Aim = (typeof AIMS)[number];

// What an item does to whoever it's aimed at:
//   time        — their clock this stage: + adds seconds, − takes them away;
//   mud         — a muddy pig trots across their drawing, leaving mud over it
//                 for `seconds` (on their screen only: the drawing handed in
//                 is clean);
//   widestBrush — their brush at its widest for `seconds`, whatever they
//                 had chosen.
export type Effect =
  | { type: 'time'; seconds: number }
  | { type: 'mud'; seconds: number }
  | { type: 'widestBrush'; seconds: number };
export type EffectType = Effect['type'];

// What each kind of effect needs: the stages it can be used in, of those
// played against the clock (src/state/rules.ts TurnPhase), the only ones
// items are used in. Time works on any clock; mud and the widest brush only
// on a canvas being drawn on.
export const EFFECTS: Record<EffectType, { stages: readonly TurnPhase[] }> = {
  time: { stages: ['prompts', 'draw', 'caption'] },
  mud: { stages: ['draw'] },
  widestBrush: { stages: ['draw'] },
};

// One item. `label` is its name (the Rewards screen, the payout); `short`
// fits under its button in the game's tray; `does` says what it does, in a
// line. `soon` lists one before the game can use it (src/rewards/catalog.ts):
// shown as coming soon, never won, and in the game's tray only in a
// development build (tray.ts offeredItems).
export type Item = {
  id: string;
  label: string;
  short: string;
  tier: Tier;
  aim: Aim;
  effect: Effect;
  does: string;
  soon?: true;
};

// What an item is, less where it sits in the catalog (its id, its tier).
type Details = Pick<Item, 'label' | 'short' | 'aim' | 'effect' | 'does'>;

const MINUS = '−'; // a true minus sign, the width of the plus
// A number of seconds with its sign: +15, −30.
export const signed = (n: number) => (n > 0 ? '+' : MINUS) + Math.abs(n);
const unit = (n: number) => (Math.abs(n) === 1 ? 'second' : 'seconds');
const seconds = (n: number) => `${Math.abs(n)} ${unit(n)}`;

// A change to a clock: seconds added to the user's own, or taken off another
// player's (`one`) or everyone else's (`all`).
export function clock(by: number, aim: Aim = by > 0 ? 'self' : 'one'): Details {
  const does =
    aim === 'self'
      ? `Adds ${seconds(by)} to your own clock, at once.`
      : aim === 'one'
        ? `Takes ${seconds(by)} off the clock of a player you choose.`
        : `Takes ${seconds(by)} off everyone else's clock.`;
  return { label: `${signed(by)} ${unit(by)}`, short: `${signed(by)} s`, aim, effect: { type: 'time', seconds: by }, does };
}

export function mud(lasts: number): Details {
  return {
    label: 'Muddy Pig',
    short: 'Mud',
    aim: 'one',
    effect: { type: 'mud', seconds: lasts },
    does: `A muddy pig trots across another player's drawing, leaving mud over it for ${seconds(lasts)}.`,
  };
}

export function widestBrush(lasts: number): Details {
  return {
    label: 'Sausage Fingers',
    short: 'Sausage',
    aim: 'one',
    effect: { type: 'widestBrush', seconds: lasts },
    does: `Another player can only draw with the widest brush for ${seconds(lasts)}.`,
  };
}

// Every item, by tier. The Help & FAQ page (site/help.html) lists them too,
// with what they do: change it with them.
export const ITEMS: Item[] = [
  { id: 'item.mud', tier: 'common', ...mud(8) },
  { id: 'item.minus5', tier: 'common', ...clock(-5) },

  { id: 'item.sausage', tier: 'rare', ...widestBrush(15) },
  { id: 'item.plus15', tier: 'rare', ...clock(15) },
  { id: 'item.minus15', tier: 'rare', ...clock(-15) },

  { id: 'item.lightning', tier: 'premium', ...clock(-15, 'all'), label: 'Lightning Round', short: 'Lightning' },
  { id: 'item.plus30', tier: 'premium', ...clock(30) },
  { id: 'item.minus30', tier: 'premium', ...clock(-30) },
];

// The item with this id, if there is one.
export const itemById = (id: string): Item | undefined => ITEMS.find((i) => i.id === id);
