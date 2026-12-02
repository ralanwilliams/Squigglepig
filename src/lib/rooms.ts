import { currentUserId, signIn, supabase } from './supabase';
import { REQUEST_TIMEOUT_MS, abortAfter, withTimeout } from './timeout';

// The server's side of a room (supabase/rooms.sql): who is in it, whether a
// game is on, and the host's snapshot of that game. The game itself still runs
// over the room's live channel (src/state/game/channel.ts); these calls are
// the parts that have to outlast a closed app.

// How long a room may go without anyone doing anything in it before the
// server closes it, in minutes: in a game, and outside one (the lobby, and
// the scoreboard after a game), where players are still arriving. A host who
// sends the invites and then puts their phone down mustn't lose the room
// before the others get there. (idle_minutes in supabase/rooms.sql says the
// same.)
export const IDLE_MINUTES = { game: 10, lobby: 30 } as const;

export type Member = {
  id: string; // the player's user id
  name: string;
  joinedAt: number; // epoch ms
  leftAt: number | null; // set when they tapped Leave game during a game
};

export type RoomPhase = 'lobby' | 'playing';

// What a room is for, chosen by whoever creates it (app/create.tsx) and kept
// by the server (rooms.mode): a party game (3 to 12 players) or a two-player
// game (exactly 2). A room keeps its mode for good; joining takes it from the
// room. (src/state/rules.ts has the rules that go with each.)
export type RoomMode = 'party' | 'two';
export const asRoomMode = (v: unknown): RoomMode => (v === 'two' ? 'two' : 'party');

// How going into a room went. 'removed': coming back to a room (rejoin) that
// is still open, but whose host took this player out of its lobby
// (removePlayerOnServer); they can join it again.
export type Entry =
  | { status: 'ok'; room: string; name: string; userId: string; mode: RoomMode }
  | { status: 'not_found' | 'in_progress' | 'room_full' | 'name_taken' | 'bad_name' | 'removed' | 'offline' };

// Why a room closed, or this phone isn't in it any more: nobody did anything
// in it for its IDLE_MINUTES, too few players were left in its game to play
// on (supabase/rooms.sql close_room), or the host took this player out of its
// lobby (remove_player).
export type ClosedReason = 'idle' | 'players' | 'removed';

export type RoomState =
  | { status: 'ok'; phase: RoomPhase; mode: RoomMode; members: Member[]; snapshot: any }
  | { status: 'closed'; reason: ClosedReason }
  | { status: 'offline' };

// How a call is made. `timeoutMs`: give up after that long (./timeout.ts),
// like a call that couldn't reach the server.
type CallOptions = { timeoutMs?: number };
// For the calls that get a player into a room, where someone is waiting on a
// button. Not for the ones that bring a game's snapshot, which can be
// megabytes, or that nobody is waiting on.
const WAITED_ON: CallOptions = { timeoutMs: REQUEST_TIMEOUT_MS };

// Calls one of the room functions as the signed-in guest. Null when it can't
// reach the server (in time, with `timeoutMs`), or the call fails.
//
// Three problems get one more try. An expired token (a phone that slept
// through its refresh) is refreshed. A guest the server no longer has at all
// (tidied away after months unused, or a reset project: the insert's
// reference to the user fails, 23503) signs in as a new guest. A call that
// went out without the guest's token ('not signed in': its sign-in was being
// renewed, or was turned down and dropped) goes again as whoever is signed in
// now, a new guest only if none is (signIn). Nothing else makes a new guest:
// a new guest isn't in any of the old one's rooms.
async function call<T>(
  fn: string,
  args: Record<string, unknown>,
  { timeoutMs }: CallOptions = {}
): Promise<{ data: T; userId: string } | null> {
  // Each step within the time limit, if there is one: a sign-in that hasn't
  // come back counts as offline, and a request still out is called off.
  const waitFor = <R, F>(step: Promise<R>, fallback: F): Promise<R | F> =>
    timeoutMs ? withTimeout(step, timeoutMs, fallback) : step;
  const send = async () => {
    const request = supabase.rpc(fn, args);
    if (!timeoutMs) return await request;
    const limit = abortAfter(timeoutMs);
    try {
      return await request.abortSignal(limit.signal);
    } finally {
      limit.clear();
    }
  };

  let userId = await waitFor(signIn(), null);
  if (!userId) return null;
  let { data, error } = await send();
  if (error && /jwt expired/i.test(error.message)) {
    await waitFor(supabase.auth.refreshSession().catch(() => {}), undefined);
    ({ data, error } = await send());
  } else if (error && (error.code === '23503' || /not signed in/i.test(error.message))) {
    const serverForgotGuest = error.code === '23503'; // a new guest; otherwise whoever is signed in now
    userId = await waitFor(signIn(serverForgotGuest), null);
    if (!userId) return null;
    ({ data, error } = await send());
  }
  if (error) {
    console.warn(`[rooms] ${fn} failed:`, error.message);
    return null;
  }
  return { data: data as T, userId };
}

