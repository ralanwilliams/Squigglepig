import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CARRY, clock, mud, widestBrush } from '../src/items/catalog';
import { REFUSALS } from '../src/items/rules';
import { TIME_FLOOR } from '../src/items/time';
import {
  aimLabel,
  clockNote,
  clockNoteSpoken,
  holding,
  newsFor,
  refusalWords,
  targetState,
  timedChip,
  timedChipSpoken,
  whenUsed,
} from '../src/items/words';

describe('what the screens say about an item', () => {
  test('when it can be used, as players know the stages', () => {
    assert.equal(whenUsed(mud(8)), 'Use it while drawing.');
    assert.equal(whenUsed(widestBrush(15)), 'Use it while drawing.');
    assert.equal(whenUsed(clock(15)), 'Use it while writing prompts, drawing or guessing.');
  });

  test('how many the player has, and the most they can', () => {
    assert.equal(holding(3), `You have 3. You can carry ${CARRY}.`);
    assert.equal(holding(0), 'You have none. Win them in Play Solo.');
  });
});

describe('why an item can’t be used, as the player is told', () => {
  const MUD = mud(8);
  const LIGHTNING = { label: 'Lightning Round', effect: { type: 'time' as const, seconds: -15 } };

  test('every refusal has its words', () => {
    for (const why of REFUSALS) assert.ok(refusalWords(why, MUD, 'Bo').length > 0, why);
  });

  test('naming the item, and the player it was aimed at', () => {
    assert.equal(refusalWords('item', MUD), 'Muddy Pig can only be used while drawing.');
    assert.equal(refusalWords('used', MUD), 'One item a turn: you’ve used yours.');
    assert.equal(refusalWords('done', MUD, 'Bo'), 'Bo has already handed in.');
    assert.equal(refusalWords('away', MUD, 'Bo'), 'Bo doesn’t have the game open.');
    assert.equal(refusalWords('hits', MUD, 'Bo'), 'Bo has been hit twice this turn already.');
    assert.equal(refusalWords('low', clock(-15), 'Bo'), `Bo is down to their last ${TIME_FLOOR} seconds.`);
    assert.equal(refusalWords('nobody', LIGHTNING), 'There’s nobody left for Lightning Round to hit.');
  });

  test('a head in the tray, to a screen reader: what tapping it does, or why it can’t be hit', () => {
    assert.equal(aimLabel(MUD, 'Bo', null), 'Throw Muddy Pig at Bo');
    assert.equal(aimLabel(MUD, 'Bo', 'away'), 'Bo, away');
    assert.equal(aimLabel(MUD, 'Bo', 'done'), 'Bo, handed in');
    assert.equal(aimLabel(MUD, 'Bo', 'hits'), 'Bo, hit twice');
    assert.equal(targetState(null), '');
  });
});

describe('what a player is told as an item lands', () => {
  // A play of `item` by `by`, landing on `on`, moving their clocks by `seconds`.
  const news = (by: string, item: ReturnType<typeof clock>, on: string[], seconds: Record<string, number> = {}) => ({
    by,
    aim: item.aim,
    effect: item.effect,
    on,
    seconds,
  });

  test('the player who used it, that it worked', () => {
    assert.equal(newsFor(news('Ann', mud(8), ['Bo']), 'Ann'), 'Splat! Mud’s on its way to Bo.');
    assert.equal(newsFor(news('Ann', widestBrush(15), ['Bo']), 'Ann'), 'Sausage fingers for Bo!');
    assert.equal(newsFor(news('Ann', clock(15), ['Ann'], { Ann: 15 }), 'Ann'), '+15 s on your clock!');
    assert.equal(newsFor(news('Ann', clock(-15), ['Bo'], { Bo: -15 }), 'Ann'), 'Bo just lost 15 s.');
  });

  test('Lightning: up to its whole amount, when the floor kept some of it', () => {
    const all = clock(-15, 'all');
    assert.equal(newsFor(news('Ann', all, ['Bo', 'Cy'], { Bo: -15, Cy: -15 }), 'Ann'), 'Lightning! Everyone else just lost 15 s.');
    assert.equal(newsFor(news('Ann', all, ['Bo', 'Cy'], { Bo: -12, Cy: -15 }), 'Ann'), 'Lightning! Everyone else just lost up to 15 s.');
  });

  test('a player it landed on, who did what to them, by as much as it moved their clock', () => {
    assert.equal(newsFor(news('Ann', mud(8), ['Bo']), 'Bo'), 'Ann threw mud at you!');
    assert.equal(newsFor(news('Ann', widestBrush(15), ['Bo']), 'Bo'), 'Ann gave you sausage fingers!');
    assert.equal(newsFor(news('Ann', clock(-15), ['Bo'], { Bo: -15 }), 'Bo'), 'Ann took 15 s off your clock!');
    assert.equal(newsFor(news('Ann', clock(-15, 'all'), ['Bo', 'Cy'], { Bo: -12, Cy: -15 }), 'Bo'), 'Ann’s lightning! You lost 12 s.');
  });

  test('nothing for anyone else', () => {
    assert.equal(newsFor(news('Ann', mud(8), ['Bo']), 'Cy'), null);
    assert.equal(newsFor(news('Ann', clock(15), ['Ann'], { Ann: 15 }), 'Bo'), null);
  });
});

describe('the counts on the canvas and under the clock', () => {
  test('an effect counting down', () => {
    assert.equal(timedChip('mud', 6), 'Mud · 6 s');
    assert.equal(timedChipSpoken('widestBrush', 1), 'Sausage Fingers, 1 second left');
  });

  test('a change to the clock, signed', () => {
    assert.equal(clockNote(15), '+15 s');
    assert.equal(clockNote(-30), '−30 s');
    assert.equal(clockNoteSpoken(15), '15 seconds added to your clock');
    assert.equal(clockNoteSpoken(-1), '1 second taken off your clock');
  });
});
