import { MENU_PAGES } from '../lib/links';
import { isGameOn, type Phase } from './rules';

// Where a room's game takes the player, and where the ☰ menu's pages open,
// apart from the router so it can be tested (tests/nav.test.ts).
// ./game/navigation.ts `go`, GameContext's Back handling and the menu
// (src/components/MenuDrawer.tsx) ask these, and do what they say.

// The screens a room is played on. The rest of the app — home, solo games,
// Your pig, Rewards — a player can look around while they're in a room and
// nothing is going on in it.
const ROOM_SCREENS = new Set(['/lobby', '/prompts', '/drawing', '/guessing', '/waiting', '/reveal', '/pigoff', '/scoreboard']);
export const isRoomScreen = (path: string) => ROOM_SCREENS.has(path);

// Whether the launch goes back into the saved room (app/index.tsx): when the
// app opens on home, or on one of the room's own screens, which a page reload
// on the web (or the screen's address typed in) opens with home under it. Not
// when it opens on a room link (Join): the link is what the player came for.
export const rejoinsAtLaunch = (onHome: boolean, here: string) => onHome || isRoomScreen(here);

// A room's screen with no room behind it: nothing on it works (the clock sits
// at 0, Submit does nothing), so it goes home (./useStrandedGoesHome.ts).
export const stranded = (inRoom: boolean, here: string) => !inRoom && isRoomScreen(here);

// How to get from `here` to the room's screen `path`:
//   'replace' — a room screen gives way to the next (a fresh one each time,
//               so a new turn starts afresh);
//   'push'    — over home, so Back (from the lobby or scoreboard) comes home;
//   'rehome'  — from anywhere else (Create, Join, a solo game, Your pig):
//               down to home, then over it, so home is right under the room's
//               screen whatever was open before. (A room link opens Join over
//               whatever is on screen, another room's game included.)
//   'stay'    — the player is looking around elsewhere and nothing in the room
//               needs them: the lobby only comes to them when asked (`force`:
//               joining, or Back to room).
export type Nav = 'replace' | 'push' | 'rehome' | 'stay';
export function navFor(here: string, path: string, force = false): Nav {
  if (isRoomScreen(here)) return 'replace';
  if (path === '/lobby' && !force) return 'stay';
  return here === '/' ? 'push' : 'rehome';
}

// Screens worth coming back to from one of the menu's pages: Home, the lobby
// (the player is still in the room) and Create or Join (the name and room
// code typed or linked there are still there).
const COME_BACK_TO = new Set(['/', '/lobby', '/create', '/join']);

// How one of the ☰ menu's pages (Your pig, Rewards, Licenses: MENU_PAGES)
// gets on screen from `here`:
//   'push'    — on top of a screen worth coming back to, so Back does;
//   'replace' — from another of the menu's pages, in its place, so Back goes
//               to where the menu was first opened;
//   'rehome'  — from anywhere else (the Play Solo list): straight over Home,
//               so Back is Home and not one more step on the way.
export function menuNavFor(here: string): Exclude<Nav, 'stay'> {
  if (COME_BACK_TO.has(here)) return 'push';
  return MENU_PAGES.has(here) ? 'replace' : 'rehome';
}

// A phone catching up (the host's answer, or a restored game) finds the room
// in its lobby: does it go there? Not if it's already in the lobby — going
// again would swap the screen for a fresh copy, the jump every time a phone
// joined or reconnected. Yes if its game ended while it was away, or it's on
// the waiting screen it reconnected to (./game/room.ts connect).
export const lobbyOnCatchUp = (was: Phase, here: string) => isGameOn(was) || here === '/waiting';

// Whether Back is held (src/lib/backGuard.ts): during a game, on its screens.
// The game moves the player on by itself, so Back only ever means leaving, and
// asks first. In the lobby and on the scoreboard it goes home, still in the room.
// The waiting screen always counts: it's also where a phone back in a game waits
// to catch up, its own phase still the lobby until the host answers.
export const holdsBack = (inRoom: boolean, phase: Phase, here: string) =>
  inRoom && isRoomScreen(here) && (isGameOn(phase) || here === '/waiting');

// What leaving the room costs, for the question Leave game asks. Nobody can
// join a game under way (rooms.sql join_room), a player who left included.
// And if too few would be left to play on without them (`endsGame`), the
// game ends there for everyone (rooms.sql leave_room_as).
export const leaveCost = (gameOn: boolean, endsGame = false) =>
  !gameOn
    ? "You'll leave this room."
    : endsGame
      ? "There won't be enough players left without you, so the game will end for everyone."
      : "You'll leave this game, and you can't rejoin until it's over.";
