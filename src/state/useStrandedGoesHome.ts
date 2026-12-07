import { useEffect } from 'react';
import { usePathname } from 'expo-router';
import { dismissToHome } from '../lib/home';
import { useGame } from './GameContext';
import { stranded } from './nav';

// A room's screen with no room behind it goes home (./nav stranded). The app
// can open on one (a page reload on the web, or the screen's address typed
// in), and the room not be there to go back into: it closed, or the player
// left it. Then nothing on the screen works, and Leave game was the only way
// out. Home says why, as it does when the launch can't go back in from there.
//
// `settled`: the launch has had its go at the saved room (app/index.tsx).
// Until then the screen waits, with the room on its way. Home calls this,
// once: it's under every room screen, and it's what goes back into the room.
export function useStrandedGoesHome(settled: boolean) {
  const { room } = useGame();
  const here = usePathname();

  useEffect(() => {
    if (settled && stranded(!!room, here)) dismissToHome();
  }, [settled, room, here]);
}
