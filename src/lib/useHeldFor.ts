import { useEffect, useState } from 'react';

// Whether `on` has stayed true for `ms` without a break; false again the
// moment it goes false. For saying more about something that's taking longer
// than it should (app/lobby.tsx: a connection that hasn't come up).
export function useHeldFor(on: boolean, ms: number): boolean {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    setHeld(false);
    if (!on) return;
    const timer = setTimeout(() => setHeld(true), ms);
    return () => clearTimeout(timer);
  }, [on, ms]);
  return held;
}
