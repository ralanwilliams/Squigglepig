import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PigCanvas } from '../src/components/PigCanvas';
import { FitText } from '../src/components/FitText';
import { LeaveButton } from '../src/components/LeaveButton';
import { useGame } from '../src/state/GameContext';
import { ItemTray } from '../src/items/ItemTray';
import { useItemTray } from '../src/items/useItemTray';
import { CanvasEffects } from '../src/items/CanvasEffects';
import { ClockNote } from '../src/items/ClockDelta';
import { useTimedOn } from '../src/items/useEffectsOnMe';
import { TIMERS } from '../src/lib/timers';
import { font, type Theme } from '../src/theme/tokens';
import { useThemedStyles } from '../src/theme/theme';
import { useUi } from '../src/theme/responsive';

// Everyone draws simultaneously, each illustrating the text (a pooled prompt on
// the first pass, or the previous player's caption after that) they were handed.
// The screen keeps the turn it opened on, so the drawing goes to that turn
// whenever it's handed in (state/game/turns.ts submitCell), and its clock is the
// game's (turnEndsAt: the stage's, moved by any time items played on this
// player, `turnTime`), held while the phone catches up after a trip out of
// the app, or while an item it asked to use waits on its answer
// (`holdClock`). In a game with items, they're in a tray under the canvas,
// and what the others throw at this player shows on it: mud over the
// drawing, the brush held at its widest (src/items/CanvasEffects.tsx), and
// any change to their clock under it (src/items/ClockDelta.tsx).
export default function Drawing() {
  const ui = useUi();
  const styles = useThemedStyles(makeStyles);
  const { submitCell, prev, turn, turnEndsAt, turnTime, holdClock } = useGame();
  const tray = useItemTray();
  const mud = useTimedOn('mud');
  const brush = useTimedOn('widestBrush');
  const [myTurn] = useState(turn);
  const text = prev && 'text' in prev ? prev.text : '';

  // Fills WorkStage's fixed-height top slot (same footprint as the prompt and
  // guess inputs). Just the prompt, on up to two lines, shrinking from 16 to
  // 13 (× scale) so a 60-character one still fits readably; the canvas below
  // says what it's for, and a screen reader hears "Draw this:" first.
  const header = (
    <View style={[styles.card, { borderRadius: ui.sp(8), paddingVertical: ui.sp(4), paddingHorizontal: ui.sp(12) }]}>
      <FitText style={styles.prompt} max={ui.f(16)} min={ui.f(13)} accessibilityLabel={`Draw this: ${text}`}>
        {text || '…'}
      </FitText>
    </View>
  );

  return (
    <PigCanvas
      onSubmit={(data, closing) => submitCell(data, myTurn, closing)}
      timeLimit={TIMERS.draw + turnTime}
      until={turnEndsAt}
      hold={holdClock}
      header={header}
      tray={tray && <ItemTray tray={tray} />}
      widest={brush !== null}
      overlay={<CanvasEffects mud={mud} brush={brush} />}
      clockNote={<ClockNote />}
      footer={<LeaveButton />}
    />
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  card: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: t.surface,
    borderWidth: Math.max(1, t.edge),
    borderColor: t.surfaceBorder,
  },
  prompt: { color: t.surfaceText, fontFamily: font.medium, textAlign: 'center' },
});
