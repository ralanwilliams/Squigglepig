import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CARRY, clock, mud, widestBrush } from '../src/items/catalog';
import { holding, whenUsed } from '../src/items/words';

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
