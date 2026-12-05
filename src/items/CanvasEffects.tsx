import React from 'react';
import { StyleSheet, View } from 'react-native';
import { PILL_INSET } from '../components/CanvasControls';
import { useUi } from '../theme/responsive';
import { EffectChip } from './EffectChip';
import { MudLayer } from './MudLayer';
import type { Timed } from './effects';

// What items thrown at the player do to their canvas, laid over it
// (DrawingBoard's `overlay`): the mud (MudLayer), and in the bottom-left
// corner a chip for each effect counting it down (EffectChip). The widest
// brush itself is the board's (`widest`). On this screen only: none of it
// goes in the drawing handed in.
export function CanvasEffects({ mud, brush }: { mud: Timed | null; brush: Timed | null }) {
  const ui = useUi();
  if (!mud && !brush) return null;
  return (
    <>
      {/* A new splat starts the walk again. */}
      {mud ? <MudLayer key={mud.play.req} at={mud.at} until={mud.until} /> : null}
      <View pointerEvents="none" style={[styles.chips, { left: ui.sp(PILL_INSET), bottom: ui.sp(PILL_INSET), gap: ui.sp(6) }]}>
        {mud ? <EffectChip type="mud" effect={mud} /> : null}
        {brush ? <EffectChip type="widestBrush" effect={brush} /> : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  chips: { position: 'absolute', alignItems: 'flex-start' },
});
