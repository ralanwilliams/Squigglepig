import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { TIME_FLOOR, deadlineOf, lastDeadline, lastTime, moveFor, timeFor } from '../src/items/time';
import type { Play } from '../src/items/plays';

// Time items and the clock (src/items/time.ts): how far an item moves a
// player's clock, and when each turn, and the stage, runs out.

let reqs = 0;
const timePlay = (by: string, seconds: Record<string, number>, stage = 1): Play => ({
  req: `r${++reqs}`,
  by,
  item: 'item.minus15',
  aim: 'one',
  effect: { type: 'time', seconds: -15 },
  on: Object.keys(seconds),
  seconds,
  round: 0,
  stage,
});

const END = 60_000; // the stage's own end, a minute in

describe('how far a time item moves a clock', () => {
  test('time gained, all of it, however much is left', () => {
    assert.equal(moveFor(30, 5), 30);
    assert.equal(moveFor(15, 50), 15);
  });

  test(`time lost, never below ${TIME_FLOOR} seconds`, () => {
    assert.equal(moveFor(-15, 50), -15);
    assert.equal(moveFor(-30, 25), -15, 'leaves 10');
    assert.equal(moveFor(-30, 12.7), -2, 'whole seconds, leaving 10.7');
    assert.equal(moveFor(-5, 10.9), 0, 'not a whole second above the floor');
    assert.equal(moveFor(-5, 3), 0);
  });
});

describe('when a turn runs out', () => {
  test("the stage's end, moved by the time items played on that player this stage", () => {
    const plays = [timePlay('Bo', { Bo: 30 }), timePlay('Ann', { Bo: -15, Cy: -15 }), timePlay('Dee', { Cy: -5 }, 2)];
    assert.equal(timeFor(plays, 0, 1, 'Bo'), 15);
    assert.equal(timeFor(plays, 0, 1, 'Cy'), -15, "stage 2's play is another stage's");
    assert.equal(timeFor(plays, 0, 1, 'Dee'), 0);
    assert.equal(deadlineOf(END, plays, 0, 1, 'Bo'), END + 15_000);
    assert.equal(deadlineOf(END, plays, 0, 1, 'Cy'), END - 15_000);
  });

  test("a mud or a brush play doesn't move anyone's clock", () => {
    const mud: Play = { ...timePlay('Ann', {}), item: 'item.mud', effect: { type: 'mud', seconds: 8 }, on: ['Bo'] };
    assert.equal(timeFor([mud], 0, 1, 'Bo'), 0);
  });
});

describe('when the stage runs out', () => {
  const plays = [timePlay('Bo', { Bo: 30 }), timePlay('Ann', { Cy: -15 })];

  test('once the last player still at their turn has run out of time', () => {
    assert.equal(lastTime(plays, 0, 1, ['Bo', 'Cy', 'Dee']), 30, 'Bo gained 30 s');
    assert.equal(lastDeadline(END, plays, 0, 1, ['Bo', 'Cy', 'Dee']), END + 30_000);
    assert.equal(lastTime(plays, 0, 1, ['Cy', 'Dee']), 0, 'Bo handed in: Dee has the whole time');
    assert.equal(lastDeadline(END, plays, 0, 1, ['Cy', 'Dee']), END);
  });

  test('sooner than its own end if everyone still at it has lost time', () => {
    assert.equal(lastTime(plays, 0, 1, ['Cy']), -15);
    assert.equal(lastDeadline(END, plays, 0, 1, ['Cy']), END - 15_000);
  });

  test('its own end with nobody still at it', () => {
    assert.equal(lastTime(plays, 0, 1, []), 0);
    assert.equal(lastDeadline(END, plays, 0, 1, []), END);
  });
});
