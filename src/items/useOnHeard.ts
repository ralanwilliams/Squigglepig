import { useEffect, useRef } from 'react';
import { useGame } from '../state/GameContext';
import type { Heard } from './effects';

// Calls `on` once for each play this phone hears from now on, as it's heard
// (the Game's `heard`): for what the player is told, or sees, as an item
// lands (ItemNews.tsx, LightningFlash.tsx). Not for those heard before it
// was mounted. A new round starts the list again, and all of its plays are
// new.
export function useOnHeard(on: (heard: Heard) => void) {
  const { heard } = useGame();
  const onRef = useRef(on);
  onRef.current = on;
  // The last one seen. The list only ever grows (or starts again), each
  // play kept as it was, so it's found again in the next.
  const last = useRef<Heard | undefined>(heard[heard.length - 1]);
  useEffect(() => {
    const from = last.current ? heard.indexOf(last.current) + 1 : 0;
    for (const h of heard.slice(from)) onRef.current(h);
    last.current = heard[heard.length - 1];
  }, [heard]);
}
