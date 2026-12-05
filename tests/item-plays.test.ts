import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { addPlay, askOutcome, mergePlays, newReq, verdictForPlay, type Ask, type Play } from '../src/items/plays';
import { asAsk, asPlay, asPlays, asRefusal, asState } from '../src/state/wire';
import { IN_GAME_ITEMS, PROTOCOL, gameHasItems, outdatedPlayers, type Position } from '../src/state/rules';
import { members } from './helpers/game';

// The items used in a game, as every phone keeps them (src/items/plays.ts),
// read off the channel (src/state/wire.ts), and which games have them
// (src/state/rules.ts gameHasItems).

const play = (by: string, req: string, stage = 1, on = ['Cy']): Play => ({
  req,
  by,
  item: 'item.mud',
  aim: 'one',
  effect: { type: 'mud', seconds: 8 },
  on,
  seconds: {},
  round: 0,
  stage,
});
const ask: Ask = { req: 'abc123', by: 'Bo', item: 'item.mud', at: 'Cy', round: 0, stage: 1 };
const at = (p: Partial<Position>): Position => ({ phase: 'draw', round: 0, stage: 1, revealIndex: 0, revealStep: 0, chains: 4, ...p });

describe('the plays every phone keeps', () => {
  test('one a player a stage: the same play heard twice is kept once', () => {
    const one = addPlay([], play('Bo', 'r1'));
    assert.deepEqual(one, [play('Bo', 'r1')]);
    assert.equal(addPlay(one!, play('Bo', 'r1')), null);
    assert.equal(addPlay(one!, play('Bo', 'r2')), null, 'while two phones both kept the clock: the first stands');
    assert.equal(addPlay(one!, play('Bo', 'r3', 2))?.length, 2, 'the next stage');
  });

  test("caught up: the room's plays, and any of this phone's they're missing", () => {
    const mine = [play('Bo', 'r1'), play('Dee', 'r4')];
    const room = [play('Bo', 'r1'), play('Ann', 'r2')];
    assert.deepEqual(mergePlays(mine, room), [play('Bo', 'r1'), play('Ann', 'r2'), play('Dee', 'r4')]);
  });

  test('asks get their own ids', () => {
    const ids = new Set(Array.from({ length: 200 }, newReq));
    assert.equal(ids.size, 200);
    for (const id of ids) assert.match(id, /^[a-z0-9]{1,16}$/);
  });
});

describe("what becomes of a player's ask", () => {
  test('allowed once its play is here, whenever that is', () => {
    const allowed = [play('Bo', 'abc123')];
    assert.equal(askOutcome(ask, allowed, at({})), 'allowed');
    assert.equal(askOutcome(ask, allowed, at({ phase: 'caption', stage: 2 })), 'allowed');
  });

  test('waiting while its stage is on; lapsed, and the item kept, once it is over', () => {
    assert.equal(askOutcome(ask, [], at({})), 'waiting');
    assert.equal(askOutcome(ask, [play('Bo', 'other')], at({})), 'waiting');
    assert.equal(askOutcome(ask, [], at({ phase: 'caption', stage: 2 })), 'lapsed');
    assert.equal(askOutcome(ask, [], at({ round: 1 })), 'lapsed');
    assert.equal(askOutcome(ask, [], at({ phase: 'reveal' })), 'lapsed');
  });
});

describe('a play or an ask, against where this phone is', () => {
  test("this round's: kept, even once its stage is over, through the reveal", () => {
    assert.equal(verdictForPlay(at({}), 0, 1), 'apply');
    assert.equal(verdictForPlay(at({ phase: 'caption', stage: 2 }), 0, 1), 'apply');
    assert.equal(verdictForPlay(at({ phase: 'reveal', stage: 3 }), 0, 1), 'apply');
  });

  test("an earlier round's is late; a later round or stage means this phone missed something", () => {
    assert.equal(verdictForPlay(at({ round: 1 }), 0, 1), 'stale');
    assert.equal(verdictForPlay(at({}), 1, 0), 'resync');
    assert.equal(verdictForPlay(at({}), 0, 2), 'resync');
    assert.equal(verdictForPlay(at({ phase: 'gameover' }), 0, 1), 'stale');
  });
});

