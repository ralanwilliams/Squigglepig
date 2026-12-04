import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CARRY } from '../src/items/catalog';
import { NONE, countOf, giveOne, readHeld, spendOne, type Held } from '../src/rewards/held';

const MUD = 'item.mud';

describe('the items a player holds', () => {
  test('one more each time, up to CARRY, then no more', () => {
    let held: Held = NONE;
    for (let n = 1; n <= CARRY; n++) {
      held = giveOne(held, MUD) ?? assert.fail(`the ${n}th`);
      assert.equal(countOf(held, MUD), n);
    }
    assert.equal(giveOne(held, MUD), null);
  });

  test('used up one at a time, gone at none, and none can’t be used', () => {
    let held = giveOne(giveOne(NONE, MUD)!, MUD)!;
    held = spendOne(held, MUD)!;
    assert.equal(countOf(held, MUD), 1);
    held = spendOne(held, MUD)!;
    assert.deepEqual(held, {});
    assert.equal(spendOne(held, MUD), null);
  });

  test('giving or using one leaves the others as they were', () => {
    const held = { [MUD]: 2, 'item.plus15': 1 };
    assert.deepEqual(giveOne(held, 'item.plus15'), { [MUD]: 2, 'item.plus15': 2 });
    assert.deepEqual(spendOne(held, MUD), { [MUD]: 1, 'item.plus15': 1 });
    assert.deepEqual(held, { [MUD]: 2, 'item.plus15': 1 });
  });

  test('saved counts are read defensively', () => {
    for (const junk of [null, undefined, 3, 'item.mud', [MUD]]) assert.deepEqual(readHeld(junk), {});
    assert.deepEqual(
      readHeld({ [MUD]: 2, 'item.minus5': 0, 'item.plus15': 1.5, 'item.plus30': '3', 'outfit.crown': 1, 'item.fromANewerApp': 4 }),
      { [MUD]: 2, 'item.fromANewerApp': 4 }
    );
  });

  test('nothing is counted under a name every object has', () => {
    assert.equal(countOf(NONE, 'toString'), 0);
    assert.equal(countOf(readHeld(JSON.parse('{"__proto__": 3}')), '__proto__'), 0);
  });
});
