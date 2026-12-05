import { CARRY, EFFECTS, type Item } from './catalog';
import { HITS_A_STAGE, type Refusal } from './rules';
import { TIME_FLOOR } from './time';
import type { TurnPhase } from '../state/rules';

// What the screens say about an item beyond its name and what it does
// (catalog.ts `does`): when it can be used, how many the player holds, why
// it can't be used now, and why a player can't be aimed at. Plain strings,
// so they're tested without drawing anything.

// The stages as players know them (WorkStage: prompts, drawing and guessing).
const STAGE_WORDS: Record<TurnPhase, string> = { prompts: 'writing prompts', draw: 'drawing', caption: 'guessing' };

// "a", "a or b", "a, b or c".
function either(words: readonly string[]): string {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}`;
}

// "once", "twice", "3 times".
const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

// The stages an item can be used in, from its effect's (catalog.ts EFFECTS):
// "drawing", "writing prompts, drawing or guessing".
const stagesOf = (item: Pick<Item, 'effect'>) => either(EFFECTS[item.effect.type].stages.map((s) => STAGE_WORDS[s]));

// When an item can be used.
export function whenUsed(item: Pick<Item, 'effect'>): string {
  return `Use it while ${stagesOf(item)}.`;
}

// How many of an item the player holds, and the most they can.
export function holding(held: number): string {
  return held > 0 ? `You have ${held}. You can carry ${CARRY}.` : 'You have none. Win them in Play Solo.';
}

// The game's tray when the player holds no items.
export const NO_ITEMS = 'No items. Win them in Play Solo.';

// Why an item can't be used (./rules.ts REFUSALS), as the player is told:
// `item` is the one they tried, `at` who they aimed it at. Every refusal has
// its words: TypeScript won't build this until a new one does.
type Said = { item?: Pick<Item, 'label' | 'effect'>; at: string };
const REFUSAL_WORDS: Record<Refusal, (s: Said) => string> = {
  off: () => 'This game has no items.',
  stage: () => 'Too late: the game has moved on.',
  item: ({ item }) => (item ? `${item.label} can only be used while ${stagesOf(item)}.` : 'That item can’t be used now.'),
  turn: () => 'Your turn is over, so you can’t use an item now.',
  used: () => 'One item a turn: you’ve used yours.',
  target: ({ at }) => (at ? `${at} isn’t in this round.` : 'Pick a player to aim at.'),
  done: ({ at }) => `${at} has already handed in.`,
  away: ({ at }) => `${at} doesn’t have the game open.`,
  hits: ({ at }) => `${at} has been hit ${times(HITS_A_STAGE)} this turn already.`,
  low: ({ at }) => `${at} is down to their last ${TIME_FLOOR} seconds.`,
  nobody: ({ item }) => `There’s nobody left for ${item?.label ?? 'it'} to hit.`,
};

export function refusalWords(why: Refusal, item?: Pick<Item, 'label' | 'effect'>, at = ''): string {
  return REFUSAL_WORDS[why]({ item, at });
}

// What a screen reader says for a head in the tray: what tapping it does, or
// why it can't be aimed at ("Bo, away").
export function aimLabel(item: Pick<Item, 'label'>, name: string, why: Refusal | null): string {
  return why ? `${name}, ${targetState(why)}` : `Throw ${item.label} at ${name}`;
}

// Why a player can't be aimed at, in a word or two, after their name.
// Nothing for one who can be.
export function targetState(why: Refusal | null): string {
  switch (why) {
    case null:
      return '';
    case 'done':
      return 'handed in';
    case 'away':
      return 'away';
    case 'hits':
      return `hit ${times(HITS_A_STAGE)}`;
    case 'low':
      return `last ${TIME_FLOOR} seconds`;
    default:
      return 'can’t be hit';
  }
}
