import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CARRY, clock, mud, widestBrush } from '../src/items/catalog';
import { REFUSALS } from '../src/items/rules';
import { TIME_FLOOR } from '../src/items/time';
import { aimLabel, holding, refusalWords, targetState, whenUsed } from '../src/items/words';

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
