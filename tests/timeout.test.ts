import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { abortAfter, withTimeout } from '../src/lib/timeout';

// Bug: on a connection that had died without saying so, Join could sit on
// "Joining…" for good (Android's HTTP client never gives up by itself). Every
// step of getting into a room now has a time limit.
const after = <T>(ms: number, value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

describe('waiting on the server, with a limit', () => {
  test('an answer in time is the answer', async () => {
    assert.equal(await withTimeout(after(5, 'in'), 200, 'gave up'), 'in');
  });

  test('no answer in time is the fallback', async () => {
    assert.equal(await withTimeout(after(200, 'in'), 5, 'gave up'), 'gave up');
  });

  test('a request still out when the time is up is called off', async () => {
    const limit = abortAfter(5);
    await after(30, null);
    assert.equal(limit.signal.aborted, true);
  });

  test('one that came back in time is left alone', async () => {
    const limit = abortAfter(20);
    limit.clear();
    await after(40, null);
    assert.equal(limit.signal.aborted, false);
  });
});
