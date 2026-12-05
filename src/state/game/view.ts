import type { Member, RoomMode } from '../../lib/rooms';
import type { Play } from '../../items/plays';
import { lastTime, timeFor } from '../../items/time';
import {
  chainOwner,
  effectiveLeader,
  isTurnPhase,
  outdatedPlayers,
  roomHost,
  stillToGo,
  type Chain,
  type Phase,
} from '../rules';
import type { ConnStatus } from './types';

// What the screens see that's worked out from the game rather than kept:
// who's here and who's away, the host, who judges, how far time items have
// moved the clocks. Pure, so it's tested on its own (tests/game-view.test.ts).
export type ViewInput = {
  username: string;
  members: Member[];
  presentIds: string[];
  readyIds: string[]; // present and caught up: who can judge
  status: ConnStatus;
  gameNames: string[];
  phase: Phase;
  round: number;
  stage: number;
  chains: Chain[];
  plays: readonly Play[]; // the in-game items used this round
  revealIndex: number;
  judgeWait: string;
  roster: string[]; // this round's
  skip: Set<string>; // out of this round's rotation
  versions: Map<string, number>; // which scoring rules each phone knows
  leader: string; // this round's leader
  mode?: RoomMode; // what the room is for (a party game when not said): whose app is too old goes by it
};

export type View = {
  players: string[];
  away: string[];
  departed: string[];
  stillWorking: string[];
  turnTime: number;
  stageTime: number;
  host: string;
  canStart: boolean;
  outdated: string[];
  leader: string;
  judge: string;
  isJudge: boolean;
};

// The roster rows a list with room for `room` of them shows, in roster order
// (oldest first); the rest go under "+N more". Players named in `first` get
// the rows before anyone else, as many as fit: the lobby gives the host
// themselves and the players who are away, so Remove is never out of reach.
export function rosterRows(players: string[], room: number, first: string[] = []): string[] {
  const keep = new Set<string>();
  for (const p of [...first, ...players]) {
    if (keep.size >= room) break;
    if (players.includes(p)) keep.add(p);
  }
  return players.filter((p) => keep.has(p));
}

export function deriveView(v: ViewInput): View {
  const here = new Set(v.presentIds);
  const active = v.members.filter((m) => m.leftAt == null);
  const players = active.map((m) => m.name);
  const present = active.filter((m) => here.has(m.id)).map((m) => m.name);
  // Nobody is away until presence has reported at least once (this phone is
  // always in it), or the whole room would flash AWAY on the way in.
  const away =
    v.status === 'connected' && v.presentIds.length ? active.filter((m) => !here.has(m.id)).map((m) => m.name) : [];
  const departed = v.members.length ? v.gameNames.filter((n) => !players.includes(n)) : [];
  // Who's still at this stage's turn (`chains` moves as each turn comes in).
  const turnStage = isTurnPhase(v.phase);
  const stillWorking = turnStage ? stillToGo(v.roster, v.chains, v.stage, v.skip, v.username) : [];
  // The seconds time items have moved this player's clock this stage, and
  // the stage's end (src/items/time.ts): the same as ./clock.ts works its
  // deadlines out from.
  const turnTime = turnStage ? timeFor(v.plays, v.round, v.stage, v.username) : 0;
  const stageTime = turnStage ? lastTime(v.plays, v.round, v.stage, stillToGo(v.roster, v.chains, v.stage, v.skip)) : 0;

  // The host is the longest in, away or not; while they're away, anyone here
  // can start the game.
  const host = roomHost(v.members);
  const isHost = v.username !== '' && v.username === host;
  const canStart = isHost || (present.includes(v.username) && !present.includes(host));
  // Read with presence, which every version change comes in on (presentIds).
  const outdated = outdatedPlayers(v.members, v.versions, v.mode);

  // The round leader judges the reveal, but if they don't have the app open
  // the role falls to the first one here (the longest in) so it never stalls.
  const leader = effectiveLeader(v.leader, present);
  // Only a phone that's here AND caught up can judge (../rules readyNames):
  // one just back on screen gets the judging once it has caught up.
  const readySet = new Set(v.readyIds);
  const ready = active.filter((m) => readySet.has(m.id)).map((m) => m.name);
  const judge = (() => {
    const owner = chainOwner(v.chains[v.revealIndex]);
    if (owner && ready.includes(owner)) return owner;
    if (v.judgeWait) return ''; // waiting for the owner to come back
    return effectiveLeader(v.leader, ready);
  })();
  return {
    players,
    away,
    departed,
    stillWorking,
    turnTime,
    stageTime,
    host,
    canStart,
    outdated,
    leader,
    judge,
    isJudge: v.username !== '' && v.username === judge,
  };
}
