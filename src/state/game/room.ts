import { supabase, supabaseReady } from '../../lib/supabase';
import {
  createRoom,
  joinRoom,
  leaveRoomOnServer,
  removePlayerOnServer,
  roomState,
  type ClosedReason,
  type RoomMode,
} from '../../lib/rooms';
import { clearSession, saveName, saveSession, savePendingLeave, takePendingLeave } from '../../lib/session';
import { clearRoomNotifications, registerForPush } from '../../lib/push';
import { askConfirm, closeConfirm, confirmLeave } from '../../lib/confirm';
import { REQUEST_TIMEOUT_MS, withTimeout } from '../../lib/timeout';
import { showToast } from '../../components/Toast';
import { cleanName, cleanRoomCode, isRoomCode } from '../../lib/text';
import { isRoomScreen, leaveCost } from '../nav';
import { PROTOCOL, isGameOn, minPlayers } from '../rules';
import type { Engine, EngineFns } from './engine';
import { closedMessage } from './messages';
import type { EnterHow, EntryStatus } from './types';

// What going into a room (create: roomCode null, or join) can't do, before
// anything is asked of the server: no code, one that can't be a code, no
// name, or no server set up. Null when it can go ahead. Create and Join check
// it before asking anything else (src/state/useRoomEntry.ts), so a player
// isn't asked whether to leave their game for a way in that can't work.
export function entryProblem(roomCode: string | null, name: string): EntryStatus | null {
  const code = roomCode === null ? null : cleanRoomCode(roomCode);
  // The code first: on Join Game, a missing code is the thing to explain.
  if (code === '') return 'no_code';
  if (code !== null && !isRoomCode(code)) return 'bad_code';
  if (!cleanName(name)) return 'no_name';
  if (!supabaseReady) return 'no_keys';
  return null;
}

