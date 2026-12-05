import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { itemById } from '../src/items/catalog';
import { DELTA_MS, clockChange, strikes, timedOn, type Heard, type Viewer } from '../src/items/effects';
import { HOOFPRINTS, MUD_SPACE, SPLATS, blob } from '../src/items/mudArt';
import type { Play } from '../src/items/plays';

// What the items used in a game do on a player's screen (src/items/effects.ts),
// from the plays the phone heard and when.

let reqs = 0;
// A play as the keeper allowed it, a time item's whole amount moving each clock.
const play = (by: string, item: string, on: string[], over: Partial<Play> = {}): Play => {
  const { aim, effect } = itemById(item)!;
  const seconds = effect.type === 'time' ? Object.fromEntries(on.map((name) => [name, effect.seconds])) : {};
  return { req: `r${++reqs}`, by, item, aim, effect, on, seconds, round: 0, stage: 1, ...over };
};
const heard = (p: Play, at: number): Heard => ({ play: p, at });
// Bo's screen, drawing (round 0, stage 1), at `now`.
const bo = (now: number, over: Partial<Viewer> = {}): Viewer => ({ me: 'Bo', round: 0, stage: 1, now, ...over });

describe('an effect that lasts, on the player it landed on', () => {
  test('mud lasts its seconds from when it was heard, then goes', () => {
    const h = [heard(play('Ann', 'item.mud', ['Bo']), 1_000)];
    assert.equal(timedOn(h, 'mud', bo(1_000))?.until, 9_000);
    assert.equal(timedOn(h, 'mud', bo(8_999))?.play.by, 'Ann');
    assert.equal(timedOn(h, 'mud', bo(9_000)), null);
    assert.equal(timedOn(h, 'widestBrush', bo(1_000)), null, 'mud is not sausage fingers');
  });

  test('only on the player it was thrown at, in the round and stage it was thrown in', () => {
    const h = [
      heard(play('Ann', 'item.mud', ['Cy']), 0),
      heard(play('Ann', 'item.sausage', ['Bo'], { stage: 0 }), 0),
      heard(play('Ann', 'item.sausage', ['Bo'], { round: 1 }), 0),
    ];
    assert.equal(timedOn(h, 'mud', bo(1)), null);
    assert.equal(timedOn(h, 'widestBrush', bo(1)), null);
  });

  test('two landed: the one that ends last', () => {
    const first = play('Ann', 'item.mud', ['Bo']);
    const second = play('Cy', 'item.mud', ['Bo']);
    const h = [heard(first, 0), heard(second, 3_000)];
    assert.equal(timedOn(h, 'mud', bo(4_000))?.play, second);
    assert.equal(timedOn(h, 'mud', bo(4_000))?.until, 11_000);
  });
});

describe("a change to the player's own clock, under it", () => {
  test('shows for a moment from when it was heard, whoever made it', () => {
    const own = play('Bo', 'item.plus15', ['Bo']);
    assert.deepEqual(clockChange([heard(own, 0)], bo(0)), { play: own, seconds: 15, until: DELTA_MS });
    assert.equal(clockChange([heard(own, 0)], bo(DELTA_MS)), null);
    const thrown = play('Ann', 'item.minus15', ['Bo']);
    assert.equal(clockChange([heard(thrown, 0)], bo(10))?.seconds, -15);
  });

  test('the last change, by as much as it moved this clock', () => {
    const own = play('Bo', 'item.plus15', ['Bo']);
    const lightning = { ...play('Ann', 'item.lightning', ['Bo', 'Cy']), seconds: { Bo: -12, Cy: -15 } };
    assert.equal(clockChange([heard(own, 0), heard(lightning, 500)], bo(600))?.seconds, -12);
  });

  test("not another player's change, nor what doesn't move a clock", () => {
    const own = play('Bo', 'item.plus15', ['Bo']);
    const h = [heard(own, 0), heard(play('Ann', 'item.minus15', ['Cy']), 100), heard(play('Ann', 'item.mud', ['Bo']), 200)];
    assert.equal(clockChange(h, bo(300))?.play, own);
  });

  test('nothing from a stage gone by', () => {
    const h = [heard(play('Bo', 'item.plus15', ['Bo']), 0)];
    assert.equal(clockChange(h, bo(10, { stage: 2 })), null);
  });
});

describe('Lightning, striking', () => {
  test('everyone it landed on, not the player who used it', () => {
    const lightning = play('Ann', 'item.lightning', ['Bo', 'Cy']);
    assert.equal(strikes(lightning, 'Bo'), true);
    assert.equal(strikes(lightning, 'Ann'), false);
    assert.equal(strikes(lightning, 'Dee'), false, 'handed in before it came');
  });

  test('only Lightning: an item thrown at one player is no strike', () => {
    assert.equal(strikes(play('Ann', 'item.minus15', ['Bo']), 'Bo'), false);
  });
});

describe('the mud a Muddy Pig leaves', () => {
  test('the same every time', () => {
    assert.equal(blob(100, 80, 20, 3), blob(100, 80, 20, 3));
    assert.notEqual(blob(100, 80, 20, 3), blob(100, 80, 20, 4));
  });

  test('on the canvas: every splat, fleck and hoofprint within it', () => {
    const inside = (x: number, y: number) => x >= 0 && x <= MUD_SPACE.w && y >= 0 && y <= MUD_SPACE.h;
    for (const splat of SPLATS) {
      const nums = splat.d.match(/-?\d+(\.\d+)?/g)!.map(Number);
      for (let i = 0; i < nums.length; i += 2) assert.ok(inside(nums[i], nums[i + 1]), splat.d);
      for (const f of splat.flecks) assert.ok(inside(f.cx, f.cy), `${f.cx} ${f.cy}`);
    }
    for (const h of HOOFPRINTS) assert.ok(inside(h.x, h.y));
  });

  test('hoofprints all the way along the walk', () => {
    assert.ok(HOOFPRINTS[0].x < 40);
    assert.ok(HOOFPRINTS[HOOFPRINTS.length - 1].x > MUD_SPACE.w - 40);
  });
});
