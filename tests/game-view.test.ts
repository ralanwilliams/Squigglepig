import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { deriveView, rosterRows, type ViewInput } from '../src/state/game/view';
import { chainForStage } from '../src/state/rules';
import type { Play } from '../src/items/plays';
import { chain, drawing, members, prompt } from './helpers/game';

// What the screens see that's worked out from the game (src/state/game/view.ts).

const ids = (names: string[]) => names.map((n) => `id-${n}`);

// Everyone here is caught up, unless a test says otherwise (readyIds).
const input = (over: Partial<ViewInput> = {}): ViewInput => ({
  readyIds: over.presentIds ?? ids(['Ann', 'Bob', 'Cat']),
  username: 'Ann',
  members: members(['Ann', 'Bob', 'Cat']),
  presentIds: ids(['Ann', 'Bob', 'Cat']),
  status: 'connected',
  gameNames: [],
  phase: 'lobby',
  round: 0,
  stage: 0,
  chains: [],
  plays: [],
  revealIndex: 0,
  judgeWait: '',
  roster: [],
  skip: new Set(),
  versions: new Map(),
  leader: '',
  ...over,
});

describe('who is here', () => {
  test('players are everyone still in the room, oldest first', () => {
    const v = deriveView(input({ members: members(['Ann', 'Bob', 'Cat'], { Bob: 5000 }) }));
    assert.deepEqual(v.players, ['Ann', 'Cat']);
  });

  test('away is whoever is in the room without the app open', () => {
    assert.deepEqual(deriveView(input({ presentIds: ids(['Ann']) })).away, ['Bob', 'Cat']);
  });

  test('nobody is away before presence has reported, or while not connected', () => {
    assert.deepEqual(deriveView(input({ presentIds: [] })).away, []);
    assert.deepEqual(deriveView(input({ presentIds: ids(['Ann']), status: 'connecting' })).away, []);
  });

  test('departed is whoever played this game but has left the room', () => {
    const v = deriveView(input({ members: members(['Ann', 'Bob', 'Cat'], { Bob: 5000 }), gameNames: ['Ann', 'Bob', 'Cat'] }));
    assert.deepEqual(v.departed, ['Bob']);
  });
});

describe('the host and starting', () => {
  test('the host is the longest in, and can start', () => {
    const v = deriveView(input());
    assert.equal(v.host, 'Ann');
    assert.equal(v.canStart, true);
  });

  test('someone else can start only while the host is away', () => {
    assert.equal(deriveView(input({ username: 'Bob' })).canStart, false);
    assert.equal(deriveView(input({ username: 'Bob', presentIds: ids(['Bob', 'Cat']) })).canStart, true);
  });

  test('a phone on an old app is outdated', () => {
    const v = deriveView(input({ versions: new Map([['id-Bob', 1], ['id-Cat', 99]]) }));
    assert.deepEqual(v.outdated, ['Bob']);
  });
});

describe('the judge', () => {
  const chains = [chain(prompt('a cat', 'Bob'), drawing('Cat'))];

  test("the chain's owner judges it while they're here", () => {
    const v = deriveView(input({ phase: 'reveal', chains, leader: 'Cat' }));
    assert.equal(v.judge, 'Bob');
    assert.equal(v.isJudge, false);
  });

  test("nobody, while the reveal waits for an owner who's away", () => {
    const v = deriveView(input({ phase: 'reveal', chains, presentIds: ids(['Ann', 'Cat']), judgeWait: 'Bob' }));
    assert.equal(v.judge, '');
  });

  test('the round leader once the wait is over, or the first one here if they are away too', () => {
    const away = ids(['Ann', 'Cat']);
    assert.equal(deriveView(input({ phase: 'reveal', chains, presentIds: away, leader: 'Cat' })).judge, 'Cat');
    const v = deriveView(input({ phase: 'reveal', chains, presentIds: away, leader: 'Bob' }));
    assert.equal(v.leader, 'Ann');
    assert.equal(v.judge, 'Ann');
    assert.equal(v.isJudge, true);
  });

  test("an owner back on screen judges only once they've caught up; until then whoever had it keeps it", () => {
    const back = { phase: 'reveal' as const, chains, leader: 'Ann' };
    // Bob is here again but still catching up: Ann, the leader, carries on.
    const catchingUp = deriveView(input({ ...back, readyIds: ids(['Ann', 'Cat']) }));
    assert.equal(catchingUp.judge, 'Ann');
    assert.equal(catchingUp.isJudge, true);
    assert.equal(deriveView(input({ ...back, username: 'Bob', readyIds: ids(['Ann', 'Cat']) })).isJudge, false);
    // Caught up: it's his again.
    assert.equal(deriveView(input(back)).judge, 'Bob');
  });

  test('a leader still catching up hands the judging to the first one here who has', () => {
    const v = deriveView(input({ phase: 'reveal', chains, presentIds: ids(['Ann', 'Cat']), readyIds: ids(['Cat']), leader: 'Ann' }));
    assert.equal(v.judge, 'Cat');
  });
});

