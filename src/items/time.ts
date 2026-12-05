import { playsAt, type Play } from './plays';

// Time items and the clock: how far an item moves a player's clock, and when
// each player's turn, and so the stage, runs out. Every player's turn starts
// as long as the stage's (src/lib/timers.ts TIMERS); the time items played on
// them this stage move it. The keeper works out how far each play moves each
// clock as it allows it (./rules.ts answer), on its own clock, and writes it
// in the play (Play `seconds`), so every phone moves the same clocks by the
// same amounts. Plain functions, tested on their own (tests/item-time.test.ts).

// The least time an item can leave anyone with: one that would take them
// below it takes only what's above it, and a player with no more than this
// left can't lose any.
export const TIME_FLOOR = 10;

// How far a time item of `seconds` moves a clock with `left` seconds on it:
// a gain all the way; a loss as far as leaves TIME_FLOOR, in whole seconds,
// and not at all if that's already all there is.
export function moveFor(seconds: number, left: number): number {
  if (seconds > 0) return seconds;
  const lost = Math.min(-seconds, Math.max(0, Math.floor(left - TIME_FLOOR)));
  return lost > 0 ? -lost : 0;
}

// The seconds `name`'s clock has moved this stage: added (+) or taken off (−).
export function timeFor(plays: readonly Play[], round: number, stage: number, name: string): number {
  return playsAt(plays, round, stage).reduce((total, p) => total + (p.seconds[name] ?? 0), 0);
}

// When `name`'s turn runs out (epoch ms): the stage's own end, `endsAt`,
// moved by the time items played on them.
export function deadlineOf(endsAt: number, plays: readonly Play[], round: number, stage: number, name: string): number {
  return endsAt + timeFor(plays, round, stage, name) * 1000;
}

// The seconds the stage's end has moved: as far as the clock of whoever
// among those still at their turn (`working`) has the most time. Back (−) if
// they've all lost some, on (+) if any of them gained. With nobody still at
// it, none.
export function lastTime(plays: readonly Play[], round: number, stage: number, working: string[]): number {
  if (!working.length) return 0;
  return Math.max(...working.map((name) => timeFor(plays, round, stage, name)));
}

// When the stage is over: once the last of those still at their turn
// (`working`) has run out of time. Its own end, `endsAt`, moved by lastTime.
export function lastDeadline(endsAt: number, plays: readonly Play[], round: number, stage: number, working: string[]): number {
  return endsAt + lastTime(plays, round, stage, working) * 1000;
}
