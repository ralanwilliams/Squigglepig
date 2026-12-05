import type { Avatar } from '../../avatar/avatar';
import type { Entry, RoomMode } from '../../lib/rooms';
import type { Cell, Chain, Phase, Prev, Rules } from '../rules';
import type { PigOff } from '../wire';
import type { Ask, Play } from '../../items/plays';
import type { Heard } from '../../items/effects';
import type { Refusal, StageNow } from '../../items/rules';

export type ConnStatus = 'connecting' | 'connected' | 'error';

// One player's turn: the chain they add to at a stage of a round. A screen
// keeps the turn it was opened for, so what it hands in lands there even if
// the game has moved on meanwhile (submitCell).
export type Turn = { round: number; stage: number; chain: number };
export const turnKey = (t: Turn) => `${t.round}:${t.chain}:${t.stage}`;
export const sameTurn = (a: Turn | null, b: Turn | null) =>
  !!a && !!b && a.round === b.round && a.stage === b.stage && a.chain === b.chain;
// A turn this player handed in: whether it has come back from the channel,
// and how many times it has been sent (turns.ts handIn).
export type Handed = Turn & { cell: Cell; echoed: boolean; tries: number };

// An ask to use an item that the keeper (or this phone, first) turned away,
// and why (src/items/rules.ts), for the screen to say so.
export type Refused = { ask: Ask; why: Refusal };

// How enterRoom went, and what to tell the player when it didn't (messages.ts
// entryMessage).
export type EntryStatus = Entry['status'] | 'no_keys' | 'no_name' | 'no_code' | 'bad_code';
// How enterRoom goes in: `rejoin`, only back to a room this phone is still in
// (the home screen, at launch); `mode`, the kind of room to create (Create).
export type EnterHow = { rejoin?: boolean; mode?: RoomMode };

