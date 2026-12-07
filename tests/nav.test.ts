import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { holdsBack, isRoomScreen, leaveCost, menuNavFor, navFor, rejoinsAtLaunch, stranded } from '../src/state/nav';

// Bug: Back from the lobby showed "Reconnecting…" (the home screen that had
// put the lobby over itself never stopped checking), and there was nothing
// to do in the app while waiting for the game. Now the lobby sits over home:
// Back goes home, still in the room, and the game calls the player back.

describe('the lobby over home', () => {
  test('joining (or coming back) puts the lobby over home', () => {
    assert.equal(navFor('/', '/lobby', true), 'push');
  });
  test('from Create or Join, the lobby goes right over home, so Back goes home', () => {
    // Down to home, then over it: Join may have opened over anything (a room
    // link tapped mid-game opens it over that game's screen).
    assert.equal(navFor('/create', '/lobby', true), 'rehome');
    assert.equal(navFor('/join', '/lobby', true), 'rehome');
    assert.equal(navFor('/join', '/waiting', true), 'rehome');
  });
  test('Back to room from home goes back over home', () => {
    assert.equal(navFor('/', '/lobby', true), 'push');
    assert.equal(navFor('/', '/scoreboard', true), 'push');
  });
});

describe('looking around while waiting', () => {
  test('nothing in the room pulls a player away from a solo game or Your pig', () => {
    assert.equal(navFor('/arcade/memory', '/lobby'), 'stay');
    assert.equal(navFor('/pig', '/lobby'), 'stay');
    assert.equal(navFor('/', '/lobby'), 'stay');
  });
  test('the game starting brings them back, wherever they are, with home under it', () => {
    assert.equal(navFor('/', '/prompts'), 'push');
    assert.equal(navFor('/arcade/memory', '/prompts'), 'rehome');
    assert.equal(navFor('/rewards', '/prompts'), 'rehome');
    assert.equal(navFor('/lobby', '/prompts'), 'replace');
  });
  test('a new turn replaces the last one, even on the same screen', () => {
    assert.equal(navFor('/drawing', '/guessing'), 'replace');
    assert.equal(navFor('/drawing', '/drawing'), 'replace');
  });
});

describe('Back', () => {
  test('is held during a game, on its screens', () => {
    for (const here of ['/prompts', '/drawing', '/guessing', '/waiting', '/reveal']) {
      assert.ok(holdsBack(true, 'draw', here), here);
    }
  });
  test('goes home from the lobby and the scoreboard', () => {
    assert.ok(!holdsBack(true, 'lobby', '/lobby'));
    assert.ok(!holdsBack(true, 'gameover', '/scoreboard'));
  });
  test('works as usual elsewhere, and out of a room', () => {
    assert.ok(!holdsBack(true, 'draw', '/pig'));
    assert.ok(!holdsBack(false, 'lobby', '/drawing'));
  });
  test('home and the rest of the app are not room screens', () => {
    for (const p of ['/', '/create', '/join', '/arcade', '/pig', '/rewards', '/licenses']) assert.ok(!isRoomScreen(p), p);
  });
});

describe('Are you sure?', () => {
  test('during a game, says there is no coming back into it', () => {
    assert.match(leaveCost(true), /can't rejoin/);
  });
  test('in the lobby, only that it leaves the room', () => {
    assert.doesNotMatch(leaveCost(false), /rejoin/);
    assert.equal(leaveCost(false, true), leaveCost(false));
  });
  test('when too few would be left without them, that the game ends for everyone', () => {
    assert.match(leaveCost(true, true), /end for everyone/);
  });
  // Bug: a phone back in a game waits here with its own phase still the lobby
  // until the host answers, and Back went home without asking.
  test('Back is held on the waiting screen before the phone has caught up', () => {
    assert.ok(holdsBack(true, 'lobby', '/waiting'));
    assert.ok(!holdsBack(false, 'lobby', '/waiting'));
  });
});

// Bug: getting home took Back after Back: a page opened from the ☰ menu on the
// Play Solo list went on top of it, so Back went through the list first. Now
// the menu's pages open straight over Home from anywhere not worth coming
// back to, and over the screens that are (Home, the lobby, Create and Join,
// with what was typed there) as before. (The menu's Home row, and a prize's
// "See your themes" after a solo game, go straight to or over Home too.)
describe("where the menu's pages open", () => {
  test('over Home, the lobby, Create and Join: Back comes back to them', () => {
    for (const here of ['/', '/lobby', '/create', '/join']) assert.equal(menuNavFor(here), 'push', here);
  });
  test("in place of another of the menu's pages: Back goes to where the menu was first opened", () => {
    for (const here of ['/pig', '/rewards', '/licenses']) assert.equal(menuNavFor(here), 'replace', here);
  });
  test('from anywhere else, straight over Home: Back is Home', () => {
    assert.equal(menuNavFor('/arcade'), 'rehome');
  });
});

// Bug: reloading the page mid-game (the web, or the app installed from it)
// left the player on the game's screen with no game behind it: the clock at
// 0, Submit doing nothing, the reveal on "Tallying…" for ever, and only Leave
// game to get out. The launch only went back into the saved room when the app
// opened on home. Now it does when it opens on the room's own screens too,
// and a room's screen with no room behind it goes home.
const ROOM_SCREENS = ['/lobby', '/prompts', '/drawing', '/guessing', '/waiting', '/reveal', '/pigoff', '/scoreboard'];
describe('opening on a room screen', () => {
  test("a reload on any of the room's screens goes back into the room", () => {
    for (const here of ROOM_SCREENS) assert.equal(rejoinsAtLaunch(false, here), true, here);
  });
  test('opening on home goes back into the room, as before', () => {
    assert.equal(rejoinsAtLaunch(true, '/'), true);
  });
  test("a room link (Join) doesn't: the link is what the player came for", () => {
    assert.equal(rejoinsAtLaunch(false, '/join'), false);
  });
  test("a room's screen with no room behind it goes home", () => {
    for (const here of ROOM_SCREENS) assert.equal(stranded(false, here), true, here);
  });
  test('in the room, or anywhere but its screens, it stays', () => {
    assert.equal(stranded(true, '/drawing'), false);
    for (const here of ['/', '/join', '/create', '/arcade', '/pig']) assert.equal(stranded(false, here), false, here);
  });
});
