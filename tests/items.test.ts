import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { EFFECTS, ITEMS, clock } from '../src/items/catalog';
import { KINDS, REWARDS, groupOf, homeOf, isItem, rewardById, rewardsOf, type Kind } from '../src/rewards/catalog';
import { prizes } from '../src/arcade/payout';
import { have } from './helpers/rewards';

const ids = (list: { id: string }[]) => list.map((r) => r.id).sort();

describe('the in-game items', () => {
  test('each has its tier', () => {
    const tiers = Object.fromEntries(ITEMS.map((i) => [i.id, i.tier]));
    assert.deepEqual(tiers, {
      'item.mud': 'common',
      'item.minus5': 'common',
      'item.sausage': 'rare',
      'item.plus15': 'rare',
      'item.minus15': 'rare',
      'item.lightning': 'premium',
      'item.plus30': 'premium',
      'item.minus30': 'premium',
    });
  });

  test('are rewards of their own kind, with ids of the form item.<name>, each once', () => {
    assert.deepEqual(ids(rewardsOf('item')), ids(ITEMS));
    assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length);
    for (const item of ITEMS) {
      assert.match(item.id, /^item\.[a-zA-Z0-9]+$/);
      assert.equal(rewardById(item.id)?.kind, 'item');
      assert.ok(isItem(item.id));
    }
    assert.ok(REWARDS.filter((r) => r.kind !== 'item').every((r) => !isItem(r.id)));
  });

  const item = (id: string) => ITEMS.find((i) => i.id === id);

  test('a time gain is the user’s own; a loss, and mud or the widest brush, go to someone else', () => {
    for (const { id, aim, effect } of ITEMS) {
      if (effect.type === 'time' && effect.seconds > 0) assert.equal(aim, 'self', id);
      else assert.notEqual(aim, 'self', id);
    }
    assert.equal(item('item.lightning')?.aim, 'all');
    assert.equal(item('item.minus30')?.aim, 'one');
  });

  test('each changes the clock by the seconds in its name', () => {
    const seconds = (id: string) => {
      const effect = item(id)?.effect;
      return effect?.type === 'time' ? effect.seconds : null;
    };
    assert.deepEqual(
      ['item.minus5', 'item.plus15', 'item.minus15', 'item.plus30', 'item.minus30', 'item.lightning'].map(seconds),
      [-5, 15, -15, 30, -30, -15]
    );
    assert.equal(item('item.plus15')?.short, '+15 s');
    assert.equal(item('item.minus30')?.label, '−30 seconds');
    assert.equal(clock(-1).label, '−1 second');
    assert.equal(clock(1).does, 'Adds 1 second to your own clock, at once.');
  });

  test('every effect does something: a change to the clock, or a while that it lasts', () => {
    for (const { id, effect } of ITEMS) {
      if (effect.type === 'time') assert.notEqual(effect.seconds, 0, id);
      else assert.ok(effect.seconds > 0, id);
    }
  });

  test('every effect can be used in at least one stage', () => {
    for (const { id, effect } of ITEMS) assert.ok(EFFECTS[effect.type].stages.length > 0, id);
  });

  test('are kept on a Rewards screen of their own, the payout’s button going there; every kind has its place', () => {
    assert.deepEqual(homeOf('item'), { path: '/rewards?group=item', go: 'See your items' });
    assert.equal(groupOf('item'), 'item');
    for (const kind of Object.keys(KINDS) as Kind[]) assert.ok(homeOf(kind), kind);
    assert.equal(homeOf('outfit')?.path, '/pig');
    assert.equal(homeOf('brush')?.path, '/rewards?group=art');
  });

  test('a release build offers every one, in its tier', () => {
    for (const tier of ['common', 'rare', 'premium'] as const) {
      const offered = prizes(tier, have(), false).list.map((r) => r.id);
      const items = REWARDS.filter((r) => r.tier === tier && isItem(r.id));
      assert.ok(items.length > 0, tier);
      for (const item of items) assert.ok(offered.includes(item.id), item.id);
    }
  });
});
