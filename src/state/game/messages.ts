import { IDLE_MINUTES, type ClosedReason } from '../../lib/rooms';
import { NAME_MAX, ROOM_CODE_LENGTH } from '../../lib/text';
import { MAX_PLAYERS } from '../rules';
import type { EntryStatus } from './types';

// What to tell the player when enterRoom didn't go through. The room code
// messages also say where a code comes from: someone who opens Join Game
// first (an app reviewer, say) can take the code box for a login, when all it
// wants is the code from whoever tapped Create Game.
const CODE_HELP = 'Get it from the player who created the room, or go back and tap Create Game to start your own.';

// The host took this player out of the room's lobby while they were away
// (rooms.sql remove_player). The room is still open, so they can come back.
const removedMessage = (code: string) =>
  `The host took you out of ${code ? `room ${code}` : 'the room'} while you were away. You can join it again from Join Game.`;

export function entryMessage(status: EntryStatus, code = ''): string {
  switch (status) {
    case 'ok':
      return '';
    case 'no_name':
      return 'Type a player name first.';
    case 'no_code':
      return `You need a room code to join a game. ${CODE_HELP}`;
    case 'bad_code':
      return `Room codes are ${ROOM_CODE_LENGTH} letters and numbers. ${CODE_HELP}`;
    case 'bad_name':
      return `Names can be up to ${NAME_MAX} characters.`;
    // A typed code says both things it can mean: a room that has closed
    // looks the same as a mistyped code to the server.
    case 'not_found':
      return code
        ? `Room ${code} isn't open: it may have closed, or the code may be wrong. Check with the player who created it, or go back and tap Create Game to start your own.`
        : 'That room has closed.';
    case 'in_progress':
      return 'That game has already started. Try again when it ends.';
    case 'room_full':
      return `That room is full: it has the most players a room can hold (${MAX_PLAYERS}). Try again if someone leaves, or go back and tap Create Game to start your own.`;
    // Often the player themselves: the seat they left on another phone or
    // browser, which the host can take out (app/lobby.tsx, Remove).
    case 'name_taken':
      return "Someone in that room already has that name. If that's you on another phone or browser, ask the host to remove the old one, or pick another name.";
    case 'removed':
      return removedMessage(code);
    case 'no_keys':
      return '⚠ Supabase keys not loaded — check .env, then: npx expo start -c';
    default:
      return 'Couldn’t reach the game server. Check your connection and try again.';
  }
}

// Why the room closed under the player, or why they're out of it (rooms.ts
// ClosedReason): nobody did anything in it for a while (how long depends on
// whether its game was on, `inGame`: IDLE_MINUTES), too few players were left
// in its game to play on (then everyone still in it is out, and starts
// again), or the host took them out of its lobby.
export function closedMessage(code: string, reason: ClosedReason = 'idle', inGame = false): string {
  switch (reason) {
    case 'players':
      return "There aren't enough players left to keep playing. Create a new game to play again.";
    case 'removed':
      return removedMessage(code);
    default:
      return `Room ${code} closed after ${inGame ? IDLE_MINUTES.game : IDLE_MINUTES.lobby} minutes of inactivity.`;
  }
}
