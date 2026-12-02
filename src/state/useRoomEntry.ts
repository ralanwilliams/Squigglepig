import { useRef, useState } from 'react';
import { showToast } from '../components/Toast';
import type { RoomMode } from '../lib/rooms';
import { entryMessage, useGame } from './GameContext';
import { entryProblem } from './game/room';

// Create's and Join's way into a room (enterRoom), shared: `enter(code, name)`
// (code null for a new room, of the kind `mode` says), one go at a time,
// `busy` while it's on its way (the button's "…"), and why if it didn't work,
// shown for `toastMs`.
//
// What can't work is said straight away (entryProblem). Then, from a game
// that's on, it asks first (askToSwitch): going into another room takes the
// player out of that game. The button always comes back, however it went: a
// call that hangs gives up in the end (src/lib/timeout.ts), and one that
// throws is reported like one that couldn't reach the server.
export function useRoomEntry(toastMs: number) {
  const { enterRoom, askToSwitch } = useGame();
  const [busy, setBusy] = useState(false);
  const going = useRef(false); // `busy` as of now, for a second tap before the screen catches up

  const go = async (code: string | null, name: string, mode?: RoomMode) => {
    if (going.current) return;
    going.current = true;
    setBusy(true);
    try {
      const status = await enterRoom(code, name, { mode });
      if (status !== 'ok') showToast(entryMessage(status, code ?? ''), toastMs);
    } catch (err) {
      console.warn('[entry] failed:', err);
      showToast(entryMessage('offline'), toastMs);
    } finally {
      going.current = false;
      setBusy(false);
    }
  };

  const enter = (code: string | null, name: string, mode?: RoomMode) => {
    if (going.current) return;
    const problem = entryProblem(code, name);
    if (problem) {
      showToast(entryMessage(problem, code ?? ''), toastMs);
      return;
    }
    askToSwitch(code, () => go(code, name, mode));
  };

  return { busy, enter };
}
