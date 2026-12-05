import { afterEach, beforeEach, describe, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { installItems } from '../src/state/game/items';
import { ITEM_RETRY_MS } from '../src/state/game/constants';
import { HOST_GRACE } from '../src/lib/timers';
import { turnKey, type Turn } from '../src/state/game/types';
import { verdictForPlay, type Ask, type Play } from '../src/items/plays';
import type { Refusal } from '../src/items/rules';
import type { Heard } from '../src/items/effects';
import { asAsk, asPlay, asRefusal, asReq } from '../src/state/wire';
import { cleanName } from '../src/lib/text';
import { chainForStage, type Phase } from '../src/state/rules';
import { chain, prompt } from './helpers/game';

// Using an item in a game, phone to phone (src/state/game/items.ts): a
// player asks, the keeper answers, and the item is used up only once the
// player hears the yes, whatever goes missing on the way.

type Sent = { event: string; payload: unknown };
type Phone = {
  name: string;
  e: any;
  held: Record<string, number>;
  refused: { ask: Ask; why: Refusal } | null;
  asking: Ask | null;
  clockHeld: boolean; // the screen's clock waits on the ask (the Game's holdClock)
  retimed: number;
};

const ref = <T,>(current: T) => ({ current });

// A room of phones on one channel, drawing (round 0, stage 1), Ann keeping
// the clock. Every message goes to every phone, the sender's too, in order,
// as `flush` delivers them; `lose` makes the next message of that kind to
// that phone go missing.
function room(names = ['Ann', 'Bo', 'Cy', 'Dee']) {
  const endsAt = Date.now() + 60_000; // the stage's own end, a minute off
  const queue: Sent[] = [];
  const lost: { event: string; to: string }[] = [];
  const sent: string[] = [];
  const phones: Phone[] = names.map((name) => {
    const phone: Phone = {
      name,
      e: null,
      held: { 'item.mud': 2, 'item.plus15': 1, 'item.lightning': 1 },
      refused: null,
      asking: null,
      clockHeld: false,
      retimed: 0,
    };
    // This player's turn, and its deadline as the clock noted it: the stage's end.
    const turn = (): Turn => ({ round: 0, stage: e.stageRef.current, chain: chainForStage(names.indexOf(name), e.stageRef.current, names.length) });
    const e: any = {
      itemsOnRef: ref(true),
      playsRef: ref<Play[]>([]),
      heardRef: ref<Heard[]>([]),
      askRef: ref(null),
      deadlinesRef: ref(new Map<string, number>()),
      currentTurn: () => turn(),
      inventoryRef: ref({
        count: (id: string) => phone.held[id] ?? 0,
        spend: (id: string) => {
          if (!(phone.held[id] > 0)) return false;
          phone.held[id] -= 1;
          return true;
        },
      }),
      usernameRef: ref(name),
      roomRef: ref('ROOM'),
      awakeRef: ref(true),
      syncedRef: ref(true),
      isKeeperRef: ref(name === names[0]),
      phaseRef: ref<Phase>('draw'),
      roundRef: ref(0),
      stageRef: ref(1),
      rosterRef: ref(names),
      chainsRef: ref(names.map((n) => chain(prompt(`${n}'s prompt`, n)))),
      skipRef: ref(new Set<string>()),
      setItemsOn: () => {},
      setPlays: () => {},
      setHeard: () => {},
      setAsking: (a: Ask | null) => (phone.asking = a),
      setAskHold: (held: boolean) => (phone.clockHeld = held),
      setRefused: (r: Phone['refused']) => (phone.refused = r),
      presentNames: () => names,
      stageEnd: () => endsAt,
      retime: () => phone.retimed++,
      changed: () => {},
      send: (event: string, payload: unknown) => {
        sent.push(event);
        queue.push({ event, payload: JSON.parse(JSON.stringify(payload)) });
      },
    };
    e.deadlinesRef.current.set(turnKey(turn()), endsAt);
    installItems(e);
    phone.e = e;
    return phone;
  });
  const by = (name: string) => phones.find((p) => p.name === name)!;

  // What src/state/game/channel.ts does with each item message.
  const hear = (phone: Phone, { event, payload }: Sent) => {
    const e = phone.e;
    const at = { phase: e.phaseRef.current, round: e.roundRef.current, stage: e.stageRef.current, revealIndex: 0, revealStep: 0, chains: 4 };
    const p = payload as Record<string, unknown>;
    if (event === 'use-item') {
      const ask = asAsk(p);
      if (ask && verdictForPlay(at, ask.round, ask.stage) === 'apply') e.onAsk(ask);
    } else if (event === 'item') {
      const play = asPlay(p);
      if (play && verdictForPlay(at, play.round, play.stage) === 'apply') e.onPlay(play);
    } else if (event === 'item-refused') {
      const why = asRefusal(p.why);
      if (why) e.onRefused(cleanName(p.to), asReq(p.req), why);
    }
  };
  const flush = () => {
    while (queue.length) {
      const msg = queue.shift()!;
      for (const phone of phones) {
        const i = lost.findIndex((l) => l.event === msg.event && l.to === phone.name);
        if (i >= 0) lost.splice(i, 1);
        else hear(phone, msg);
      }
    }
  };
  const lose = (event: string, to: string) => lost.push({ event, to });
  // The stage moves on, on every phone.
  const nextStage = () => {
    for (const { e } of phones) {
      e.stageRef.current += 1;
      e.phaseRef.current = 'caption';
    }
  };
  return { phones, by, flush, lose, sent, nextStage };
}

const plays = (phone: Phone) => phone.e.playsRef.current as Play[];

describe('using an item in a game', () => {
  beforeEach(() => mock.timers.enable({ apis: ['setTimeout'] }));
  afterEach(() => mock.timers.reset());

  test('it lands on every phone, and is used up once the keeper allows it, not before', () => {
    const r = room();
    const bo = r.by('Bo');
    bo.e.playItem('item.mud', 'Cy');
    assert.equal(bo.held['item.mud'], 2, 'asked, not yet allowed');
    assert.equal(bo.asking?.item, 'item.mud');
    r.flush();
    assert.equal(bo.held['item.mud'], 1);
    assert.equal(bo.asking, null);
    for (const phone of r.phones) assert.deepEqual(plays(phone).map((p) => [p.by, p.item, p.on.join()]), [['Bo', 'item.mud', 'Cy']]);
  });

  test("a yes lost on its way: asked again, answered the same, and used up once", () => {
    const r = room();
    const bo = r.by('Bo');
    r.lose('item', 'Bo');
    bo.e.playItem('item.mud', 'Cy');
    r.flush();
    assert.equal(bo.held['item.mud'], 2, 'Bo never heard the yes');
    assert.equal(plays(r.by('Cy')).length, 1);
    mock.timers.tick(ITEM_RETRY_MS);
    r.flush();
    assert.equal(bo.held['item.mud'], 1);
    for (const phone of r.phones) assert.equal(plays(phone).length, 1, phone.name);
  });

  test("a time item moves the clocks on every phone, once, whatever's heard twice", () => {
    const r = room();
    r.by('Bo').e.playItem('item.lightning');
    r.flush();
    for (const phone of r.phones) {
      assert.equal(phone.retimed, 1, phone.name);
      assert.deepEqual(plays(phone)[0].seconds, { Ann: -15, Cy: -15, Dee: -15 });
    }
  });

  test('an ask lost on its way is sent again', () => {
    const r = room();
    r.lose('use-item', 'Ann');
    r.by('Bo').e.playItem('item.plus15');
    r.flush();
    assert.equal(plays(r.by('Ann')).length, 0);
    mock.timers.tick(ITEM_RETRY_MS);
    r.flush();
    assert.equal(r.by('Bo').held['item.plus15'], 0);
    assert.deepEqual(plays(r.by('Ann'))[0].on, ['Bo']);
  });

  test("turned away by the keeper: the item is kept, and only the player who asked is told why", () => {
    const r = room();
    r.by('Ann').e.playItem('item.mud', 'Cy');
    r.flush();
    r.by('Bo').e.playItem('item.mud', 'Cy');
    r.flush();
    // Cy has been hit twice. Dee's phone hasn't heard Bo's play yet, so asks.
    r.by('Dee').e.playsRef.current = plays(r.by('Dee')).slice(0, 1);
    r.by('Dee').e.playItem('item.mud', 'Cy');
    r.flush();
    assert.equal(r.by('Dee').held['item.mud'], 2);
    assert.equal(r.by('Dee').refused?.why, 'hits');
    assert.equal(r.by('Bo').refused, null);
    assert.equal(plays(r.by('Ann')).length, 2);
  });

  test("one this phone can already tell the keeper would turn away isn't sent", () => {
    const r = room();
    r.by('Bo').e.playItem('item.mud', 'Bo');
    assert.deepEqual(r.sent, []);
    assert.equal(r.by('Bo').refused?.why, 'target');
    r.by('Bo').held['item.sausage'] = 0;
    r.by('Bo').e.playItem('item.sausage', 'Cy');
    assert.deepEqual(r.sent, [], 'Bo holds none');
  });

  test('no answer before the stage ends: the item is kept, and the ask stops', () => {
    const r = room();
    r.by('Ann').e.isKeeperRef.current = false; // the keeper has gone quiet
    r.by('Bo').e.playItem('item.lightning');
    r.flush();
    mock.timers.tick(ITEM_RETRY_MS);
    r.flush();
    assert.equal(r.sent.filter((s) => s === 'use-item').length, 2);
    r.nextStage();
    mock.timers.tick(ITEM_RETRY_MS);
    mock.timers.tick(ITEM_RETRY_MS);
    assert.equal(r.sent.filter((s) => s === 'use-item').length, 2, 'not asked again');
    assert.equal(r.by('Bo').held['item.lightning'], 1);
    assert.equal(r.by('Bo').asking, null);
  });

  test('as the next stage begins, an ask with no yes ends at once, the item kept, and another can go', () => {
    const r = room();
    r.lose('use-item', 'Ann');
    const bo = r.by('Bo');
    bo.e.playItem('item.mud', 'Cy');
    r.flush();
    r.nextStage();
    for (const { e } of r.phones) e.settleAsk(); // as src/state/game/clock.ts beginStage does
    assert.equal(bo.asking, null);
    assert.equal(bo.held['item.mud'], 2);
    bo.e.playItem('item.plus15');
    r.flush();
    assert.equal(bo.held['item.plus15'], 0, 'asked on the new stage, and allowed');
  });

  test("a new keeper answers an ask the last one allowed with the same yes", () => {
    const r = room();
    r.lose('item', 'Bo');
    r.by('Bo').e.playItem('item.mud', 'Dee');
    r.flush();
    r.by('Ann').e.isKeeperRef.current = false;
    r.by('Cy').e.isKeeperRef.current = true;
    mock.timers.tick(ITEM_RETRY_MS);
    r.flush();
    assert.equal(r.by('Bo').held['item.mud'], 1);
    for (const phone of r.phones) assert.equal(plays(phone).length, 1, phone.name);
  });

  test('a yes missed while away is found in the game caught up from, and the item used up', () => {
    const r = room();
    r.lose('item', 'Bo');
    r.by('Bo').e.playItem('item.plus15');
    r.flush();
    r.by('Bo').e.takePlays(plays(r.by('Ann')), true);
    assert.equal(r.by('Bo').held['item.plus15'], 0);
    assert.equal(r.by('Bo').asking, null);
  });

  test('a new round starts with no plays, and an ask with no yes is dropped, the item kept', () => {
    const r = room();
    r.by('Ann').e.playItem('item.plus15');
    r.flush();
    r.lose('use-item', 'Ann');
    r.by('Bo').e.playItem('item.mud', 'Cy');
    r.flush();
    for (const { e } of r.phones) {
      e.roundRef.current = 1;
      e.forgetPlays();
    }
    assert.deepEqual(plays(r.by('Ann')), []);
    assert.equal(r.by('Bo').asking, null);
    assert.equal(r.by('Bo').held['item.mud'], 2);
    mock.timers.tick(ITEM_RETRY_MS);
    assert.equal(r.sent.filter((s) => s === 'use-item').length, 2, "Ann's and Bo's, once each");
  });
});

const heard = (phone: Phone) => phone.e.heardRef.current as Heard[];

describe('the plays each phone heard, for its screen to show', () => {
  beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000 }));
  afterEach(() => mock.timers.reset());

  test('each play is heard once, when it came, whatever comes twice', () => {
    const r = room();
    r.lose('item', 'Bo');
    r.by('Bo').e.playItem('item.mud', 'Cy');
    r.flush();
    mock.timers.tick(ITEM_RETRY_MS);
    r.flush(); // Bo asks again; everyone hears the same yes again
    for (const phone of r.phones) {
      assert.equal(heard(phone).length, 1, phone.name);
      assert.equal(heard(phone)[0].at, phone.name === 'Bo' ? 1_000 + ITEM_RETRY_MS : 1_000, phone.name);
    }
  });

  test("plays only learned catching up aren't heard; a new round, from catching up or not, starts with none", () => {
    const r = room();
    r.lose('item', 'Dee');
    r.by('Bo').e.playItem('item.mud', 'Cy');
    r.flush();
    const dee = r.by('Dee');
    dee.e.takePlays(plays(r.by('Ann')), true);
    assert.equal(plays(dee).length, 1);
    assert.deepEqual(heard(dee), []);
    r.by('Ann').e.takePlays([], false);
    assert.deepEqual(heard(r.by('Ann')), []);
    r.by('Bo').e.forgetPlays();
    assert.deepEqual(heard(r.by('Bo')), []);
  });
});

