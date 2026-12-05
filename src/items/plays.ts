import { isTurnPhase, type Position, type Verdict } from '../state/rules';
import type { Aim, Effect } from './catalog';

// The items used in a game, as every phone keeps them. A player asks to use
// an item (an Ask), the keeper of the game's clock says yes or no
// (./rules.ts answer), and a yes goes to everyone as a Play. Every phone
// keeps the round's plays, the same on each, and they ride in the game's
// snapshot (src/state/game/sync.ts), so a phone that catches up has them too.
// Plain data and functions, tested on their own (tests/item-plays.test.ts).

// A player asking to use an item. `req` tells this ask apart from any other
// the same player makes (one turned away, then another); `at` is who it's
// thrown at, for an item aimed at one player ('' otherwise).
export type Ask = { req: string; by: string; item: string; at: string; round: number; stage: number };

// An item used, as the keeper allowed it. `on` is who it landed on: the user,
// for an item aimed at themselves; the one it was thrown at; or everyone
// Lightning reached, as the keeper worked them out, so every phone agrees.
// It says what the item does (its aim and effect, from the keeper's catalog),
// so a phone plays it the same as everyone else even if its app is older
// than the item: one added later that does what another already does (a
// −10 s) needs no new version of the game. A new kind of effect does
// (src/state/rules.ts PROTOCOL). `seconds` is how far it moved each clock it
// landed on, as the keeper worked it out (./time.ts moveFor): a time item's
// full amount, or less where a loss met the floor. Nothing for other items.
export type Play = {
  req: string;
  by: string;
  item: string;
  aim: Aim;
  effect: Effect;
  on: string[];
  seconds: Record<string, number>;
  round: number;
  stage: number;
};

// A new ask's `req`: the time and a random part, so no two of a player's
// asks share one. Letters and digits, at most 16 (src/state/wire.ts asReq).
export const newReq = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// The plays of the stage being played (of the round's).
export const playsAt = (plays: readonly Play[], round: number, stage: number) =>
  plays.filter((p) => p.round === round && p.stage === stage);

// How many times `name` has been hit by the plays given: items thrown at
// them, not ones they used on themselves.
export const hitsOn = (plays: readonly Play[], name: string) => plays.filter((p) => p.by !== name && p.on.includes(name)).length;

// The play that answered this ask, if the keeper has allowed it.
export const playFor = (plays: readonly Play[], ask: Pick<Ask, 'by' | 'req'>) =>
  plays.find((p) => p.by === ask.by && p.req === ask.req);

// The plays with one more, or null if there's nothing to add: a player uses
// one item a stage, so a second play of theirs for the same stage is the
// same one heard again (or, while two phones briefly both keep the clock,
// one the other also allowed), and the first stands.
export function addPlay(plays: readonly Play[], play: Play): Play[] | null {
  const again = plays.some((p) => p.by === play.by && p.round === play.round && p.stage === play.stage);
  return again ? null : [...plays, play];
}

// This phone's plays and the ones a caught-up phone sent (the same round's):
// all of the incoming, and any of this phone's they're missing.
export function mergePlays(have: readonly Play[], incoming: readonly Play[]): Play[] {
  return have.reduce((all, p) => addPlay(all, p) ?? all, [...incoming]);
}

// What has become of this player's ask, from the plays this phone has and
// where its game is: 'allowed' (its play is here: the item is used up),
// 'waiting' (no answer yet, and its stage is still on), or 'lapsed' (its
// stage is over without a yes: the item is kept).
export type AskOutcome = 'allowed' | 'waiting' | 'lapsed';
export function askOutcome(ask: Ask, plays: readonly Play[], at: Pick<Position, 'phase' | 'round' | 'stage'>): AskOutcome {
  if (playFor(plays, ask)) return 'allowed';
  const open = isTurnPhase(at.phase) && at.round === ask.round && at.stage === ask.stage;
  return open ? 'waiting' : 'lapsed';
}

// An ask, or a play, held up against where this phone's game is
// (src/state/rules.ts "Messages that come late"). A play is kept for the
// whole round, so one heard late, after its stage, still counts: it's how
// the player who asked learns it went through. One from an earlier round is
// late; one from a later round, or a later stage, means this phone has
// missed something.
export function verdictForPlay(at: Position, round: number, stage: number): Verdict {
  if (round < at.round) return 'stale';
  if (round > at.round) return 'resync';
  if (isTurnPhase(at.phase)) return stage <= at.stage ? 'apply' : 'resync';
  return at.phase === 'reveal' ? 'apply' : 'stale';
}
