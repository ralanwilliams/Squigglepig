import React, { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import {
  useFonts,
  Roboto_400Regular,
  Roboto_500Medium,
  Roboto_700Bold,
} from '@expo-google-fonts/roboto';
import { GameProvider } from '../src/state/GameContext';
import { InventoryProvider } from '../src/rewards/inventory';
import { ThemeProvider, ThemeSnapshotTarget, ThemeTransition, useTheme } from '../src/theme/theme';
import { BackSwipe } from '../src/components/BackSwipe';
import { ConfirmOverlay } from '../src/components/ConfirmDialog';
import { CornerControlsOverlay } from '../src/components/CornerControls';
import { ToastOverlay } from '../src/components/Toast';
import { RefusalToasts } from '../src/items/RefusalToasts';
import { WalkthroughOverlay } from '../src/components/Walkthrough';
import { playMusic, preloadSounds, stopMusic } from '../src/lib/sound';
import { useAppFrame } from '../src/theme/responsive';
import { DevOverlay } from '../src/dev'; // local-only tooling (src/dev/local is gitignored)

// Screens with the theme playing: everything from launch up to the moment the
// round starts (plus /licenses and /rewards, which open from the menu, the
// solo game list, /arcade, and Your pig, /pig). It plays on while each round's
// prompts are written, stops when the drawing starts, and stays off through
// drawing, guessing, reveal and the scoreboard, and through a solo run
// (/arcade/<game>); the next round's prompts, or a new game's lobby, start it
// again from the top.
const MUSIC_SCREENS = new Set(['/', '/index', '/licenses', '/rewards', '/pig', '/arcade', '/join', '/create', '/lobby', '/prompts', '/waiting']);

// A game's own screens, where the screen itself doesn't swipe back (iOS): the
// game moves the player on by itself, so Back only ever means leaving, and asks
// first (src/lib/backGuard.ts, held from GameContext; BackSwipe takes the swipe).
// The lobby and the scoreboard aren't here: Back from them goes home, still in
// the room.
const GAME_SCREENS = ['prompts', 'drawing', 'guessing', 'waiting', 'reveal', 'pigoff'];

// Home is always at the bottom of the stack, even when the app opens on a
// room link (Join): Back from Join, or from the lobby it leads to, comes home
// with the player still in the room. Home holds back its launch work and its
// walkthrough while it's under another screen (app/index.tsx).
export const unstable_settings = { anchor: 'index' };

// Installed as a PWA (Add to Home Screen; on an iPhone, navigator.standalone):
// the system bars are always black, whatever the palette (Shell).
const STANDALONE =
  Platform.OS === 'web' &&
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || (window.navigator as { standalone?: boolean }).standalone === true);
const BAR = '#000000';

export default function RootLayout() {
  // Load Roboto (Bootswatch Materia's font). Render regardless so the UI is
  // never blocked; text simply upgrades to Roboto once loaded.
  useFonts({ Roboto_400Regular, Roboto_500Medium, Roboto_700Bold });

  // Follow the device accelerometer — allow portrait and landscape. Load the
  // sound clips now so the first button press doesn't wait on them.
  useEffect(() => {
    ScreenOrientation.unlockAsync().catch(() => {});
    preloadSounds();
  }, []);

  // Theme music follows the route (see MUSIC_SCREENS). Moving between music
  // screens leaves it running; the first non-music screen stops it.
  const pathname = usePathname();
  useEffect(() => {
    if (MUSIC_SCREENS.has(pathname)) playMusic();
    else stopMusic();
  }, [pathname]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <InventoryProvider>
          <ThemeProvider>
            <GameProvider>
              <Shell />
            </GameProvider>
          </ThemeProvider>
        </InventoryProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// Everything that needs the resolved theme: the status bar, the navigator
// (wrapped so the theme transition can photograph it), the wipe that sweeps
// the old screen away when the theme flips, and the sound and dark-mode
// switches floating over every screen — in that order, so the toggle's glyph keeps morphing on top
// while the wipe passes underneath it. Then the toasts (and what tells why an
// item was turned away: RefusalToasts), and the modals over
// everything: the walkthrough (first launch, and the menu's How to play), and
// "Are you sure?" (ConfirmDialog.tsx).
//
// On web all of it sits in a frame centred in the browser window, capped in
// width so an ultrawide monitor doesn't pull the panes apart (useAppFrame);
// the window around it shows the screen background. On native the frame is
// simply the whole screen.
function Shell() {
  const theme = useTheme();
  const frame = useAppFrame();
  const insets = useSafeAreaInsets();

  // On the web (a tab, or installed as a PWA) the browser's own bars and the
  // page behind the app follow the palette too — dark mode, a holiday, a won
  // theme: the toolbar / status bar color (theme-color) and the page's
  // background, which shows in the strips round the app (an iPhone's status
  // bar and home indicator) and when the page bounces. public/index.html
  // starts them right for the OS's light or dark mode, before this runs.
  // Installed as a PWA they're black instead, and so are the strips at the
  // top and bottom insets, where the app runs under the system bars.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const page = STANDALONE ? BAR : theme.background;
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', page));
    document.documentElement.style.backgroundColor = page;
    document.body.style.backgroundColor = page;
  }, [theme.background]);

  return (
    <View style={[styles.window, { backgroundColor: theme.background }]}>
      <View style={[styles.frame, Platform.OS === 'web' && { maxWidth: frame.width }]}>
        <StatusBar style={theme.name === 'dark' ? 'light' : 'dark'} />
        <ThemeSnapshotTarget>
          <BackSwipe>
            <Stack
              screenOptions={{
                headerShown: false,
                animation: 'fade',
                contentStyle: { backgroundColor: theme.background },
              }}
            >
              {GAME_SCREENS.map((name) => (
                <Stack.Screen key={name} name={name} options={{ gestureEnabled: false }} />
              ))}
            </Stack>
          </BackSwipe>
        </ThemeSnapshotTarget>
        <ThemeTransition />
        <CornerControlsOverlay />
        <ToastOverlay />
        <RefusalToasts />
        <DevOverlay />
        <WalkthroughOverlay />
        <ConfirmOverlay />
      </View>
      {STANDALONE ? (
        <>
          <View pointerEvents="none" style={[styles.bar, { top: 0, height: insets.top }]} />
          <View pointerEvents="none" style={[styles.bar, { bottom: 0, height: insets.bottom }]} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  window: { flex: 1, alignItems: 'center' },
  frame: { flex: 1, width: '100%' },
  bar: { position: 'absolute', left: 0, right: 0, backgroundColor: BAR },
});
