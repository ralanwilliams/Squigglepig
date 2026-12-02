import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DUEL_MAX_ROUNDS,
  asDuelGame,
  duelWinner,
  maxPlayers,
  minPlayers,
  outdatedPlayers,
  verdictForDuel,
  verdictForGameOver,
  type Position,
} from '../src/state/rules';
import { drawnLine, fireworksFor, introCard, isFinale, roundTitle, scoreLine, verdict, type PigOffWords } from '../src/state/game/pigOffWords';
import { members } from './helpers/game';

// Two player (src/state/rules.ts): a room for exactly two, playing the Pig Off
// round after round, first to the points to win.

describe('two-player rooms', () => {
  test('take exactly two; a party room 3 to 12', () => {
    assert.equal(minPlayers('two'), 2);
    assert.equal(maxPlayers('two'), 2);
    assert.equal(minPlayers('party'), 3);
    assert.equal(maxPlayers('party'), 12);
  });

  test('its game waits for an app that knows two-player games', () => {
    const room = members(['Ann', 'Bob']);
    const versions = new Map([
      ['id-Ann', 4],
      ['id-Bob', 3], // 2.13: plays a party game, not this
    ]);
    assert.deepEqual(outdatedPlayers(room, versions, 'two'), ['Bob']);
    assert.deepEqual(outdatedPlayers(room, versions, 'party'), []);
  });

  test("a game it doesn't know (one still to come) isn't taken for the Pig Off", () => {
    assert.equal(asDuelGame('pigoff'), 'pigoff');
    assert.equal(asDuelGame('scribble-race'), null);
  });

  // Bug: every two-player game played as round 0, so the last game's "game
  // over", sent late by a phone whose connection had dropped, ended the next
  // game the moment it arrived. Each game now takes a round of its own.
  test("each game is a round of its own: the last one's late messages can't touch it", () => {
    const at: Position = { phase: 'pigoff', round: 4, stage: 2, revealIndex: 0, revealStep: 0, chains: 0 };
    assert.equal(verdictForDuel(at, 5), 'apply', 'the next game');
    assert.equal(verdictForDuel(at, 4), 'stale', 'the same start again: both tapped New game');
    assert.equal(verdictForDuel(at, 3), 'stale', 'an old one, late');
    assert.equal(verdictForGameOver(at, 3), 'stale', "the last game's game-over, late");
    assert.equal(verdictForGameOver(at, 4), 'apply', "this game's own");
    assert.equal(verdictForDuel({ ...at, phase: 'lobby', round: 0 }, 1), 'apply', 'a phone that has just joined');
  });

  test('the first to the points to win wins; until then, nobody', () => {
    assert.equal(duelWinner({ Ann: 2, Bob: 1 }, 3, ['Ann', 'Bob']), '');
    assert.equal(duelWinner({ Ann: 2, Bob: 3 }, 3, ['Ann', 'Bob']), 'Bob');
    assert.ok(DUEL_MAX_ROUNDS < 100, 'a round number always fits a game message');
  });
});

describe("what the Pig Off's screen says", () => {
  const duel = (over: Partial<PigOffWords> = {}): PigOffWords => ({
    duel: true,
    attempt: 1,
    players: ['Ann', 'Bob'],
    me: 'Bob',
    scores: { Ann: 0, Bob: 0 },
    target: 3,
    ...over,
  });

  test('a two-player game: the score, this player first', () => {
    assert.equal(scoreLine(duel({ scores: { Ann: 2, Bob: 1 } })), 'You 1 · Ann 2');
  });

  test('its header is the round; its first card says how it goes, the next ones the score', () => {
    assert.equal(roundTitle(0), 'Get ready…');
    assert.equal(roundTitle(4), 'Round 4');
    assert.equal(introCard(duel()).label, 'How to play');
    assert.match(introCard(duel()).body, /First to 3 wins!$/);
    assert.deepEqual(introCard(duel({ attempt: 4, scores: { Ann: 2, Bob: 1 } })), {
      label: 'Score',
      body: 'You 1 · Ann 2. First to 3 wins.',
    });
  });

  // It's played as rounds of the Pig Off, but it isn't one to its players.
  test('never calls itself a Pig Off', () => {
    const said = [roundTitle(0), roundTitle(2)];
    for (const attempt of [1, 2]) {
      const w = duel({ attempt, scores: { Ann: 1, Bob: 3 } });
      said.push(introCard(w).label, introCard(w).body, drawnLine(w));
      said.push(verdict(w, 'Ann', 70, []), verdict(w, 'Bob', 90, []), verdict(w, '', 50, ['Ann', 'Bob']));
    }
    for (const line of said) assert.doesNotMatch(line, /pig off/i, line);
  });

  test('a round won, a round tied, and the game won', () => {
    assert.equal(verdict(duel({ attempt: 2, scores: { Ann: 1, Bob: 1 } }), 'Ann', 71, []), 'Ann takes round 2! You 1 · Ann 1');
    assert.equal(verdict(duel({ scores: { Ann: 0, Bob: 0 } }), '', 40, ['Ann', 'Bob']), 'Tied at 40%! Nobody scores this round. You 0 · Ann 0');
    assert.equal(verdict(duel({ scores: { Ann: 1, Bob: 3 } }), 'Bob', 88, []), 'You win the game! You 3 · Ann 1');
  });

  // The Pig Off's fireworks are the tie-break's: a two-player game's winner
  // gets the celebration they chose on the scoreboard, or none.
  test('the round that wins the game ends it, with no fireworks of its own', () => {
    assert.equal(isFinale(duel({ scores: { Ann: 1, Bob: 2 } }), 'Bob'), false);
    assert.equal(isFinale(duel({ scores: { Ann: 1, Bob: 3 } }), 'Bob'), true);
    assert.equal(isFinale(duel(), ''), false);
    assert.equal(fireworksFor(duel({ scores: { Ann: 1, Bob: 3 } }), 'Bob'), false);
  });

  test('waiting on the other one, by name', () => {
    assert.equal(drawnLine(duel()), 'Drawn! Waiting for Ann…');
  });

  // The tie-break at the end of a party game says what it always has.
  test('a party tie-break, as before', () => {
    const party: PigOffWords = { duel: false, attempt: 1, players: ['Ann', 'Bob', 'Cy'], me: 'Cy', scores: {}, target: 5 };
    assert.deepEqual(introCard(party), {
      label: 'It’s a tie!',
      body: 'Ann, Bob and you each see a drawing for a moment, then draw it from memory. The closest match wins!',
    });
    assert.equal(introCard({ ...party, attempt: 2 }).body, 'Once more, just Ann, Bob and you: a new drawing, the same rules.');
    assert.equal(drawnLine(party), 'Drawn! Waiting for the others…');
    assert.equal(verdict(party, 'Cy', 90, []), 'You win the Pig Off! +1 point');
    assert.equal(verdict(party, '', 50, ['Ann', 'Bob']), 'Still tied at 50%! Ann and Bob go again…');
    assert.equal(verdict({ ...party, attempt: 3 }, '', 50, ['Ann', 'Bob']), 'Still tied at 50%! Ann and Bob share the win.');
    assert.equal(verdict(party, '', 50, ['Ann']), 'Ann wins: the others have left.');
    assert.equal(isFinale(party, 'Ann'), true);
    assert.equal(fireworksFor(party, 'Ann'), true);
    assert.equal(fireworksFor(party, ''), false);
  });
});
