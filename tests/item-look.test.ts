import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, clock, mud, widestBrush } from '../src/items/catalog';
import { lookOf } from '../src/items/look';

const look = (id: string) => lookOf(ITEMS.find((i) => i.id === id) ?? assert.fail(id));

describe('how an item is drawn', () => {
  test('no two items look the same', () => {
    const looks = ITEMS.map((i) => JSON.stringify(lookOf(i)));
    assert.equal(new Set(looks).size, ITEMS.length);
  });

  test('mud is mud, the widest brush a sausage, and Lightning a bolt', () => {
    assert.deepEqual(look('item.mud'), { art: 'mud' });
    assert.deepEqual(look('item.sausage'), { art: 'sausage' });
    assert.deepEqual(look('item.lightning'), { art: 'bolt' });
  });

  test('time for one player is a clock with the seconds on it: green gained, red lost', () => {
    assert.deepEqual(look('item.plus15'), { art: 'clock', gain: true, face: '+15' });
    assert.deepEqual(look('item.minus30'), { art: 'clock', gain: false, face: '−30' });
    assert.deepEqual(look('item.minus5'), { art: 'clock', gain: false, face: '−5' });
  });

  test('an item added that does what one already does is drawn like it, with no art of its own', () => {
    assert.deepEqual(lookOf(mud(12)), { art: 'mud' });
    assert.deepEqual(lookOf(widestBrush(5)), { art: 'sausage' });
    assert.deepEqual(lookOf(clock(-10, 'all')), { art: 'bolt' });
    assert.deepEqual(lookOf(clock(-10)), { art: 'clock', gain: false, face: '−10' });
  });
});
