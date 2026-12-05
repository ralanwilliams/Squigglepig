import React, { useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useGame } from '../state/GameContext';
import { useReducedMotion } from '../theme/theme';
import { FLASH_MS, strikes } from './effects';
import { useOnHeard } from './useOnHeard';

const NATIVE = Platform.OS !== 'web';
const GLOW = '#FFD63D';

// A Lightning Round striking this player: the screen lights up yellow from
// the top and fades (FLASH_MS), over whatever screen they're on, under the
// toast that says who it was (ItemNews.tsx). Not with reduce motion: the
// toast tells it. Touches go through it. Mounted once (ItemOverlay.tsx).
export function LightningFlash() {
  const { username } = useGame();
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(0)).current;
  const [on, setOn] = useState(false);

  useOnHeard(({ play, at }) => {
    const left = at + FLASH_MS - Date.now();
    if (reduced || left <= 0 || !strikes(play, username)) return;
    setOn(true);
    opacity.setValue(1);
    Animated.timing(opacity, { toValue: 0, duration: left, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start(
      ({ finished }) => finished && setOn(false)
    );
  });

  if (!on) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.flash, { opacity }]}>
      <Svg width="100%" height="100%">
        <Defs>
          {/* Brightest at the top, in the middle, gone ⅔ of the way down. */}
          <RadialGradient id="lightning" cx="0.5" cy="0" r="1.12" fx="0.5" fy="0">
            <Stop offset="0" stopColor={GLOW} stopOpacity={0.6} />
            <Stop offset="0.62" stopColor={GLOW} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#lightning)" />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Under the toasts (Toast.tsx, zIndex 10).
  flash: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 9 },
});
