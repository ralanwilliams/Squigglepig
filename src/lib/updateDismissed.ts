import AsyncStorage from '@react-native-async-storage/async-storage';

// The store version the player last dismissed the update notice for
// (./appVersion.ts StoreLatest `version`). Kept in app storage, so the notice
// stays away across launches until the store has a newer build than this one.
const KEY = 'squigglepig.update.dismissed';

export async function loadDismissed(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function saveDismissed(version: string) {
  AsyncStorage.setItem(KEY, version).catch(() => {});
}
