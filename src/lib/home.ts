import { router, type Href } from 'expo-router';

// Home is at the bottom of every stack (app/_layout.tsx), and it's where Back
// heads: these keep it one step away. Which way a screen goes is worked out
// apart from the router, where it can be tested (src/state/nav.ts).

// Back to Home, closing everything open over it. In a room, the player stays
// in it: Home's Back to room takes them back.
export const dismissToHome = () => router.dismissTo('/');

// `path` straight over Home, in place of whatever was showing, so Back from
// it is Home. For a move to another part of the app, where Back through the
// screen left behind (a finished solo game, the Play Solo list) would only be
// one more step on the way home. The router takes its calls in order, so this
// is one move.
export function openOverHome(path: Href) {
  dismissToHome();
  router.push(path);
}
