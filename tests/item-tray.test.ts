import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, itemById, type Item } from '../src/items/catalog';
import { answer, type StageNow } from '../src/items/rules';
import { aimOrder, offeredItems, targetsOf, traySlots } from '../src/items/tray';
import type { Play } from '../src/items/plays';
import { chainForStage } from '../src/state/rules';
import { chain, drawing, prompt } from './helpers/game';

// What the game's tray shows (src/items/tray.ts): the items the player holds,
// which of them they can use now, and who they can aim one at, in what order.

const ROSTER = ['Ann', 'Bo', 'Cy', 'Dee', 'Ed'];

// A stage everyone is still drawing (round 0, stage 1), a minute long and
// just begun, everyone here, unless said otherwise.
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
  endsAt: 60_000,
  now: 0,
  ...over,
});

// The same stage with these players' turns handed in.
const handedIn = (s: StageNow, ...names: string[]): StageNow => {
  const chains = s.chains.map((c) => chain(...c.cells));
  for (const name of names) chains[chainForStage(s.roster.indexOf(name), s.stage, s.roster.length)].cells[s.stage] = drawing(name);
  return { ...s, chains };
};

let reqs = 0;
const play = (by: string, item: string, on: string[]): Play => {
  const { aim, effect } = itemById(item)!;
  const seconds = effect.type === 'time' ? Object.fromEntries(on.map((name) => [name, effect.seconds])) : {};
  return { req: `r${++reqs}`, by, item, aim, effect, on, seconds, round: 0, stage: 1 };
};

// Holding one of each of these.
const holds = (...ids: string[]) => (id: string) => (ids.includes(id) ? 1 : 0);
const item = (id: string): Item => itemById(id)!;
const MUD = item('item.mud');
const MINUS15 = item('item.minus15');

describe('the items the game offers', () => {
  test('every item, less those coming soon, which only a development build offers', () => {
    assert.deepEqual(offeredItems(true), ITEMS);
    assert.deepEqual(offeredItems(false), ITEMS.filter((it) => !it.soon));
  });
});

describe('the items in the tray', () => {
  test('only those held, in the catalog’s order, with how many', () => {
    const count = (id: string) => ({ 'item.plus30': 2, 'item.mud': 1 })[id] ?? 0;
    const slots = traySlots(stageNow(), 'Ann', count, ITEMS);
    assert.deepEqual(
      slots.map((s) => [s.item.id, s.count]),
      [['item.mud', 1], ['item.plus30', 2]]
    );
  });

  test('each says why it can’t be used now, or nothing if it can', () => {
    const held = holds('item.mud', 'item.plus15', 'item.lightning');
    const why = (s: StageNow, by = 'Ann') => Object.fromEntries(traySlots(s, by, held, ITEMS).map((it) => [it.item.id, it.why]));

    assert.deepEqual(why(stageNow()), { 'item.mud': null, 'item.plus15': null, 'item.lightning': null });
    // Guessing: no mud.
    assert.deepEqual(why(stageNow({ phase: 'caption', stage: 2 })), { 'item.mud': 'item', 'item.plus15': null, 'item.lightning': null });
    // Handed in: nothing.
    assert.deepEqual(why(handedIn(stageNow(), 'Ann')), { 'item.mud': 'turn', 'item.plus15': 'turn', 'item.lightning': 'turn' });
    // One used this stage: nothing more.
    assert.deepEqual(why(stageNow({ plays: [play('Ann', 'item.plus15', ['Ann'])] })), {
      'item.mud': 'used',
      'item.plus15': 'used',
      'item.lightning': 'used',
    });
    // Everyone else handed in: Lightning has nobody to land on; mud's row
    // shows why for each.
    assert.deepEqual(why(handedIn(stageNow(), 'Bo', 'Cy', 'Dee', 'Ed')), {
      'item.mud': null,
      'item.plus15': null,
      'item.lightning': 'nobody',
    });
  });
});

describe('who an item can be aimed at', () => {
  const scores = { Ann: 3, Bo: 1, Cy: 5, Dee: 5, Ed: 0 };

  test('everyone else in the round it can hit, highest score first, ties as they sit', () => {
    assert.deepEqual(aimOrder(stageNow(), 'Ann', MUD, scores), ['Cy', 'Dee', 'Bo', 'Ed']);
    assert.deepEqual(aimOrder(stageNow(), 'Cy', MUD, scores), ['Dee', 'Ann', 'Bo', 'Ed']);
  });

  test('then those it can’t, as they sit', () => {
    const s = handedIn(stageNow({ here: ['Ann', 'Bo', 'Cy', 'Ed'] }), 'Cy');
    assert.deepEqual(aimOrder(s, 'Ann', MUD, scores), ['Bo', 'Ed', 'Cy', 'Dee']);
  });

  test('nobody who has left the round', () => {
    assert.deepEqual(aimOrder(stageNow({ skip: new Set(['Dee']) }), 'Ann', MUD, scores), ['Cy', 'Bo', 'Ed']);
  });

  test('each head says why it can’t be hit, in the order the row opened in', () => {
    const opened = aimOrder(stageNow(), 'Ann', MINUS15, scores);
    // 25 seconds on: Cy has handed in, Dee has closed the app, Bo has been
    // hit twice, and Ed has lost 25 seconds, leaving 10.
    const s = handedIn(
      stageNow({
        now: 25_000,
        here: ['Ann', 'Bo', 'Cy', 'Ed'],
        plays: [play('Cy', 'item.mud', ['Bo']), play('Dee', 'item.mud', ['Bo']), { ...play('Bo', 'item.minus30', ['Ed']), seconds: { Ed: -25 } }],
      }),
      'Cy'
    );
    assert.deepEqual(targetsOf(s, 'Ann', MINUS15, opened), [
      { name: 'Cy', why: 'done' },
      { name: 'Dee', why: 'away' },
      { name: 'Bo', why: 'hits' },
      { name: 'Ed', why: 'low' },
    ]);
  });
});

describe('the tray and the keeper agree', () => {
  // However the stage stands, what the tray offers is what the keeper would
  // allow, and what it fades, the keeper would turn away for the same reason.
  const stages: [string, StageNow][] = [
    ['just begun', stageNow()],
    ['guessing', stageNow({ phase: 'caption', stage: 2 })],
    ['some handed in, one away', handedIn(stageNow({ here: ['Ann', 'Bo', 'Cy', 'Ed'] }), 'Bo', 'Ed')],
    ['Cy hit twice, Ann used one', stageNow({ plays: [play('Ann', 'item.mud', ['Cy']), play('Dee', 'item.mud', ['Cy'])] })],
    ['near the end', stageNow({ now: 49_500 })],
  ];
  const all = (id: string) => (ITEMS.some((it) => it.id === id) ? 1 : 0);
  for (const [said, s] of stages) {
    test(said, () => {
      for (const by of ROSTER) {
        for (const slot of traySlots(s, by, all, ITEMS)) {
          const ask = { req: 'x', by, item: slot.item.id, round: 0, stage: s.stage };
          if (slot.item.aim !== 'one') {
            const reply = answer(s, { ...ask, at: '' });
            assert.equal('why' in reply ? reply.why : null, slot.why, `${by} ${slot.item.id}`);
            continue;
          }
          for (const t of targetsOf(s, by, slot.item, aimOrder(s, by, slot.item, {}))) {
            const reply = answer(s, { ...ask, at: t.name });
            assert.equal('why' in reply ? reply.why : null, slot.why ?? t.why, `${by} ${slot.item.id} at ${t.name}`);
          }
        }
      }
    });
  }
});
