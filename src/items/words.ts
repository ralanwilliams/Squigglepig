import { CARRY, EFFECTS, type Item } from './catalog';
import type { TurnPhase } from '../state/rules';

// What the screens say about an item beyond its name and what it does
// (catalog.ts `does`): when it can be used, and how many the player holds.
// Plain strings, so they're tested without drawing anything.

// The stages as players know them (WorkStage: prompts, drawing and guessing).
const STAGE_WORDS: Record<TurnPhase, string> = { prompts: 'writing prompts', draw: 'drawing', caption: 'guessing' };

// "a", "a or b", "a, b or c".
function either(words: readonly string[]): string {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}`;
}

// When an item can be used, from its effect's stages (catalog.ts EFFECTS).
export function whenUsed(item: Pick<Item, 'effect'>): string {
  return `Use it while ${either(EFFECTS[item.effect.type].stages.map((s) => STAGE_WORDS[s]))}.`;
}

// How many of an item the player holds, and the most they can.
export function holding(held: number): string {
  return held > 0 ? `You have ${held}. You can carry ${CARRY}.` : 'You have none. Win them in Play Solo.';
}