describe("the screen's clock, while an ask is on its way", () => {
  beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 }));
  afterEach(() => mock.timers.reset());
  const GRACE = HOST_GRACE * 1000;

  test('waits on the answer, and lets go as it comes', () => {
    const r = room();
    const bo = r.by('Bo');
    bo.e.playItem('item.plus15');
    assert.equal(bo.clockHeld, true);
    r.flush();
    assert.equal(bo.clockHeld, false);
  });

  test("no longer than the keeper waits on a last-second turn, so the turn handed in then still counts", () => {
    const r = room();
    const bo = r.by('Bo');
    mock.timers.tick(59_500); // half a second left on Bo's clock
    r.lose('use-item', 'Ann');
    bo.e.playItem('item.plus15');
    assert.equal(bo.clockHeld, true);
    mock.timers.tick(500 + GRACE - 1);
    assert.equal(bo.clockHeld, true);
    mock.timers.tick(1);
    assert.equal(bo.clockHeld, false, 'its clock runs out, and the turn is handed in');
    assert.equal(bo.asking?.item, 'item.plus15', 'the ask goes on until its stage ends');
  });

  test('and lets go when the ask ends without an answer', () => {
    const r = room();
    const bo = r.by('Bo');
    r.lose('use-item', 'Ann');
    bo.e.playItem('item.mud', 'Cy');
    r.nextStage();
    bo.e.settleAsk();
    assert.equal(bo.asking, null);
    assert.equal(bo.clockHeld, false);
  });
});