// ---- In and out of a room ----
export function installRoom(e: Engine) {
  const {
    roomRef,
    usernameRef,
    userIdRef,
    roundRef,
    phaseRef,
    syncedRef,
    versionsRef,
    dbPhaseRef,
    modeRef,
    pathRef,
    advanceTimerRef,
    snapTimerRef,
    judgeTimerRef,
    reopenTimerRef,
    heldRef,
    dueRef,
    rulesRef,
    outboxRef,
    channelRef,
    subscribedRef,
    membersRef,
    presenceRef,
    isKeeperRef,
    keeperRef,
    restoringRef,
    rosterRef,
    skipRef,
    gameNamesRef,
    chainsRef,
    scoresRef,
    pigOffUsedRef,
    setPhase,
    setUsername,
    setRoom,
    setStatus,
    setStatusDetail,
    setRoster,
    setRound,
    setMembersState,
    setPresentIds,
    setReadyIds,
    setGameNames,
    setAvatars,
    setChains,
    setScores,
    setPrev,
    setTurn,
    setJudgeWait,
    setRules,
    setResuming,
    setRoomMode,
  } = e;

  // Create a room (room = null), a party one or a two-player one (`mode`), or
  // join one by its code (its mode comes with it). `rejoin` only goes back to
  // a room this phone is still in (the home screen, at launch): if it isn't
  // any more, that's 'not_found' ('removed' if the host took this player out
  // of its lobby), never a fresh join of a new room that happens to have the
  // same code. Resolves to how it went; entryMessage says what to tell the
  // player.
  const enterRoom = async (roomCode: string | null, name: string, how: EnterHow = {}): Promise<EntryStatus> => {
    const problem = entryProblem(roomCode, name);
    if (problem) return problem;
    const user = cleanName(name);
    const code = roomCode === null ? null : cleanRoomCode(roomCode);
    if (code && code === roomRef.current) {
      // Already in it: back to wherever that game is.
      e.returnToRoom();
      return 'ok';
    }
    const res = code ? await joinRoom(code, user, how.rejoin) : await createRoom(user, how.mode);
    if (res.status !== 'ok') return res.status;
    if (roomRef.current) resetLocal(); // the server has already taken us out of the old room
    await connect(res.room, res.name, res.userId, res.mode);
    return 'ok';
  };

  const connect = async (code: string, user: string, userId: string, mode: RoomMode) => {
    usernameRef.current = user;
    userIdRef.current = userId;
    roomRef.current = code;
    modeRef.current = mode;
    setRoomMode(mode);
    roundRef.current = 0;
    phaseRef.current = 'lobby';
    syncedRef.current = false;
    setPhase('lobby');
    setUsername(user);
    setRoom(code);
    setStatus('connecting');
    setStatusDetail('');
    saveSession({ room: code, username: user });
    saveName(user); // the name box's next time (Create, Join), after this room is long gone
    versionsRef.current.set(userId, PROTOCOL);
    // In the room on screen: its notification is out of date.
    clearRoomNotifications();
    // Joining or creating a room already took the server out of every other
    // one, so a Leave game still waiting to be sent has nothing left to do
    // (and sent later, it would take the player out of this room if it's the
    // same one they've come back to).
    takePendingLeave();

    // Who's in the room, before the channel opens, so the host shows at once
    // and the first presence sync can already tell who keeps the clock.
    const st = await roomState(code);
    if (roomRef.current !== code) return;
    if (st.status === 'ok') {
      dbPhaseRef.current = st.phase;
      e.setMembers(st.members, false);
    }

    // The channel is members-only (supabase/rooms.sql), so it needs the
    // guest's token before it's opened. If that hasn't come within the time
    // limit (renewing it can hang on a bad connection: lib/timeout.ts), the
    // channel goes ahead with the token the connection already has:
    // supabase-js hands it every new one as it comes.
    await withTimeout(supabase.realtime.setAuth().catch(() => {}), REQUEST_TIMEOUT_MS, undefined);
    if (roomRef.current !== code) return;
    e.openChannel(code, userId);

    // The lobby goes right over home (Create or Join go, and whatever Join
    // was opened over), so Back from it goes home, still in the room. A game
    // already on (coming back to it
    // after the app closed) shows the waiting screen until the room's answer
    // brings this phone to the game's own screen (applyState): not the lobby
    // first, and then the game.
    e.go(dbPhaseRef.current === 'playing' ? '/waiting' : '/lobby', true);
    // The first lobby is where the phone asks to send notifications.
    registerForPush(true);
  };

  // Forget the room on this phone (the server is told separately, or already knows).
  const resetLocal = () => {
    // "Leave?" has no room left to ask about. (Elsewhere, the question is a solo
    // game's own, which carries on.)
    if (isRoomScreen(pathRef.current)) closeConfirm();
    e.clearClock();
    e.stopAsking();
    e.forgetAnswers();
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
    snapTimerRef.current = null;
    if (judgeTimerRef.current) clearTimeout(judgeTimerRef.current);
    judgeTimerRef.current = null;
    if (reopenTimerRef.current) clearTimeout(reopenTimerRef.current);
    reopenTimerRef.current = null;
    e.forgetTurns();
    e.forgetDocks();
    e.forgetPlays();
    e.allowItems(false);
    heldRef.current = null;
    dueRef.current = { key: '', since: 0, acted: 0 };
    versionsRef.current = new Map();
    rulesRef.current = 1;
    outboxRef.current = [];
    clearSession();
    const channel = channelRef.current;
    channelRef.current = null;
    subscribedRef.current = false;
    if (channel) supabase.removeChannel(channel);
    roomRef.current = '';
    modeRef.current = 'party';
    setRoomMode('party');
    membersRef.current = [];
    presenceRef.current = [];
    isKeeperRef.current = false;
    keeperRef.current = '';
    syncedRef.current = false;
    restoringRef.current = false;
    dbPhaseRef.current = 'lobby';
    phaseRef.current = 'lobby';
    rosterRef.current = [];
    setRoster([]);
    skipRef.current = new Set();
    gameNamesRef.current = new Set();
    chainsRef.current = [];
    scoresRef.current = {};
    roundRef.current = 0;
    setRound(0);
    setPhase('lobby');
    setMembersState([]);
    setPresentIds([]);
    setReadyIds([]);
    setGameNames([]);
    setAvatars({});
    setRoom('');
    setChains([]);
    setScores({});
    setPrev(null);
    setTurn(null);
    setJudgeWait('');
    e.setPigOffBoth(null);
    pigOffUsedRef.current = [];
    setRules(1);
    setResuming(false);
  };

  // Leave game: the only way out of a room, short of it closing. Back to the
  // home screen.
  const leaveRoom = () => {
    const code = roomRef.current;
    if (code) {
      leaveRoomOnServer(code).then((ok) => {
        if (!ok) savePendingLeave(code); // offline: told the next time the app opens
      });
    }
    resetLocal();
    e.goHome();
  };
  // Whether the room's game is on, by this phone or by the server: a phone
  // back in a game is in the lobby until it catches up, but the server won't
  // let it rejoin.
  const gameOn = () => isGameOn(phaseRef.current) || dbPhaseRef.current === 'playing';
  // What leaving costs, for the question that asks (../nav leaveCost). If too
  // few would be left to play on without this player, the game ends for
  // everyone (rooms.sql leave_room_as), and the question says so.
  const leaveLine = () => leaveCost(gameOn(), gameOn() && e.orderedNames().length - 1 < minPlayers(modeRef.current));

  // Leave game, and Back during a game, ask first. The game carries on behind
  // the question: it has other players waiting on it.
  const askToLeave = () => confirmLeave(leaveLine(), leaveRoom);

  // Going into another room (a room link opened Join over this room's game, or
  // Create) takes the player out of this one: the server does it as they get
  // in (rooms.sql join_room, create_room). Out of a game that's on, that costs
  // the others, and can end it for them, so it asks first, as Leave game
  // does. From the lobby or the scoreboard, or back into this same room, it
  // just goes ahead.
  const askToSwitch = (roomCode: string | null, then: () => void) => {
    const current = roomRef.current;
    const code = roomCode === null ? null : cleanRoomCode(roomCode);
    if (!current || code === current || !gameOn()) return then();
    confirmLeave(leaveLine(), then);
  };

  // The host takes a player who's away out of the lobby (rooms.sql
  // remove_player): someone who joined and went off, or the seat a player left
  // behind when they came back on another phone or browser, which holds their
  // name. Asks first. Every phone's list changes when the server says so (the
  // channel's 'members'); this one's at once, too.
  const askToRemove = (name: string) => {
    const code = roomRef.current;
    const member = membersRef.current.find((m) => m.name === name && m.leftAt == null);
    if (!code || !member) return;
    askConfirm({
      title: `Remove ${name}?`,
      lines: [`${name} is away. They can join again with the room code.`],
      cancel: 'Cancel',
      confirm: 'Remove',
      onConfirm: async () => {
        if (await removePlayerOnServer(code, member.id)) e.refreshMembers();
        else showToast(`Couldn't remove ${name}. Check your connection and try again.`, 3500);
      },
    });
  };

  // The room closed under us (idle too long, or too few players left in its
  // game to play on), or the host took this player out of its lobby: back to
  // the home screen, from the room's screens (a player looking around
  // elsewhere stays there), saying why.
  const closeLocally = (reason: ClosedReason) => {
    const code = roomRef.current;
    if (!code) return;
    const message = closedMessage(code, reason, gameOn()); // before resetLocal forgets the game
    resetLocal();
    e.goHome();
    showToast(message, 5000);
  };

  Object.assign(e, {
    enterRoom,
    resetLocal,
    leaveRoom,
    askToLeave,
    askToSwitch,
    askToRemove,
    closeLocally,
  } satisfies Partial<EngineFns>);
}
