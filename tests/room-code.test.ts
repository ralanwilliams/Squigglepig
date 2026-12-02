import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { roomCodeIn } from '../src/lib/text';

// Bug: pasting the invite the lobby shares into Join's code box made a code
// of its first letters: "Join my Squigglepig game! https://…" became JNMY,
// and the link on its own HTTP. The code is read out of what's pasted now,
// and what's typed is kept as it was.
describe("the code box reads the room code out of what's typed or pasted", () => {
  test('typed: capitals, only what a code can hold, and four at most', () => {
    assert.equal(roomCodeIn('a'), 'A');
    assert.equal(roomCodeIn('ab2z'), 'AB2Z');
    assert.equal(roomCodeIn('AB CD'), 'ABCD');
    assert.equal(roomCodeIn('AB-CD'), 'ABCD');
    assert.equal(roomCodeIn('ABCDE'), 'ABCD');
    assert.equal(roomCodeIn('O0I1'), '', 'no O, 0, I or 1: codes never have them');
    assert.equal(roomCodeIn(''), '');
  });

  test('the whole invite, as the lobby shares it', () => {
    assert.equal(roomCodeIn('Join my Squigglepig game! https://squigglepig.app/join?room=AB2Z (room code AB2Z)'), 'AB2Z');
  });

  test('the link on its own, from the app or the web', () => {
    assert.equal(roomCodeIn('https://squigglepig.app/join?room=WX7Y'), 'WX7Y');
    assert.equal(roomCodeIn('https://play.squigglepig.app/join?room=wx7y'), 'WX7Y');
  });

  test('a message with the code in it, without the link', () => {
    assert.equal(roomCodeIn('Join my Squigglepig game! (room code KQ4M)'), 'KQ4M');
    assert.equal(roomCodeIn('the code is kq4m'), 'KQ4M');
    assert.equal(roomCodeIn('Code KQ4M, have fun'), 'KQ4M', 'the word after "code", not a later one');
    assert.equal(roomCodeIn('KQ4M is the code'), 'KQ4M');
  });
});
