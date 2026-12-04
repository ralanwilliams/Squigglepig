import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { HITS_A_STAGE, answer, canHit, canUse, type StageNow } from '../src/items/rules';
import { itemById } from '../src/items/catalog';
import type { Ask, Play } from '../src/items/plays';
import { chainForStage, type Phase } from '../src/state/rules';
import { chain, drawing, prompt } from './helpers/game';

// Who can use which item, when, and at whom (src/items/rules.ts).

const ROSTER = ['Ann', 'Bo', 'Cy', 'Dee'];

// A stage everyone is still drawing (round 0, stage 1), unless said otherwise.
const stageNow = (over: Partial<StageNow> = {}): StageNow => ({
  items: true,
  phase: 'draw',
  round: 0,
  stage: 1,
  roster: ROSTER,
  chains: ROSTER.map((name) => chain(prompt(`${name}'s prompt`, name))),
  skip: new Set(),
  here: ROSTER,
  plays: [],
  ...over,
});

// The same stage with these players' turns handed in.
const handedIn = (s: StageNow, ...names: string[]): StageNow => {
  const chains = s.chains.map((c) => chain(...c.cells));
  for (const name of names) chains[chainForStage(s.roster.indexOf(name), s.stage, s.roster.length)].cells[s.stage] = drawing(name);
  return { ...s, chains };
};

let reqs = 0;
const play = (by: string, item: string, on: string[], stage = 1): Play => {
  const { aim, effect } = itemById(item)!;
  return { req: `r${++reqs}`, by, item, aim, effect, on, round: 0, stage };
};
const ask = (by: string, item: string, at = '', over: Partial<Ask> = {}): Ask => ({ req: `a${++reqs}`, by, item, at, round: 0, stage: 1, ...over });

const MUD = itemById('item.mud');
const PLUS15 = itemById('item.plus15');

describe('who can use an item, and when', () => {
  test('a player at their turn, in a game with items', () => {
    assert.equal(canUse(stageNow(), 'Bo', MUD), null);
    assert.equal(canUse(stageNow({ items: false }), 'Bo', MUD), 'off');
  });

  test('never at the reveal, in a Pig Off, or out of a game', () => {
    for (const phase of ['reveal', 'pigoff', 'lobby', 'gameover'] as Phase[]) {
      assert.equal(canUse(stageNow({ phase }), 'Bo', PLUS15), 'stage', phase);
    }
  });

  test('only in the stages its effect works in: mud while drawing, a clock at any turn', () => {
    const prompts = stageNow({ phase: 'prompts', stage: 0, chains: ROSTER.map(() => chain()) });
    const guessing = stageNow({ phase: 'caption', stage: 2 });
    assert.equal(canUse(prompts, 'Bo', MUD), 'item');
    assert.equal(canUse(guessing, 'Bo', MUD), 'item');
    assert.equal(canUse(prompts, 'Bo', PLUS15), null);
    assert.equal(canUse(guessing, 'Bo', PLUS15), null);
    assert.equal(canUse(stageNow(), 'Bo', undefined), 'item');
  });

  test('not once the player has handed their turn in, nor by anyone not at a turn', () => {
    assert.equal(canUse(handedIn(stageNow(), 'Bo'), 'Bo', PLUS15), 'turn');
    assert.equal(canUse(stageNow(), 'Eve', PLUS15), 'turn');
    assert.equal(canUse(stageNow({ skip: new Set(['Bo']) }), 'Bo', PLUS15), 'turn');
  });

  test('one item a player a stage', () => {
    const used = stageNow({ plays: [play('Bo', 'item.plus15', ['Bo'])] });
    assert.equal(canUse(used, 'Bo', MUD), 'used');
    assert.equal(canUse(used, 'Cy', MUD), null);
    const lastStage = stageNow({ phase: 'caption', stage: 2, plays: [play('Bo', 'item.plus15', ['Bo'], 1)] });
    assert.equal(canUse(lastStage, 'Bo', PLUS15), null);
  });
});

