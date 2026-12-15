import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { fromLookup, isNewer, showsNotice } from '../src/lib/appVersion';

// The update notice shows when the store has a newer build than this one, and
// stays away once dismissed until a newer build than that comes.

describe('isNewer', () => {
  test('a later patch, minor or major is newer', () => {
    assert.equal(isNewer('2.15.1', '2.15.0'), true);
    assert.equal(isNewer('2.16.0', '2.15.9'), true);
    assert.equal(isNewer('3.0.0', '2.99.99'), true);
  });
  test('the same or an earlier version is not', () => {
    assert.equal(isNewer('2.15.0', '2.15.0'), false);
    assert.equal(isNewer('2.14.9', '2.15.0'), false);
  });
  test('parts are compared as numbers, not text', () => {
    assert.equal(isNewer('2.10.0', '2.9.0'), true);
  });
  test('a missing part counts as 0', () => {
    assert.equal(isNewer('2.16', '2.15.3'), true);
    assert.equal(isNewer('2.15', '2.15.0'), false);
  });
  test('a version it cannot read is never newer', () => {
    assert.equal(isNewer('2.16.0-beta', '2.15.0'), false);
    assert.equal(isNewer('', '2.15.0'), false);
  });
});

describe('showsNotice', () => {
  test('shows when the store has a newer build', () => {
    assert.equal(showsNotice({ version: '2.16.0', newer: true }, null), true);
  });
  test('not when the store has nothing newer, or could not say', () => {
    assert.equal(showsNotice({ version: '2.15.0', newer: false }, null), false);
    assert.equal(showsNotice(null, null), false);
  });
  test('not for the version the player dismissed', () => {
    assert.equal(showsNotice({ version: '2.16.0', newer: true }, '2.16.0'), false);
  });
  test('again once a newer build than the dismissed one comes', () => {
    assert.equal(showsNotice({ version: '2.17.0', newer: true }, '2.16.0'), true);
    assert.equal(showsNotice({ version: '58', newer: true }, '57'), true); // Play's version codes
  });
});

describe('fromLookup', () => {
  test("reads the App Store's version against this build's", () => {
    assert.deepEqual(fromLookup({ resultCount: 1, results: [{ version: '2.16.0' }] }, '2.15.0'), { version: '2.16.0', newer: true });
    assert.deepEqual(fromLookup({ resultCount: 1, results: [{ version: '2.15.0' }] }, '2.15.0'), { version: '2.15.0', newer: false });
  });
  test('nothing when the app is not listed, or the answer is not one it can read', () => {
    assert.equal(fromLookup({ resultCount: 0, results: [] }, '2.15.0'), null);
    assert.equal(fromLookup({ results: [{ version: 216 }] }, '2.15.0'), null);
    assert.equal(fromLookup(null, '2.15.0'), null);
    assert.equal(fromLookup('oops', '2.15.0'), null);
  });
  test("nothing when this build doesn't know its own version", () => {
    assert.equal(fromLookup({ results: [{ version: '2.16.0' }] }, ''), null);
  });
});
