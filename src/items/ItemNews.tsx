import React from 'react';
import { showToast } from '../components/Toast';
import { useGame } from '../state/GameContext';
import { useUi } from '../theme/responsive';
import { ItemArt } from './ItemArt';
import { useOnHeard } from './useOnHeard';
import { newsFor } from './words';

// How long the news stays up: a sentence, as long as a refusal's.
const NEWS_MS = 2500;

// Tells a player, in a toast with the item's picture, as an item lands: the
// one who used it that it worked, and one it landed on who did what to them
// (words.ts newsFor). One that lands on them is only told in the stage it
// was played in: the stage after, it does nothing to them any more. Mounted
// once, with the toasts (ItemOverlay.tsx); it draws nothing itself.
export function ItemNews() {
  const { username, round, stage } = useGame();
  const ui = useUi();
  useOnHeard(({ play }) => {
    const mine = play.by === username;
    if (!mine && (play.round !== round || play.stage !== stage)) return;
    const words = newsFor(play, username);
    if (words) showToast(words, NEWS_MS, <ItemArt item={play} size={ui.sp(24)} />);
  });
  return null;
}
