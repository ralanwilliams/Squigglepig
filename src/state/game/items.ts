import { addPlay, askOutcome, mergePlays, newReq, type Ask, type Play } from '../../items/plays';
import type { Heard } from '../../items/effects';
import { answer, type Refusal, type StageNow } from '../../items/rules';
import { HOST_GRACE } from '../../lib/timers';
import { ITEM_RETRY_MS } from './constants';
import type { Engine, EngineFns } from './engine';
import { turnKey } from './types';

// ---- In-game items: asking to use one, and the keeper's answer ----
// A player asks to use an item (playItem), after checking it against this
// phone's own copy of the game, so an ask the keeper would turn away isn't
// sent. The keeper answers from the same rules (src/items/rules.ts): a yes
// goes to everyone ('item'), and every phone keeps it with the round's
// plays; a no goes back to the player ('item-refused').
//
// The item is used up on the player's phone only once it hears the yes, so a
// message lost on the way never costs one. With no answer, the ask goes again
// every ITEM_RETRY_MS while its stage lasts, and the keeper answers an ask it
// has already allowed with the same play. If the stage ends without a yes,
// the player keeps the item.
//
// While the ask is on its way, the player's screen holds its clock (the
// Game's holdClock), so an item asked for in the last second isn't used up
// after the turn has been handed in, and a +time gets its time.
export function installItems(e: Engine) {
  const {
    itemsOnRef,
    playsRef,
    heardRef,
    askRef,
    deadlinesRef,
    inventoryRef,
    usernameRef,
    roomRef,
    awakeRef,
    syncedRef,
    isKeeperRef,
    phaseRef,
    roundRef,
    stageRef,
    rosterRef,
    chainsRef,
    skipRef,
    setItemsOn,
    setPlays,
    setHeard,
    setAsking,
    setAskHold,
    setRefused,
  } = e;

  // The stage being played, as this phone has it, for the rules: what an
  // ask is checked against here and by the keeper, and what the tray shows
  // from (src/items/tray.ts).
  const stageNow = (): StageNow => ({
    items: itemsOnRef.current,
    phase: phaseRef.current,
    round: roundRef.current,
    stage: stageRef.current,
    roster: rosterRef.current,
    chains: chainsRef.current,
    skip: skipRef.current,
    here: e.presentNames(),
    plays: playsRef.current,
    endsAt: e.stageEnd(),
    now: Date.now(),
  });

  // Whether this game has items, as whoever started it said (rounds.ts
  // onToPrompts), or as the game caught up from has it (sync.ts applyState).
  const allowItems = (on: boolean) => {
    itemsOnRef.current = on;
    setItemsOn(on);
  };

  const setPlaysBoth = (plays: Play[]) => {
    playsRef.current = plays;
    setPlays(plays);
  };

  const setHeardBoth = (heard: Heard[]) => {
    heardRef.current = heard;
    setHeard(heard);
  };

  // ---- This player's ask ----
  // Hold the screen's clock while the ask is on its way, but no longer than
  // the keeper waits on a last-second turn (HOST_GRACE past this player's
  // deadline, as clock.ts noted it): a turn handed in after that would be
  // missed (../rules isLate), so it's handed in then, answer or not.
  const holdFor = () => {
    const turn = e.currentTurn();
    const deadline = turn ? (deadlinesRef.current.get(turnKey(turn)) ?? 0) : 0;
    setAskHold(true);
    return setTimeout(() => setAskHold(false), Math.max(0, deadline + HOST_GRACE * 1000 - Date.now()));
  };

  // Done with the ask: the item used up if it was allowed.
  const endAsk = (allowed: boolean) => {
    const asked = askRef.current;
    if (!asked) return;
    if (asked.timer) clearTimeout(asked.timer);
    if (asked.hold) clearTimeout(asked.hold);
    askRef.current = null;
    setAsking(null);
    setAskHold(false);
    if (allowed) inventoryRef.current.spend(asked.ask.item);
  };

  // The ask, checked against the plays this phone has and where its game is
  // (src/items/plays.ts askOutcome): ended once it's allowed or has lapsed.
  // Whenever a play comes in, and as each stage begins (clock.ts beginStage),
  // so an ask from a stage that's over never holds up the next one's.
  const settleAsk = () => {
    const asked = askRef.current;
    if (!asked) return;
    const at = { phase: phaseRef.current, round: roundRef.current, stage: stageRef.current };
    const outcome = askOutcome(asked.ask, playsRef.current, at);
    if (outcome !== 'waiting') endAsk(outcome === 'allowed');
  };

  // Send the ask, and again every ITEM_RETRY_MS until it's settled.
  const sendAsk = () => {
    const asked = askRef.current;
    if (!asked) return;
    e.send('use-item', asked.ask);
    asked.timer = setTimeout(() => {
      asked.timer = null;
      settleAsk();
      if (askRef.current === asked) sendAsk();
    }, ITEM_RETRY_MS);
  };

  // Ask to use `item` (thrown `at` a player, for one aimed at one player).
  // One ask at a time, only while caught up, and only for an item this
  // player holds. One this phone can already tell the keeper would turn away
  // is turned away here.
  const playItem = (item: string, at = '') => {
    if (askRef.current || !roomRef.current || !awakeRef.current || !syncedRef.current) return;
    if (inventoryRef.current.count(item) < 1) return;
    const ask: Ask = { req: newReq(), by: usernameRef.current, item, at, round: roundRef.current, stage: stageRef.current };
    const first = answer(stageNow(), ask);
    if ('why' in first) {
      setRefused({ ask, why: first.why });
      return;
    }
    setRefused(null);
    askRef.current = { ask, timer: null, hold: holdFor() };
    setAsking(ask);
    sendAsk();
  };

  // ---- Broadcast handlers (fire on every client, including the sender) ----
  // An ask: the keeper answers it, everyone else leaves it.
  const onAsk = (ask: Ask) => {
    if (!isKeeperRef.current || !syncedRef.current) return;
    const reply = answer(stageNow(), ask);
    if ('play' in reply) e.send('item', reply.play);
    else e.send('item-refused', { to: ask.by, req: ask.req, why: reply.why });
  };

  // A play the keeper allowed: every phone keeps it with the round's (one
  // heard twice is kept once), and when it heard it, for the screens to show
  // what it does (src/items/effects.ts); moves the clocks it moved (clock.ts
  // retime); and the player who asked uses the item up.
  const onPlay = (play: Play) => {
    const plays = addPlay(playsRef.current, play);
    if (plays) {
      setPlaysBoth(plays);
      setHeardBoth([...heardRef.current, { play, at: Date.now() }]);
      e.retime();
      e.changed();
    }
    settleAsk();
  };

  // An ask turned away: only for the player who made it, and only while
  // it's still on its way (an ask sent twice is answered twice).
  const onRefused = (to: string, req: string, why: Refusal) => {
    const asked = askRef.current;
    if (to !== usernameRef.current || !asked || asked.ask.req !== req) return;
    endAsk(false);
    setRefused({ ask: asked.ask, why });
  };

  // ---- The round's plays ----
  // A new round, game or room starts with none. An ask still on its way has
  // had no yes (hearing one ends it: onPlay, takePlays), so the item is kept.
  const forgetPlays = () => {
    endAsk(false);
    setPlaysBoth([]);
    setHeardBoth([]);
    setRefused(null);
  };

  // The plays of a game caught up from (sync.ts applyState), with this
  // phone's kept where it's the same round; then the ask is settled, in case
  // its yes is among them. None of them is heard: their moment has passed
  // (src/items/effects.ts).
  const takePlays = (incoming: Play[], sameRound: boolean) => {
    setPlaysBoth(sameRound ? mergePlays(playsRef.current, incoming) : incoming);
    if (!sameRound) setHeardBoth([]);
    settleAsk();
  };

  Object.assign(e, {
    allowItems,
    forgetPlays,
    takePlays,
    settleAsk,
    itemStage: stageNow,
    playItem,
    onAsk,
    onPlay,
    onRefused,
  } satisfies Partial<EngineFns>);
}
