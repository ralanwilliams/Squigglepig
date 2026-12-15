import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import Constants from 'expo-constants';
import { fromLookup, type StoreLatest } from './appVersion';
import { abortAfter, REQUEST_TIMEOUT_MS } from './timeout';

// Asks this platform's store for the newest build of the app, for the update
// notice (src/components/UpdateBanner.tsx). Nothing to keep up at release: each
// store says itself once a build is live.
//
//  - iPhone: Apple's public lookup (no sign-in) gives the version live on the
//    App Store, compared with this build's own.
//  - Android: Google Play's in-app updates (modules/store-update) say whether
//    Play has a newer build for this install, on whatever track it's on.
//  - The web, Expo Go, or a store that can't be reached: null, no notice. The
//    web build is always the newest at a reload.
//
// Both stores cache, so the notice can come a few hours after a release.
//
// Dev builds only: EXPO_PUBLIC_DEV_FAKE_UPDATE=1 (set where Metro starts) has
// the store always say there's a newer build, a new one each launch, to see
// the notice without a release.

const BUNDLE_ID = 'com.squigglepig.app';
const LOOKUP_URL = `https://itunes.apple.com/lookup?bundleId=${BUNDLE_ID}`;
const CURRENT = Constants.expoConfig?.version ?? '';

const FAKE = typeof __DEV__ !== 'undefined' && __DEV__ && process.env.EXPO_PUBLIC_DEV_FAKE_UPDATE === '1';
const FAKE_LATEST: StoreLatest = { version: `dev-${Date.now()}`, newer: true };

type PlayUpdate = { available: boolean; versionCode: number };
const play = requireOptionalNativeModule<{ check(): Promise<PlayUpdate | null> }>('StoreUpdate');

async function fromAppStore(): Promise<StoreLatest | null> {
  // The time on the end gets past a stale copy cached along the way.
  const limit = abortAfter(REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${LOOKUP_URL}&t=${Date.now()}`, { signal: limit.signal });
    return res.ok ? fromLookup(await res.json(), CURRENT) : null;
  } finally {
    limit.clear();
  }
}

async function fromPlay(): Promise<StoreLatest | null> {
  const update = await play?.check();
  return update ? { version: String(update.versionCode), newer: update.available } : null;
}

export async function latestInStore(): Promise<StoreLatest | null> {
  if (FAKE) return FAKE_LATEST;
  try {
    if (Platform.OS === 'ios') return await fromAppStore();
    if (Platform.OS === 'android') return await fromPlay();
  } catch {
    // Offline, or the store didn't answer: no notice this time.
  }
  return null;
}
