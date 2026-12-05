import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { CanvasPill } from '../components/CanvasControls';
import { useSecondsLeft } from '../lib/useTimeLeft';
import { FONT_CAP, useUi } from '../theme/responsive';
import { font } from '../theme/tokens';
import { ItemArt } from './ItemArt';
import type { Timed, TimedType } from './effects';
import { timedChip, timedChipSpoken } from './words';

// An effect on the player's canvas, counting down while it lasts: the
// item's picture and "Mud · 6 s", in the canvas's own dark pill
// (CanvasControls.tsx). CanvasEffects.tsx places it.
export function EffectChip({ type, effect }: { type: TimedType; effect: Timed }) {
  const ui = useUi();
  const left = useSecondsLeft(effect.until);
  return (
    <CanvasPill
      ui={ui}
      pad={4}
      radius={999}
      accessible
      accessibilityLabel={timedChipSpoken(type, left)}
      style={{ paddingLeft: ui.sp(5), paddingRight: ui.sp(12), gap: ui.sp(6) }}
    >
      <ItemArt item={effect.play} size={ui.sp(24)} />
      <Text style={[styles.text, { fontSize: ui.f(13) }]} maxFontSizeMultiplier={FONT_CAP} numberOfLines={1}>
        {timedChip(type, left)}
      </Text>
    </CanvasPill>
  );
}

const styles = StyleSheet.create({
  text: { color: '#ffffff', fontFamily: font.bold },
});
