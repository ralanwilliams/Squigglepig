import React from 'react';
import { ItemNews } from './ItemNews';
import { LightningFlash } from './LightningFlash';
import { RefusalToasts } from './RefusalToasts';

// What the in-game items show over whatever screen the player is on, mounted
// once, beside the toasts (app/_layout.tsx): why an item they asked for was
// turned away (RefusalToasts), what an item just did (ItemNews), and a
// Lightning Round striking them (LightningFlash).
export function ItemOverlay() {
  return (
    <>
      <RefusalToasts />
      <ItemNews />
      <LightningFlash />
    </>
  );
}
