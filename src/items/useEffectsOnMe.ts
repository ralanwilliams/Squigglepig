import { useGame } from '../state/GameContext';
import { useBefore } from '../lib/useTimeLeft';
import { clockChange, timedOn, type ClockChange, type Heard, type Timed, type TimedType, type Viewer } from './effects';

// What the items used in the game are doing to this player's screen now
// (effects.ts), from the plays this phone heard, each drawn again as it ends.

// This player, in the stage being played, as of now.
function useViewer(): { heard: readonly Heard[]; viewer: Viewer } {
  const { heard, username, round, stage } = useGame();
  return { heard, viewer: { me: username, round, stage, now: Date.now() } };
}

// An effect that lasts landed on this player (mud on their drawing, their
// brush at its widest), while it does; else null.
export function useTimedOn(type: TimedType): Timed | null {
  const { heard, viewer } = useViewer();
  const on = timedOn(heard, type, viewer);
  useBefore(on?.until ?? 0);
  return on;
}

// The last change to this player's clock, while it shows under it; else null.
export function useClockChange(): ClockChange | null {
  const { heard, viewer } = useViewer();
  const change = clockChange(heard, viewer);
  useBefore(change?.until ?? 0);
  return change;
}
