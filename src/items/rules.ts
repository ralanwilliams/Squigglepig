import { isTurnPhase, stillToGo, type Chain, type Phase } from '../state/rules';
import { EFFECTS, itemById, type Item } from './catalog';
import { hitsOn, playFor, playsAt, type Ask, type Play } from './plays';
import { deadlineOf, moveFor } from './time';

// Who can use which item, when, and at whom: what the keeper of the game's
// clock checks before it allows a play (./plays.ts), and what a phone checks
// before it asks, so a player isn't left waiting on an ask the keeper would
// turn away. No React and no network, so it's tested on its own
// (tests/item-rules.test.ts).
//
//  - Only in a game that has items (src/state/rules.ts gameHasItems: every
//    player's app knows them, and it's not a two-player game).
//  - Only while writing prompts, drawing or guessing: never at the reveal or
//    in a Pig Off. And only in the stages its effect works in (catalog.ts
//    EFFECTS): mud while drawing, a clock while doing anything.
//  - Only by a player still at their turn, with time left: not one who has
//    handed it in, or whose time has run out.
//  - One item a player a stage.
//  - Thrown at one player: someone else in the round, still at their turn
//    with time left, with the app open, and hit fewer than HITS_A_STAGE
//    times this stage.
//  - Thrown at everyone (Lightning): it lands on everyone else it could be
//    thrown at, away or not: so not on anyone already hit HITS_A_STAGE
//    times, nor at the floor (below). With nobody to land on it isn't used.
//  - Time taken off a player never leaves them under TIME_FLOOR seconds
//    (./time.ts moveFor): it takes only what's above it, and one with no
//    more than that left can't be hit by it.

// The most times one player can be hit in a stage.
export const HITS_A_STAGE = 2;

// Why an item can't be used:
//   off     — the game has no items;
//   stage   — not now: the reveal, a Pig Off, or the stage asked for is over;
//   item    — not an item, or not one for this stage (mud while guessing);
//   turn    — the player isn't at a turn: handed in, or not in the round;
//   used    — the player has used an item this stage already;
//   target  — not someone it can be thrown at (themselves, someone not playing);
//   done    — the one aimed at has handed their turn in;
//   away    — the one aimed at doesn't have the app open;
//   hits    — the one aimed at has been hit HITS_A_STAGE times this stage;
//   low     — time taken off one with TIME_FLOOR seconds or fewer left;
//   nobody  — Lightning, with nobody left it could land on.
// Listed once, here: the channel reads a refusal against this list
// (src/state/wire.ts asRefusal).
export const REFUSALS = ['off', 'stage', 'item', 'turn', 'used', 'target', 'done', 'away', 'hits', 'low', 'nobody'] as const;
export type Refusal = (typeof REFUSALS)[number];

// The stage being played, as a phone has it.
export type StageNow = {
  items: boolean; // whether the game has items
  phase: Phase;
  round: number;
  stage: number;
  roster: string[];
  chains: Chain[];
  skip: Set<string>; // out of the round's rotation (src/state/rules.ts computeSkips)
  here: string[]; // the players with the app open
  plays: readonly Play[]; // the round's, so far
  endsAt: number; // when the stage's own time runs out (epoch ms, this phone's clock), before any items
  now: number; // this phone's clock, as it checks
};

// Who's still at their turn (src/state/rules.ts stillToGo).
const atTurn = (s: StageNow) => stillToGo(s.roster, s.chains, s.stage, s.skip);
const hitsNow = (s: StageNow, name: string) => hitsOn(playsAt(s.plays, s.round, s.stage), name);
// The seconds left on `name`'s clock (./time.ts deadlineOf).
const leftFor = (s: StageNow, name: string) => (deadlineOf(s.endsAt, s.plays, s.round, s.stage, name) - s.now) / 1000;
// How far `item` would move `name`'s clock now: 0 for an item that isn't a
// time item, or a loss that would meet the floor at once.
const moveOn = (s: StageNow, item: Item, name: string) =>
  item.effect.type === 'time' ? moveFor(item.effect.seconds, leftFor(s, name)) : 0;
const takesTime = (item: Item) => item.effect.type === 'time' && item.effect.seconds < 0;

// Whether `by` can use `item` now, whoever it's aimed at: null if they can,
// else why not.
export function canUse(s: StageNow, by: string, item: Item | undefined): Refusal | null {
  if (!s.items) return 'off';
  if (!isTurnPhase(s.phase)) return 'stage';
  if (!item || !EFFECTS[item.effect.type].stages.includes(s.phase)) return 'item';
  if (!atTurn(s).includes(by) || leftFor(s, by) <= 0) return 'turn';
  if (playsAt(s.plays, s.round, s.stage).some((p) => p.by === by)) return 'used';
  return null;
}

// Whether `item` (any item, if none is named), thrown by `by`, could land on
// `name` now, whether or not they have the app open: null if it could, else
// why not. Lightning lands on everyone this lets through (landsOn).
function reaches(s: StageNow, by: string, name: string, item?: Item): Refusal | null {
  if (!name || name === by || !s.roster.includes(name) || s.skip.has(name)) return 'target';
  if (!atTurn(s).includes(name) || leftFor(s, name) <= 0) return 'done';
  if (hitsNow(s, name) >= HITS_A_STAGE) return 'hits';
  if (item && takesTime(item) && moveOn(s, item, name) === 0) return 'low';
  return null;
}

// Whether `by` can throw `item` at `name` now (any item, if none is named):
// null if they can, else why not. Only at a player with the app open.
export function canHit(s: StageNow, by: string, name: string, item?: Item): Refusal | null {
  return reaches(s, by, name, item) ?? (s.here.includes(name) ? null : 'away');
}

// Who `item`, used by `by` (aimed at `at`, if at one player), lands on, and
// how far it moves each one's clock, if it's a time item.
type Landing = { on: string[]; seconds: Record<string, number> };
export function landsOn(s: StageNow, by: string, item: Item, at: string): Landing | { why: Refusal } {
  const landing = (on: string[]): Landing => ({
    on,
    seconds: item.effect.type === 'time' ? Object.fromEntries(on.map((name) => [name, moveOn(s, item, name)])) : {},
  });
  switch (item.aim) {
    case 'self':
      return landing([by]);
    case 'one': {
      const why = canHit(s, by, at, item);
      return why ? { why } : landing([at]);
    }
    case 'all': {
      const on = atTurn(s).filter((name) => reaches(s, by, name, item) === null);
      return on.length ? landing(on) : { why: 'nobody' };
    }
  }
}

// The keeper's answer to an ask: the play, or why not. An ask it has already
// allowed (asked again, its answer having gone missing) gets the same play,
// even once its stage is over, so the player learns it went through.
export function answer(s: StageNow, ask: Ask): { play: Play } | { why: Refusal } {
  const allowed = playFor(s.plays, ask);
  if (allowed) return { play: allowed };
  if (ask.round !== s.round || ask.stage !== s.stage) return { why: 'stage' };
  const item = itemById(ask.item);
  if (!item) return { why: 'item' };
  const why = canUse(s, ask.by, item);
  if (why) return { why };
  const landed = landsOn(s, ask.by, item, ask.at);
  if ('why' in landed) return landed;
  const { id, aim, effect } = item;
  const { on, seconds } = landed;
  return { play: { req: ask.req, by: ask.by, item: id, aim, effect, on, seconds, round: s.round, stage: s.stage } };
}
