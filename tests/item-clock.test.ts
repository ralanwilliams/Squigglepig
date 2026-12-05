import { afterEach, beforeEach, describe, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { installClock } from '../src/state/game/clock';
import { BACKUP_AFTER, BACKUP_STAGGER, HOST_GRACE, TIMERS } from '../src/lib/timers';
import { chainForStage, stillToGo, type Chain } from '../src/state/rules';
import { turnKey, type Turn } from '../src/state/game/types';
import type { Play } from '../src/items/plays';
import { chain, drawing, prompt } from './helpers/game';

// The game's clock with time items (src/state/game/clock.ts): each player's
// turn runs out at the stage's end moved by the time played on them, and the
// keeper, or a phone standing in for it, moves the game on once the last
// player still at it has run out. The time it all goes by is pretend
// (mock.timers), from 0 as the stage begins. A tick moves the time to its end
// before the timers it passes go off, so the tests step to each moment.

const ROSTER = ['Ann', 'Bo', 'Cy', 'Dee'];
const DRAW = TIMERS.draw * 1000; // the drawing stage's own length, in ms
const GRACE = HOST_GRACE * 1000;

const ref = <T,>(current: T) => ({ current });
let reqs = 0;
// A time play as the keeper allowed it: how far it moved each clock.
const timePlay = (by: string, seconds: Record<string, number>): Play => ({
  req: `r${++reqs}`,
  by,
  item: 'item.minus15',
  aim: 'one',
  effect: { type: 'time', seconds: -15 },
  on: Object.keys(seconds),
  seconds,
  round: 0,
  stage: 1,
});

// One phone in a four-player game, at the drawing stage (round 0, stage 1)
// it has just begun, with nobody's drawing in. `keeper`: whether it keeps
// the game's clock, or is first in line to stand in for it.
function phone(name: string, keeper: boolean) {
  const shown = { turnEndsAt: 0, stageEndsAt: 0 };
  const movedOn: number[] = []; // when the game was moved on (ms)
  const chains: Chain[] = ROSTER.map((n) => chain(prompt(`${n}'s prompt`, n)));
  const turnOf = (who: string): Turn => ({ round: 0, stage: 1, chain: chainForStage(ROSTER.indexOf(who), 1, ROSTER.length) });
  const e: any = {
    isKeeperRef: ref(keeper),
    actingRef: ref(false),
    clockTimerRef: ref(null),
    pigOffRef: ref(null),
    phaseRef: ref('prompts'),
    stageStartedAtRef: ref(0),
    deadlinesRef: ref(new Map<string, number>()),
    dueRef: ref({ key: '', since: 0, acted: 0 }),
    roomRef: ref('ROOM'),
    subscribedRef: ref(true),
    syncedRef: ref(true),
    awakeRef: ref(true),
    roundRef: ref(0),
    stageRef: ref(1),
    revealIndexRef: ref(0),
    chainsRef: ref(chains),
    rosterRef: ref(ROSTER),
    skipRef: ref(new Set<string>()),
    playsRef: ref<Play[]>([]),
    usernameRef: ref(name),
    advancedForRef: ref(0),
    setPhase: () => {},
    setStageStart: () => {},
    setTurnEndsAt: (at: number) => (shown.turnEndsAt = at),
    setStageEndsAt: (at: number) => (shown.stageEndsAt = at),
    currentTurn: () => turnOf(name),
    forceAdvance: () => movedOn.push(Date.now()),
    armJudgeWait: () => {},
    settleAsk: () => {},
    clockRank: () => (keeper ? 0 : 1),
    stageSettled: () => stillToGo(ROSTER, e.chainsRef.current, 1, e.skipRef.current).length === 0,
  };
  installClock(e);
  e.beginStage('draw');
  return {
    e,
    shown,
    movedOn,
    // A play heard (./items.ts onPlay).
    play: (p: Play) => {
      e.playsRef.current = [...e.playsRef.current, p];
      e.retime();
    },
    // A drawing handed in, as it comes back on the channel (./turns.ts onCell).
    handIn: (who: string) => {
      e.chainsRef.current[turnOf(who).chain].cells[1] = drawing(who);
      e.retime();
    },
    deadlineNoted: () => e.deadlinesRef.current.get(turnKey(turnOf(name))),
  };
}

type Phone = ReturnType<typeof phone>;

// Pretend time runs on to `ms` into the stage.
const runTo = (ms: number) => mock.timers.tick(ms - Date.now());
// The game is moved on at `ms` into the stage, and not a moment before.
function movesOnAt(p: Phone, ms: number, look = () => {}) {
  runTo(ms - 1);
  look();
  assert.deepEqual(p.movedOn, [], `not before ${ms} ms`);
  runTo(ms);
  look();
  assert.deepEqual(p.movedOn, [ms]);
}

beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 }));
afterEach(() => mock.timers.reset());