describe('still working', () => {
  const roster = ['Ann', 'Bob', 'Cat'];

  test('on a turn stage, who has yet to hand in, this player aside', () => {
    const chains = [chain(prompt('x', 'Ann')), chain(), chain()];
    assert.deepEqual(deriveView(input({ phase: 'prompts', roster, chains })).stillWorking, ['Bob', 'Cat']);
  });

  test('nobody outside a turn stage', () => {
    assert.deepEqual(deriveView(input({ phase: 'reveal', roster, chains: [chain(), chain(), chain()] })).stillWorking, []);
  });
});

describe('how far time items have moved the clocks', () => {
  const roster = ['Ann', 'Bob', 'Cat'];
  // Drawing (round 0, stage 1): Bob gained 30 s, and Ann took 15 off Cat.
  const move = (by: string, seconds: Record<string, number>): Play => ({
    req: `${by}1`,
    by,
    item: 'item.plus30',
    aim: 'self',
    effect: { type: 'time', seconds: 30 },
    on: Object.keys(seconds),
    seconds,
    round: 0,
    stage: 1,
  });
  const plays = [move('Bob', { Bob: 30 }), move('Ann', { Cat: -15 })];
  const prompts = () => roster.map((name) => chain(prompt(`${name}'s`, name)));
  const drawingStage = (over: Partial<ViewInput> = {}) => input({ phase: 'draw', stage: 1, roster, chains: prompts(), plays, ...over });
  // The same stage with these players' drawings in.
  const handedIn = (...names: string[]) => {
    const chains = prompts();
    for (const name of names) chains[chainForStage(roster.indexOf(name), 1, roster.length)].cells[1] = drawing(name);
    return chains;
  };

  test("this player's clock, by the time played on them", () => {
    assert.equal(deriveView(drawingStage({ username: 'Bob' })).turnTime, 30);
    assert.equal(deriveView(drawingStage({ username: 'Cat' })).turnTime, -15);
    assert.equal(deriveView(drawingStage()).turnTime, 0, 'Ann used an item, but none was played on her');
  });

  test("the stage's end, as far as the clock of whoever still at it has the most time", () => {
    assert.equal(deriveView(drawingStage()).stageTime, 30);
    assert.equal(deriveView(drawingStage({ chains: handedIn('Bob') })).stageTime, 0, 'Bob is in: Ann has the whole time');
    assert.equal(deriveView(drawingStage({ chains: handedIn('Ann', 'Bob') })).stageTime, -15, 'only Cat is still at it');
    assert.equal(deriveView(drawingStage({ chains: handedIn('Ann', 'Bob', 'Cat') })).stageTime, 0);
  });

  test("another stage's, or none outside a turn stage", () => {
    assert.equal(deriveView(drawingStage({ phase: 'caption', stage: 2, chains: [] })).stageTime, 0);
    const reveal = deriveView(drawingStage({ phase: 'reveal', username: 'Bob' }));
    assert.equal(reveal.turnTime, 0);
    assert.equal(reveal.stageTime, 0);
  });
});

// Bug: the lobby shows only the rows its pane has room for (four, on a phone)
// and folds the rest into "+N more", so a player who was away there had no
// Remove the host could reach. The host's own row and the away players now
// get the rows first, still in roster order.
describe("the lobby's roster rows", () => {
  const six = ['Ann', 'Bob', 'Cat', 'Dan', 'Eve', 'Fay'];
  test('everyone, when there is room', () => {
    assert.deepEqual(rosterRows(six.slice(0, 3), 4), ['Ann', 'Bob', 'Cat']);
  });
  test('otherwise the longest in, for everyone but the host', () => {
    assert.deepEqual(rosterRows(six, 4), ['Ann', 'Bob', 'Cat', 'Dan']);
  });
  test('for the host, themselves and the players who are away first, in roster order', () => {
    assert.deepEqual(rosterRows(six, 4, ['Ann', 'Eve', 'Fay']), ['Ann', 'Bob', 'Eve', 'Fay']);
  });
  test('more away than rows: as many of them as fit', () => {
    assert.deepEqual(rosterRows(six, 4, ['Ann', 'Bob', 'Cat', 'Eve', 'Fay']), ['Ann', 'Bob', 'Cat', 'Eve']);
  });
});
