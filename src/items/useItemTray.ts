import { useState } from 'react';
import { useGame } from '../state/GameContext';
import { useInventory } from '../rewards/inventory';
import type { Avatar } from '../avatar/avatar';
import { aimOrder, offeredItems, targetsOf, traySlots, type Target, type TraySlot } from './tray';
import { tellRefusal } from './RefusalToasts';

// The items the game offers, the same for the whole run of the app.
const OFFERED = offeredItems();

// What the game's tray shows, and what tapping it does (ItemTray.tsx draws
// it). Kept by the screen, so an item picked up stays picked up when the
// phone turns and the screen lays itself out again.
export type TrayModel = {
  // The items the player holds, each with why it can't be used now.
  slots: TraySlot[];
  // The item asked for, while the keeper's answer is on its way.
  asking: string | null;
  // The item picked up to aim, and every head it can be aimed at, in the
  // order the row opened in, each as it stands now.
  aiming: { slot: TraySlot; targets: Target[] } | null;
  avatars: Record<string, Avatar>;
  // An item tapped (in the row of items, not shown while one is picked up):
  // used at once (one aimed at the player, or at everyone), or picked up to
  // aim (one aimed at one player). One that can't be used says why.
  tap: (id: string) => void;
  // A head tapped: the item picked up is thrown at them, or, if it can't
  // be, the tray says why and stays open.
  aimAt: (name: string) => void;
  // ✕ on the item picked up.
  putBack: () => void;
};

// The tray, in a game with items; null in one without, or with none to
// offer (every item still coming soon, in a release build), where the screen
// leaves it out. Why the keeper turned an ask away is told wherever the
// player is (RefusalToasts.tsx).
export function useItemTray(): TrayModel | null {
  const { itemsOn, itemStage, username, scores, avatars, asking, playItem } = useGame();
  const { count } = useInventory();
  // The item picked up, and the order its heads opened in.
  const [aim, setAim] = useState<{ id: string; order: string[] } | null>(null);
  if (!itemsOn || !OFFERED.length) return null;

  const s = itemStage();
  const slots = traySlots(s, username, count, OFFERED);
  const asked = asking?.item ?? null;
  // Picked up, while it can still be used (it can't once the turn's handed in).
  const armed = aim && !asked ? slots.find((slot) => slot.item.id === aim.id && slot.why === null) : undefined;
  const aiming = aim && armed ? { slot: armed, targets: targetsOf(s, username, armed.item, aim.order) } : null;

  const tap = (id: string) => {
    const slot = slots.find((it) => it.item.id === id);
    if (!slot || asked) return;
    if (slot.why) {
      tellRefusal(slot.why, slot.item);
    } else if (slot.item.aim === 'one') {
      setAim({ id, order: aimOrder(s, username, slot.item, scores) });
    } else {
      setAim(null);
      playItem(id);
    }
  };

  const aimAt = (name: string) => {
    if (!aiming) return;
    const target = aiming.targets.find((t) => t.name === name);
    if (!target) return;
    if (target.why) {
      tellRefusal(target.why, aiming.slot.item, name);
    } else {
      setAim(null);
      playItem(aiming.slot.item.id, name);
    }
  };

  return { slots, asking: asked, aiming, avatars, tap, aimAt, putBack: () => setAim(null) };
}
