import { useEffect } from 'react';
import { showToast } from '../components/Toast';
import { useGame } from '../state/GameContext';
import { itemById, type Item } from './catalog';
import type { Refusal } from './rules';
import { refusalWords } from './words';

// How long a refusal stays up: a sentence, so longer than a toast's usual.
const REFUSAL_MS = 2500;

// Says why an item can't be used, or can't be aimed at a player.
export function tellRefusal(why: Refusal, item?: Item, at = '') {
  showToast(refusalWords(why, item, at), REFUSAL_MS);
}

// Says why an item the player asked to use was turned away (the Game's
// `refused`, by this phone or the keeper), as the answer comes, whatever
// screen the player is on by then: their turn may have been handed in while
// the ask was on its way. Mounted once, beside the toasts (ItemOverlay.tsx);
// it draws nothing.
export function RefusalToasts() {
  const { refused } = useGame();
  useEffect(() => {
    if (refused) tellRefusal(refused.why, itemById(refused.ask.item), refused.ask.at);
  }, [refused]);
  return null;
}
