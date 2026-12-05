import type { EffectType } from './catalog';
import type { Play } from './plays';

// What the items used in a game do on a player's screen, worked out from the
// plays this phone heard as they happened (src/state/game/items.ts onPlay)
// and when, by this phone's clock. No React, so it's tested on its own
// (tests/item-effects.test.ts). The screens draw it (CanvasEffects.tsx,
// ClockDelta.tsx, LightningFlash.tsx, ItemNews.tsx).
//
// Only plays heard as they happened: one the phone only learns of from the
// game it catches up from has had its moment (its time is in the clocks
// already), so it isn't played again.

export type Heard = { play: Play; at: number };

// How long a change to a player's clock shows under it, and a Lightning
// Round's flash lasts (ms).
export const DELTA_MS = 3000;
export const FLASH_MS = 1400;

// Who's asking, and when.
export type Viewer = { me: string; round: number; stage: number; now: number };

// The plays of the stage being played that landed on `me`, thrown by
// someone else (not one `me` used on themselves).
const hitsOn = (heard: readonly Heard[], v: Viewer) =>
  heard.filter((h) => h.play.round === v.round && h.play.stage === v.stage && h.play.by !== v.me && h.play.on.includes(v.me));

// An effect that lasts (mud, the widest brush): who it's from, and from when
// to when, by this phone's clock.
export type Timed = { play: Play; at: number; until: number };
export type TimedType = Exclude<EffectType, 'time'>;

// The effect of this type on `me` now, if there is one: the one that ends
// last, if two have landed.
export function timedOn(heard: readonly Heard[], type: TimedType, v: Viewer): Timed | null {
  let last: Timed | null = null;
  for (const { play, at } of hitsOn(heard, v)) {
    if (play.effect.type !== type) continue;
    const until = at + play.effect.seconds * 1000;
    if (until > v.now && (!last || until > last.until)) last = { play, at, until };
  }
  return last;
}

// The last change to `me`'s clock, while it shows (DELTA_MS from when it was
// heard): seconds gained or lost (Play.seconds), whoever used the item.
export type ClockChange = { play: Play; seconds: number; until: number };
export function clockChange(heard: readonly Heard[], v: Viewer): ClockChange | null {
  for (let i = heard.length - 1; i >= 0; i--) {
    const { play, at } = heard[i];
    const seconds = play.seconds[v.me] ?? 0;
    if (play.round !== v.round || play.stage !== v.stage || !seconds) continue;
    return at + DELTA_MS > v.now ? { play, seconds, until: at + DELTA_MS } : null;
  }
  return null;
}

// Whether a play is one aimed at everyone (Lightning) that landed on `me`:
// their screen flashes as it lands.
export const strikes = (play: Play, me: string) => play.aim === 'all' && play.by !== me && play.on.includes(me);
