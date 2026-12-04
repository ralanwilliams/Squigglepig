import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { prizes } from '../src/arcade/payout';
import { CARRY } from '../src/items/catalog';
import { REWARDS, isItem, type Tier } from '../src/rewards/catalog';
import { canGive, type Have } from '../src/rewards/have';

const of = (tier: Tier) => REWARDS.filter((r) => r.tier === tier && !r.soon);
const ids = (list: { id: string }[]) => list.map((r) => r.id).sort();
const have = (owned: string[] = [], held: Record<string, number> = {}): Have => ({ owned: new Set(owned), held });

describe('a banked pot offers every prize of its tier', () => {
  test('a new player is offered all of the tier, not a few', () => {
    for (const tier of ['common', 'rare', 'premium'] as const) {
      const offer = prizes(tier, have(), false);
      assert.equal(offer.tier, tier);
      assert.deepEqual(ids(offer.list), ids(of(tier)));
    }
  });

  test('what is already won is left out', () => {
    const won = of('common').slice(0, 3).map((r) => r.id);
    const offer = prizes('common', have(won), false);
    assert.equal(offer.list.length, of('common').length - 3);
    assert.ok(offer.list.every((r) => !won.includes(r.id)));
  });

  test('a tier with nothing left offers the nearest one that has something, and says which', () => {
    const allPremium = of('premium').map((r) => r.id);
    const offer = prizes('premium', have(allPremium), false);
    assert.equal(offer.tier, 'rare');
    assert.deepEqual(ids(offer.list), ids(of('rare')));
  });

  test('with everything won, and every item held as many times as it can be, there is nothing to offer', () => {
    const items = Object.fromEntries(REWARDS.filter((r) => isItem(r.id)).map((r) => [r.id, CARRY]));
    const offer = prizes('common', have(REWARDS.filter((r) => !isItem(r.id)).map((r) => r.id), items), true);
    assert.deepEqual(offer.list, []);
  });

  test('a reward still coming soon is never offered in a release build', () => {
    assert.ok(prizes('common', have(), false).list.every((r) => !r.soon));
  });
});

describe('an item stays on offer until the player holds as many as anyone can', () => {
  const MUD = 'item.mud';
  const offered = (held: Record<string, number>) => prizes('common', have([], held), true).list.some((r) => r.id === MUD);

  test('offered with none, or some, held', () => {
    assert.ok(offered({}));
    assert.ok(offered({ [MUD]: CARRY - 1 }));
  });

  test('not offered at CARRY, nor over it', () => {
    assert.ok(!offered({ [MUD]: CARRY }));
    assert.ok(!offered({ [MUD]: CARRY + 3 }));
  });

  test('owning it as a reward means nothing: an item is never owned, only held', () => {
    assert.ok(canGive(have([MUD]), MUD));
  });
});

describe('whether a player can be given a reward', () => {
  test('anything but an item, until it is owned', () => {
    assert.ok(canGive(have(), 'outfit.crown'));
    assert.ok(!canGive(have(['outfit.crown']), 'outfit.crown'));
  });

  test('never one the catalog doesn’t know', () => {
    assert.ok(!canGive(have(), 'outfit.jetpack'));
    assert.ok(!canGive(have(), 'item.fromANewerApp'));
  });
});