// What the screens see (useGame).
export type Game = {
  username: string;
  room: string;
  // What the room is for: a party game, or two players (../rules minPlayers,
  // and the two-player game: Two player there).
  mode: RoomMode;
  // The host (../rules roomHost): the player in the room longest, away or not.
  // It moves only when they tap Leave game.
  host: string;
  // Whether this player can start the game from the lobby: the host, or,
  // while the host is away, anyone here.
  canStart: boolean;
  // Players whose app is too old to play this one's game (../rules
  // outdatedPlayers): while there are any, no game can start.
  outdated: string[];
  // Everyone in the room, oldest first, whether or not they have the app
  // open (players[0] is the longest in). `away` is the ones who don't.
  players: string[];
  // This round's players, in turn order: roster[c] owns chain c (writes its
  // prompt, judges it). Fixed at the round's start.
  roster: string[];
  away: string[];
  // Played in this game but tapped Leave game: still on the scoreboard.
  departed: string[];
  // Each player's pig as they've dressed it (src/avatar), from their presence.
  // Kept for players who have since left, so a winner who drops out before
  // the scoreboard still shows dressed.
  avatars: Record<string, Avatar>;
  status: ConnStatus;
  statusDetail: string;
  // Round state
  phase: Phase;
  stage: number;
  prev: Prev | null; // what to respond to this stage
  chains: Chain[];
  scores: Record<string, number>;
  target: number;
  leader: string;
  revealIndex: number;
  revealStep: number;
  rulings: Record<number, boolean>;
  judge: string;
  isJudge: boolean;
  // The chain's owner, while the reveal waits for them to come back and
  // judge it (JUDGE_WAIT); '' otherwise.
  judgeWait: string;
  // The game's scoring rules (../rules), and under the per-round rule who has
  // lost this round's point and at which turn (`chain:cell`), for the reveal.
  rules: Rules;
  dockedAt: Record<string, string>;
  // The round number, from 0.
  round: number;
  // This player's turn this stage (null between turns, or watching), and when
  // its clock runs out (epoch ms, this phone's time): the stage's, moved by
  // the time items played on them (`turnTime`, seconds: + gained, − lost).
  // Between turns, or watching, when the stage runs out.
  turn: Turn | null;
  turnEndsAt: number;
  turnTime: number;
  // When the stage runs out: once the last player still at their turn has
  // run out of time, its own end moved as far as their clock has (`stageTime`,
  // seconds). What a player whose turn is in counts down to: the waiting
  // screen, and the prompts screen once their prompt is in.
  stageEndsAt: number;
  stageTime: number;
  // Who in the round is still writing, drawing or guessing this stage, oldest first,
  // this player aside (../rules stillToGo): the waiting screen lists them,
  // with the time until the last of them runs out (stageEndsAt).
  stillWorking: string[];
  // Back from a trip out of the app and still catching up: a game screen's
  // clock doesn't run out until it has (Countdown `hold`), since its deadline
  // may be about to move.
  resuming: boolean;
  // A game screen's clock doesn't run out while this is so (Countdown
  // `hold`): the phone is `resuming`, or an item this player asked to use is
  // still on its way (`asking`), so one asked for in the last second isn't
  // used up after the turn has been handed in. Either may move the screen's
  // deadline. An ask holds it no longer than the keeper waits on a
  // last-second turn (HOST_GRACE past the player's deadline): the turn is
  // handed in then, answer or not, so it still counts.
  holdClock: boolean;
  // In-game items (src/items): whether this game has them (every player's app
  // knows them: ../rules gameHasItems); the items used this round, as the
  // keeper allowed them; this player's ask to use one, while it's on its way;
  // and the last ask turned away, with why.
  itemsOn: boolean;
  plays: Play[];
  // The round's plays as this phone heard them happen, and when (its clock):
  // what the screens show the effects of, as they land (src/items/effects.ts).
  // Not those it only learned of catching up: their moment has passed.
  heard: Heard[];
  asking: Ask | null;
  refused: Refused | null;
  // The stage as this phone has it, for the item rules (src/items/rules.ts):
  // what the tray works out which items and players it offers from, the
  // same as an ask is checked against. Read it as the screen draws.
  itemStage: () => StageNow;
  // Actions
  enterRoom: (room: string | null, username: string, how?: EnterHow) => Promise<EntryStatus>;
  // Back to the room's screen from elsewhere in the app (Home's Back to room).
  returnToRoom: () => void;
  askToLeave: () => void; // Leave game: "Are you sure?", then out of the room
  // Going into another room (Create, Join: `room`, null for a new one) takes
  // the player out of this one. Out of a game that's on, that asks first, as
  // Leave game does; then `then` goes ahead.
  askToSwitch: (room: string | null, then: () => void) => void;
  // The host takes a player who's away out of the lobby: "Are you sure?" first.
  askToRemove: (name: string) => void;
  startGame: (target: number) => void;
  submitCell: (data: string, forTurn?: Turn | null, closing?: boolean) => void;
  passTurn: (forTurn?: Turn | null) => void;
  // Ask to use an item this player holds (its id), thrown `at` another player
  // for one aimed at one player. It's used up once the keeper allows it
  // (./items.ts).
  playItem: (item: string, at?: string) => void;
  vote: (correct: boolean) => void;
  // The Pig Off on now (../rules), or null; when its attempt started on this
  // phone's clock (its screen works out from this where it is: the
  // announcement, the drawing shown, the drawing time, the results); and
  // handing in this player's drawing from memory.
  pigOff: PigOff | null;
  stageStart: number;
  submitPigOff: (strokes: string[]) => void;
  // Dev builds only (undefined otherwise): from the lobby, straight into a
  // Pig Off between this player and `name` (devTieWith).
  devTieWith?: (name: string) => void;
  // Dev builds only (undefined otherwise), for the test players in src/dev:
  // act as if the app went to the background ('background') or came back
  // ('active'), leave the room at once, without "Are you sure?", and send
  // and hear messages between the room's dev tools (./channel.ts).
  dev?: DevControls;
};

export type DevControls = {
  setAppState: (state: 'background' | 'active') => void;
  leaveNow: () => void;
  tell: (payload: object) => void;
  listen: (listener: (payload: Record<string, unknown>) => void) => () => void;
};