describe('item messages, read off the channel', () => {
  test('an ask and a play come through cleaned', () => {
    assert.deepEqual(asAsk({ ...ask, by: ' Bo ' }), ask);
    assert.deepEqual(asAsk({ ...ask, at: undefined }), { ...ask, at: '' });
    assert.deepEqual(asPlay({ ...play('Bo', 'r1'), on: ['Cy', 7, ''] }), play('Bo', 'r1'));
  });

  test("an item from a newer app: its ask reaches the keeper (to be turned away), and its play is played by what it does", () => {
    assert.equal(asAsk({ ...ask, item: 'item.minus10' })?.item, 'item.minus10');
    const newer = { ...play('Bo', 'r1'), item: 'item.minus10', effect: { type: 'time', seconds: -10 } };
    assert.deepEqual(asPlay(newer), newer);
  });

  test('a play that says nothing it can do, or something no item does, is nothing', () => {
    const p = play('Bo', 'r1');
    assert.equal(asPlay({ ...p, effect: { type: 'rocket', seconds: 5 } }), null, 'a kind of effect this app lacks');
    assert.equal(asPlay({ ...p, effect: { type: 'mud', seconds: -8 } }), null, 'mud never lasts less than nothing');
    assert.equal(asPlay({ ...p, effect: { type: 'time', seconds: 0 } }), null);
    assert.equal(asPlay({ ...p, effect: { type: 'time', seconds: 1e6 } }), null);
    assert.equal(asPlay({ ...p, effect: { type: 'toString', seconds: 5 } }), null);
    assert.equal(asPlay({ ...p, aim: 'everyone' }), null);
    assert.equal(asPlay({ ...p, effect: undefined }), null);
  });

  test('one with no id, a malformed item, no player, or nobody hit is nothing', () => {
    assert.equal(asAsk({ ...ask, item: 'rocket' }), null);
    assert.equal(asAsk({ ...ask, item: 'item.' + 'x'.repeat(40) }), null);
    assert.equal(asAsk({ ...ask, req: '' }), null);
    assert.equal(asAsk({ ...ask, req: 'x'.repeat(40) }), null);
    assert.equal(asAsk({ ...ask, by: 42 }), null);
    assert.equal(asAsk({ ...ask, stage: -1 }), null);
    assert.equal(asPlay({ ...play('Bo', 'r1'), on: [] }), null);
    assert.deepEqual(asPlays([play('Bo', 'r1'), { junk: true }, 'x']), [play('Bo', 'r1')]);
    assert.deepEqual(asPlays('not a list'), []);
  });

  test('how far a play moved each clock, in whole seconds, by name', () => {
    const moved = { ...play('Bo', 'r1'), effect: { type: 'time', seconds: -30 }, seconds: { ' Cy ': -2, Dee: 1.5, Eve: 'x', Fay: 9999 } };
    assert.deepEqual(asPlay(moved)?.seconds, { Cy: -2 });
    assert.deepEqual(asPlay({ ...play('Bo', 'r1'), seconds: undefined })?.seconds, {});
  });

  test('why an ask was turned away, if it is a reason this app knows', () => {
    assert.equal(asRefusal('hits'), 'hits');
    assert.equal(asRefusal('because'), null);
  });

  test("the game's snapshot carries whether it has items, and the round's plays", () => {
    const st = asState({ phase: 'draw', items: true, plays: [play('Bo', 'r1')] });
    assert.equal(st.items, true);
    assert.deepEqual(st.plays, [play('Bo', 'r1')]);
    const old = asState({ phase: 'draw' }); // from an app that doesn't know items
    assert.equal(old.items, false);
    assert.deepEqual(old.plays, []);
  });
});

describe('which games have items', () => {
  const room = members(['Ann', 'Bo', 'Cy']);
  const versions = (v: Record<string, number>) => new Map(Object.entries(v).map(([name, n]) => [`id-${name}`, n]));

  test('a party game in which every player knows them', () => {
    assert.equal(PROTOCOL >= IN_GAME_ITEMS, true);
    assert.equal(gameHasItems(room, versions({ Ann: 5, Bo: 5, Cy: 6 })), true);
    assert.equal(gameHasItems(room, versions({ Ann: 5, Bo: 4, Cy: 5 })), false, 'Bo is on 4');
    assert.equal(gameHasItems(room, versions({ Ann: 5, Bo: 5 })), false, "Cy's app never said");
    assert.equal(gameHasItems(members(['Ann', 'Bo', 'Cy'], { Bo: 1 }), versions({ Ann: 5, Cy: 5 })), true, 'Bo left');
    assert.equal(gameHasItems(members(['Ann', 'Bo']), versions({ Ann: 5, Bo: 5 }), 'two'), false, 'never two-player');
    assert.equal(gameHasItems([], new Map()), false);
  });

  test('a phone on 4 still plays: only without items', () => {
    assert.deepEqual(outdatedPlayers(room, versions({ Ann: 5, Bo: 4, Cy: 5 })), []);
  });
});
