import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text } from 'react-native';
import { FONT_CAP, useUi } from '../theme/responsive';
import { font } from '../theme/tokens';
import { ItemArt } from './ItemArt';
import { GAIN, LOSS } from './palette';
import { useClockChange } from './useEffectsOnMe';
import type { ClockChange } from './effects';
import { clockNote, clockNoteSpoken } from './words';

const FADE_MS = 180;
const NATIVE = Platform.OS !== 'web';

// A change to the player's own clock, under it for a moment (effects.ts
// DELTA_MS): the item that changed it and "+15 s" on green, or "−15 s" on
// red. It fades in as it comes.
export function ClockDelta({ change }: { change: ClockChange }) {
  const ui = useUi();
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(opacity, { toValue: 1, duration: FADE_MS, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start();
    return () => opacity.stopAnimation();
  }, [opacity]);
  return (
    <Animated.View
      accessible
      accessibilityLabel={clockNoteSpoken(change.seconds)}
      style={[
        styles.pill,
        {
          opacity,
          backgroundColor: change.seconds > 0 ? GAIN : LOSS,
          gap: ui.sp(3),
          paddingVertical: ui.sp(2),
          paddingLeft: ui.sp(5),
          paddingRight: ui.sp(9),
        },
      ]}
    >
      <ItemArt item={change.play} size={ui.sp(16)} />
      <Text style={[styles.text, { fontSize: ui.f(13) }]} maxFontSizeMultiplier={FONT_CAP} numberOfLines={1}>
        {clockNote(change.seconds)}
      </Text>
    </Animated.View>
  );
}

// The work screens' clock note (WorkStage's `clockNote`): this player's
// last clock change, while it shows; nothing otherwise, or in a game
// without items.
export function ClockNote() {
  const change = useClockChange();
  // A new change fades in afresh.
  return change ? <ClockDelta key={change.play.req} change={change} /> : null;
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', borderRadius: 999 },
  text: { color: '#ffffff', fontFamily: font.bold },
});