const entry = (res: { data: any; userId: string } | null): Entry =>
  !res
    ? { status: 'offline' }
    : res.data?.status === 'ok'
      ? { status: 'ok', room: res.data.room, name: res.data.name, userId: res.userId, mode: asRoomMode(res.data.mode) }
      : { status: res.data?.status ?? 'offline' };

export async function createRoom(name: string, mode: RoomMode = 'party'): Promise<Entry> {
  return entry(await call('create_room', { p_name: name, p_mode: mode }, WAITED_ON));
}

// Join a room, or come back to one you're already in. With `rejoin`, only
// the latter: a room you aren't in is 'not_found', or 'removed' if its host
// took you out of its lobby.
export async function joinRoom(code: string, name: string, rejoin = false): Promise<Entry> {
  return entry(await call('join_room', { p_code: code, p_name: name, p_rejoin: rejoin }, WAITED_ON));
}

export async function leaveRoomOnServer(code: string): Promise<boolean> {
  return !!(await call('leave_room', { p_code: code }));
}

// The host takes a player out of the lobby (supabase/rooms.sql
// remove_player). False if that didn't happen: offline, or not allowed any
// more (the game has started, say).
export async function removePlayerOnServer(code: string, userId: string): Promise<boolean> {
  const res = await call<boolean>('remove_player', { p_code: code, p_user: userId });
  return res?.data === true;
}

// With the game's snapshot (which can be megabytes) it takes as long as it
// takes; without it, it's part of getting into the room (connect), so it has
// the time limit.
export async function roomState(code: string, withSnapshot = false): Promise<RoomState> {
  const res = await call<any>('room_state', { p_code: code, p_snapshot: withSnapshot }, withSnapshot ? {} : WAITED_ON);
  if (!res) return { status: 'offline' };
  if (res.data?.status !== 'ok') return { status: 'closed', reason: asClosedReason(res.data?.reason) };
  return {
    status: 'ok',
    phase: res.data.phase === 'playing' ? 'playing' : 'lobby',
    mode: asRoomMode(res.data.mode),
    members: (res.data.members ?? []).map((m: any) => ({
      id: String(m.id),
      name: String(m.name),
      joinedAt: Number(m.joinedAt) || 0,
      leftAt: m.leftAt == null ? null : Number(m.leftAt),
    })),
    snapshot: res.data.snapshot ?? null,
  };
}

export const asClosedReason = (v: unknown): ClosedReason => (v === 'players' || v === 'removed' ? v : 'idle');

// The app went off screen: the player is away until they're back (touchRoom).
// When everyone in a game is, the server tells them it's paused.
export function stepAway(code: string): Promise<unknown> {
  return code ? call('step_away', { p_code: code }) : Promise.resolve();
}

// Something a person did in the room (or coming back to it): it isn't idle,
// and they're not away. Bursts are thinned to one call a minute per room (the
// server only needs to know it's well inside IDLE_MINUTES); `now` skips the
// wait, for coming back to the app.
const lastTouch: Record<string, number> = {};
export function touchRoom(code: string, now = false) {
  if (!code) return;
  const t = Date.now();
  if (!now && t - (lastTouch[code] ?? 0) < 60_000) return;
  lastTouch[code] = t;
  call('touch_room', { p_code: code });
}

export async function startGameOnServer(code: string): Promise<boolean> {
  const res = await call<boolean>('start_game', { p_code: code });
  return res?.data === true;
}

export function endGameOnServer(code: string) {
  call('end_game', { p_code: code });
}

export function saveSnapshot(code: string, state: unknown) {
  call('save_snapshot', { p_code: code, p_state: state });
}

// Notify away players (by user id) that the game started, a new round wants
// their prompt, it's their turn, their chain is up for judging, or the game
// is over. (A server whose rooms.sql is older than a kind ignores it.)
export type Nudge = 'start' | 'prompt' | 'draw' | 'guess' | 'judge' | 'over';
export function nudge(code: string, kind: Nudge, users: string[]) {
  if (users.length) call('nudge', { p_code: code, p_kind: kind, p_users: users });
}

// Deleting one (null) needs no guest: a phone that never signed in has no
// token on the server, so it isn't signed in just to say so.
export async function setPushToken(token: string | null): Promise<boolean> {
  if (token === null && !(await currentUserId())) return true;
  return !!(await call('set_push_token', { p_token: token }));
}
