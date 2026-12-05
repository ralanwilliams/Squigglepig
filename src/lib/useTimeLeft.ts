import { useEffect, useState } from 'react';

// Time to a moment (epoch ms, this phone's clock), for what lasts a while on
// screen and then goes: an in-game item's effect (src/items).

// Whether it's still before `until`: true until then, and the screen draws
// again as it passes. Always false for a moment already gone (or 0). A timer
// can go off a millisecond early: then it's still before, and it waits again
// (each redraw is a new `tick`), rather than staying true for good.
export function useBefore(until: number): boolean {
  const [tick, redraw] = useState(0);
  const before = until > Date.now();
  useEffect(() => {
    if (!before) return;
    const timer = setTimeout(() => redraw((n) => n + 1), until - Date.now());
    return () => clearTimeout(timer);
  }, [until, before, tick]);
  return before;
}

// The whole seconds left to `until` (rounded up, so it reads 1 until the
// end), drawn again each time it changes; 0 once it's passed.
const secondsTo = (until: number) => Math.max(0, Math.ceil((until - Date.now()) / 1000));

export function useSecondsLeft(until: number): number {
  const [seconds, setSeconds] = useState(() => secondsTo(until));
  useEffect(() => {
    const tick = () => {
      const left = secondsTo(until);
      setSeconds(left);
      return left;
    };
    if (tick() <= 0) return;
    // Read off the wall clock each time, so it stays right if a tick comes late.
    const timer = setInterval(() => {
      if (tick() <= 0) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [until]);
  return seconds;
}