describe("each screen's clock", () => {
  test("a player's own turn runs out at the stage's end, moved by the time played on them", () => {
    const bo = phone('Bo', false);
    const ann = phone('Ann', false);
    for (const p of [bo, ann]) p.play(timePlay('Bo', { Bo: 30 }));
    assert.equal(bo.shown.turnEndsAt, DRAW + 30_000);
    assert.equal(bo.deadlineNoted(), DRAW + 30_000, 'what a late hand-in is told by (isLate)');
    assert.equal(ann.shown.turnEndsAt, DRAW);
  });

  test('the stage runs out once the last player still at it has', () => {
    const ann = phone('Ann', false);
    ann.play(timePlay('Bo', { Bo: 30 }));
    assert.equal(ann.shown.stageEndsAt, DRAW + 30_000);
    ann.handIn('Bo');
    assert.equal(ann.shown.stageEndsAt, DRAW, 'Bo handed in: the rest have the whole time');
  });
});

describe("the keeper's clock", () => {
  test("moves the game on at the stage's end, with no time items played", () => {
    movesOnAt(phone('Ann', true), DRAW + GRACE);
  });

  test('waits for a player who gained time', () => {
    const keeper = phone('Ann', true);
    runTo(10_000);
    keeper.play(timePlay('Bo', { Bo: 30 }));
    movesOnAt(keeper, DRAW + 30_000 + GRACE);
  });

  test("but not once they've handed in", () => {
    const keeper = phone('Ann', true);
    keeper.play(timePlay('Bo', { Bo: 30 }));
    runTo(20_000);
    keeper.handIn('Bo');
    movesOnAt(keeper, DRAW + GRACE);
  });

  test('ends the stage sooner once everyone still at it has lost time', () => {
    const keeper = phone('Ann', true);
    keeper.play(timePlay('Ann', { Bo: -15, Cy: -15, Dee: -15 }));
    keeper.handIn('Ann');
    movesOnAt(keeper, DRAW - 15_000 + GRACE);
  });

  test("a phone that isn't keeping it shows the deadlines, and sets no clock", () => {
    const other = phone('Cy', false);
    other.play(timePlay('Bo', { Bo: 30 }));
    assert.equal(other.e.clockTimerRef.current, null);
    runTo(DRAW * 2);
    assert.deepEqual(other.movedOn, []);
  });
});

describe("the clock's backup", () => {
  // A phone first in line looks at the clock as it would every few seconds
  // (./clock.ts watchClock), and moves the game on when it's that late.
  const lateBy = (BACKUP_AFTER + BACKUP_STAGGER) * 1000;

  test('steps in only once the last player still at it is out of time, and late', () => {
    const backup = phone('Cy', false);
    backup.play(timePlay('Bo', { Bo: 30 }));
    runTo(DRAW + GRACE + lateBy);
    backup.e.watchClock();
    assert.deepEqual(backup.movedOn, [], "the stage's own end has passed, but Bo has 30 s more");
    movesOnAt(backup, DRAW + 30_000 + GRACE + lateBy, () => backup.e.watchClock());
  });
});
