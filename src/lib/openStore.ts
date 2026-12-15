import { Linking, Platform } from 'react-native';
import { APP_STORE_APP_URL, APP_STORE_REVIEW_URL, APP_STORE_URL, PLAY_STORE_APP_URL, PLAY_STORE_URL } from './links';

// Opens the app's listing in this platform's own store, in the store app where
// there is one (falling back to the store's web page). On the web, an iPhone
// or iPad goes to the App Store and everything else to Play. Used by the
// menu's Rate row (src/components/MenuDrawer.tsx) and the update notice
// (src/components/UpdateBanner.tsx).

const open = (url: string) => Linking.openURL(url);

function onTheWeb() {
  const apple = typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent);
  return open(apple ? APP_STORE_URL : PLAY_STORE_URL);
}

// The listing, to update the app.
export function openStoreListing() {
  if (Platform.OS === 'android') return open(PLAY_STORE_APP_URL).catch(() => open(PLAY_STORE_URL));
  if (Platform.OS === 'ios') return open(APP_STORE_APP_URL).catch(() => open(APP_STORE_URL));
  return onTheWeb();
}

// The listing on its Write a Review sheet, where the store has one (iOS); Play
// opens on the listing, where the review box is.
export function openStoreReview() {
  if (Platform.OS === 'android') return open(PLAY_STORE_APP_URL).catch(() => open(PLAY_STORE_URL));
  if (Platform.OS === 'ios') return open(APP_STORE_REVIEW_URL).catch(() => open(APP_STORE_URL));
  return onTheWeb();
}