describe('who an item can be thrown at', () => {
  test('another player in the round, still at their turn, with the app open', () => {
    assert.equal(canHit(stageNow(), 'Bo', 'Cy'), null);
    assert.equal(canHit(stageNow(), 'Bo', 'Bo'), 'target');
    assert.equal(canHit(stageNow(), 'Bo', ''), 'target');
    assert.equal(canHit(stageNow(), 'Bo', 'Eve'), 'target');
    assert.equal(canHit(stageNow({ skip: new Set(['Cy']) }), 'Bo', 'Cy'), 'target');
    assert.equal(canHit(handedIn(stageNow(), 'Cy'), 'Bo', 'Cy'), 'done');
    assert.equal(canHit(stageNow({ here: ['Ann', 'Bo', 'Dee'] }), 'Bo', 'Cy'), 'away');
  });

  test(`hit at most ${HITS_A_STAGE} times a stage, by mud, the clock or Lightning alike`, () => {
    const once = stageNow({ plays: [play('Ann', 'item.lightning', ['Bo', 'Cy', 'Dee'])] });
    assert.equal(canHit(once, 'Bo', 'Cy'), null);
    const twice = stageNow({ plays: [...once.plays, play('Dee', 'item.mud', ['Cy'])] });
    assert.equal(canHit(twice, 'Bo', 'Cy'), 'hits');
    assert.equal(canHit(twice, 'Cy', 'Bo'), null, 'Bo was hit once');
  });

  test("a player's own +time isn't a hit, and last stage's hits are over", () => {
    const own = stageNow({ plays: [play('Cy', 'item.plus15', ['Cy']), play('Ann', 'item.mud', ['Cy'])] });
    assert.equal(canHit(own, 'Bo', 'Cy'), null);
    const earlier = [play('Ann', 'item.minus5', ['Cy'], 1), play('Dee', 'item.minus5', ['Cy'], 1)];
    assert.equal(canHit(stageNow({ phase: 'caption', stage: 2, plays: earlier }), 'Bo', 'Cy'), null);
  });
});

describe("the keeper's answer", () => {
  test('time gained lands on the player who used it, whoever the ask names', () => {
    const reply = answer(stageNow(), ask('Bo', 'item.plus30', 'Cy'));
    assert.deepEqual(reply, {
      play: { req: `a${reqs}`, by: 'Bo', item: 'item.plus30', aim: 'self', effect: { type: 'time', seconds: 30 }, on: ['Bo'], round: 0, stage: 1 },
    });
  });

  test("the play says what its item does, from the keeper's catalog", () => {
    const reply = answer(stageNow(), ask('Bo', 'item.lightning'));
    assert.ok('play' in reply);
    assert.equal(reply.play.aim, 'all');
    assert.deepEqual(reply.play.effect, { type: 'time', seconds: -15 });
  });

  test('mud, Sausage Fingers and time lost land on the one aimed at, or are turned away', () => {
    for (const item of ['item.mud', 'item.sausage', 'item.minus15']) {
      const reply = answer(stageNow(), ask('Bo', item, 'Cy'));
      assert.ok('play' in reply && reply.play.on.join() === 'Cy', item);
    }
    assert.deepEqual(answer(stageNow(), ask('Bo', 'item.mud', 'Bo')), { why: 'target' });
    assert.deepEqual(answer(handedIn(stageNow(), 'Cy'), ask('Bo', 'item.mud', 'Cy')), { why: 'done' });
  });

  test("Lightning lands on everyone else at their turn, away or not, but not on anyone hit enough", () => {
    const s = handedIn(
      stageNow({ here: ['Ann', 'Bo', 'Cy'], plays: [play('Ann', 'item.mud', ['Cy']), play('Dee', 'item.minus5', ['Cy'])] }),
      'Ann'
    );
    const reply = answer(s, ask('Bo', 'item.lightning'));
    assert.ok('play' in reply);
    assert.deepEqual(reply.play.on, ['Dee'], "not Ann (handed in), nor Cy (hit twice); Dee's own play is no matter");
    const nobody = handedIn(stageNow(), 'Ann', 'Cy', 'Dee');
    assert.deepEqual(answer(nobody, ask('Bo', 'item.lightning')), { why: 'nobody' });
  });

  test('an ask for a stage that is over, or not yet, is turned away', () => {
    assert.deepEqual(answer(stageNow(), ask('Bo', 'item.plus15', '', { stage: 0 })), { why: 'stage' });
    assert.deepEqual(answer(stageNow(), ask('Bo', 'item.plus15', '', { round: 1 })), { why: 'stage' });
    assert.deepEqual(answer(stageNow(), ask('Bo', 'item.nothing')), { why: 'item' });
  });

  test('an ask allowed already gets the same play, even after its stage; another one does not', () => {
    const first = ask('Bo', 'item.mud', 'Cy');
    const reply = answer(stageNow(), first);
    assert.ok('play' in reply);
    const later = stageNow({ phase: 'caption', stage: 2, plays: [reply.play] });
    assert.deepEqual(answer(later, first), reply, 'asked again: the same yes');
    assert.deepEqual(answer(stageNow({ plays: [reply.play] }), ask('Bo', 'item.minus5', 'Dee')), { why: 'used' });
  });
});
