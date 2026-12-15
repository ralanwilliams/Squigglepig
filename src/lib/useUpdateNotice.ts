import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { showsNotice, type StoreLatest } from './appVersion';
import { latestInStore } from './storeUpdate';
import { loadDismissed, saveDismissed } from './updateDismissed';
import { openStoreListing } from './openStore';
import { createStore } from './store';

// The update notice's state (src/components/UpdateBanner.tsx): whether it
// shows, and what its two actions do. The store is asked at launch and each
// time the app comes back to the front, but no more than once every
// CHECK_EVERY_MS, so flicking between apps doesn't keep asking. What it said
// is kept outside React, so a screen mounting again shows it at once.
const CHECK_EVERY_MS = 30 * 60 * 1000;

const latest = createStore<StoreLatest | null>(null);
let checkedAt = 0;

function check() {
  if (Date.now() - checkedAt < CHECK_EVERY_MS) return;
  checkedAt = Date.now();
  latestInStore().then((found) => {
    if (found) latest.set(found);
  });
}

export function useUpdateNotice() {
  const store = latest.useValue();
  // undefined until storage has answered, so a dismissed notice never flashes.
  const [dismissed, setDismissed] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    loadDismissed().then((v) => active && setDismissed(v));
    check();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  const dismiss = () => {
    if (!store) return;
    saveDismissed(store.version);
    setDismissed(store.version);
  };

  return {
    shown: dismissed !== undefined && showsNotice(store, dismissed),
    update: () => openStoreListing().catch(() => {}),
    dismiss,
  };
}
