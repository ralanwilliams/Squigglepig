import React, { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Countdown, useDeadline } from './Countdown';
import { FitBox } from './FitBox';
import { Backdrop } from './Backdrop';
import { KeyboardLift, useKeyboardInset } from './KeyboardLift';
import { PeekPig, peekPigHeight } from './PeekPig';
import { useUi } from '../theme/responsive';
import { type Theme } from '../theme/tokens';
import { useThemedStyles } from '../theme/theme';

// The layout shared by the "work" screens — prompts, drawing and guessing — so
// that moving from one to the next doesn't feel like a jump. The rail is
// centred in its column, every slot has a fixed height, and every screen scales
// by the same factor (see `fixedH`), so the pig, the timer, the top element and
// the primary button sit on exactly the same pixels on each; only what comes
// after them (Leave) differs. With a keyboard up the rail goes to the top
// instead, so the text box stays clear of it (on its side, an iPhone doesn't
// shrink the screen for the keyboard, and nothing slides it up).
//
// Rail, top to bottom:
//   [ pig ........ ][ timer ]   the pig peeks up from BEHIND the element below,
//   [ top element — fixed  ]   hoof tips showing just above its top edge
//                              (under the timer for a moment, over the top of
//                              this element rather than moving anything: what
//                              just changed the clock, `clockNote`, an in-game
//                              item's, src/items/ClockDelta.tsx)
//   [ primary button       ]   Submit
//   [ secondary (optional) ]   a row of smaller buttons (no screen has one now:
//                              the drawing board has its Clear · Undo on it)
//   [ tray (optional)      ]   the game's items (src/items/ItemTray.tsx), in a
//                              game that has them
//   [ footer               ]   Leave game
//
// In one column the same header sits above the focus, and the secondary buttons
// share a row with the primary so the button row stays at the same height too.
// The tray has a row of its own there, between the focus and the buttons.
// Every work screen of a game with items has the tray, so they all keep the
// same scale; a game without them looks as it always has.

// Height of the top-element slot, in base dp (scaled by the UI scale): the
// standard input height (PigInput's minHeight), so the prompt and guess boxes
// match every other input and the drawing screen's card matches them.
export const TOP_H = 44;
// Height of the tray's slot, in base dp: a 44 dp button or head, its name
// under it, and the aiming row's edges.
const TRAY_H = 70;
// The pig's share of the rail width (after the left inset).
const PIG_SHARE = 0.55;
// How far (base dp) the pig's hooves overlap the element below.
const PIG_OVERLAP = 10;
// Narrowest the two-pane rail may go (base dp) so Submit and the timer stay
// usable; below this the focus pane gives up height instead.
const RAIL_MIN = 280;

export function WorkStage({
  focus,
  timeLimit,
  until: endsAt,
  onExpire,
  hold,
  clockNote,
  top,
  primary,
  secondary,
  tray,
  footer,
}: {
  focus: React.ReactNode;
  timeLimit?: number;
  // When the clock runs out (epoch ms): the game's own deadline for the
  // turn, so the screen hands in on time even if it opened late. Without it
  // (or if it has already passed), timeLimit from now (Countdown deadlineFor).
  until?: number;
  onExpire?: () => void;
  // Don't run out yet (Countdown `hold`): the game's deadline may be about to move.
  hold?: boolean;
  // Under the timer, over what's below it (it takes no room).
  clockNote?: React.ReactNode;
  top: React.ReactNode;
  primary: React.ReactNode;
  secondary?: React.ReactNode[];
  tray?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const ui = useUi();
  const styles = useThemedStyles(makeStyles);
  const keyboard = useKeyboardInset();

  // The deadline is kept here (useDeadline): the rail below is rebuilt (and
  // the Countdown remounted) whenever the layout flips between one and two
  // panes, and the clock must not start over when the phone turns. A new
  // deadline from the game (its clock put right after catching up, or a
  // paused game picked up again) moves it. The guard keeps a remount right at
  // zero from firing `onExpire` twice.
  const deadline = useDeadline(timeLimit ?? 0, endsAt);
  const until = timeLimit ? deadline : 0;
  const expired = useRef(false);
  const expire = () => {
    if (expired.current) return;
    expired.current = true;
    onExpire?.();
  };

  const frame = {
    paddingTop: ui.insets.top,
    paddingBottom: ui.insets.bottom,
    paddingLeft: ui.insets.left,
    paddingRight: ui.insets.right,
  };

  // Two-pane: the focus pane (canvas / picture) is a 4:3 that wants the full
  // pane height, so the rail takes whatever width that leaves — no narrower
  // than RAIL_MIN, no wider than the standard rail (a tablet's slack goes to
  // the picture, not the buttons). If the floor wins, the focus pane simply
  // fits the width that remains. Drawing and guessing share this rule.
  const focusW = Math.round((ui.h - ui.pad * 2) * (4 / 3));
  const leftover = ui.w - ui.pad * 2 - ui.gap - focusW;
  const railW = Math.round(Math.max(RAIL_MIN * ui.s, Math.min(ui.railW, leftover)));

  // Explicit dp so the pig's height — and therefore where the element below
  // starts — is known up front and identical on both screens.
  const railInner = ui.twoPane ? railW : ui.w - ui.pad * 2;
  const inset = ui.sp(24);
  const pigW = Math.round((railInner - inset) * PIG_SHARE);
  const pigH = peekPigHeight(pigW);
  const overlap = ui.sp(PIG_OVERLAP);
  const rowH = pigH - overlap; // the element starts here; the pig hangs over it
  const slotH = ui.sp(TOP_H);
  const gap = ui.sp(12);
  const trayH = ui.sp(TRAY_H);
  const traySlot = tray ? <View style={[styles.tray, { height: trayH }]}>{tray}</View> : null;

  // Height of the TALLER variant (with secondary buttons, or the tray in
  // their place). Handing it to every rail makes FitBox pick the same scale
  // on each screen, so nothing shifts.
  const fixedH = rowH + slotH + gap + ui.sp(44) + gap + (tray ? trayH : ui.sp(44)) + gap + ui.sp(36);

  // The clock is in the pig's row, beside the pig, but drawn over the top
  // element (the pig is drawn under it), so what just changed the clock can
  // hang over the element's top edge. First, so it's read before the element.
  const head = (
    <View>
      <View pointerEvents="none" style={[styles.timer, { left: inset + pigW, height: rowH }]}>
        {timeLimit ? (
          <View>
            <Countdown seconds={timeLimit} until={until} onExpire={expire} size={32} hold={hold} />
            {clockNote ? <View style={[styles.note, { marginTop: ui.sp(2) }]}>{clockNote}</View> : null}
          </View>
        ) : null}
      </View>
      <View style={[styles.pigRow, { paddingLeft: inset, height: rowH }]}>
        <View style={{ width: pigW, height: rowH, overflow: 'visible' }}>
          <PeekPig width={pigW} />
        </View>
      </View>
      <View style={{ height: slotH, zIndex: 1 }}>{top}</View>
    </View>
  );

  const secondaryRow = (secondary ?? []).map((node, i) => (
    <View key={i} style={styles.flex}>
      {node}
    </View>
  ));

  if (ui.twoPane) {
    return (
      <View style={[styles.safe, frame]}>
        <Backdrop />
        <KeyboardLift enabled={!ui.landscape} gap={gap}>
          <View style={[styles.row, { padding: ui.pad, gap: ui.gap }]}>
            <View style={styles.focus}>{focus}</View>
            {/* The rail's items are centred in its column, or at its top with a keyboard up. */}
            <FitBox align={keyboard > 0 ? 'top' : 'center'} minContentH={fixedH} style={{ width: railW }}>
              <View style={{ gap }}>
                {head}
                {primary}
                {secondaryRow.length ? (
                  <View style={[styles.buttons, { gap: ui.sp(10) }]}>{secondaryRow}</View>
                ) : null}
                {traySlot}
                {footer}
              </View>
            </FitBox>
          </View>
        </KeyboardLift>
      </View>
    );
  }

  // One column: the pad gets a fixed 4:3 box (full width) rather than all the
  // leftover height, the rows sit close together, and the whole group is
  // centred as one block — a FitBox, so it shrinks as a unit on a short screen
  // instead of pushing anything off it. The text box sits near the top, above
  // where a keyboard comes up, so the column only slides up (KeyboardLift) on a
  // screen too short to keep it clear.
  const gapP = ui.sp(24);
  const focusH = Math.round((railInner * 3) / 4);
  const fixedHP = rowH + slotH + gapP + focusH + gapP + (tray ? trayH + gapP : 0) + ui.sp(44) + gapP + ui.sp(36);

  return (
    <View style={[styles.safe, frame]}>
      <Backdrop />
      <KeyboardLift enabled={!ui.landscape} gap={gapP}>
        <FitBox minContentH={fixedHP} style={[styles.flex, { margin: ui.pad }]}>
          <View style={{ gap: gapP }}>
            {head}
            <View style={[styles.focusFixed, { height: focusH }]}>{focus}</View>
            {traySlot}
            <View style={[styles.buttons, { gap: ui.sp(10) }]}>
              <View style={styles.flex}>{primary}</View>
              {secondaryRow}
            </View>
            {footer}
          </View>
        </FitBox>
      </KeyboardLift>
    </View>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: t.background },
  flex: { flex: 1, minHeight: 0 },
  row: { flex: 1, flexDirection: 'row', minHeight: 0 },
  focus: { flex: 1, minWidth: 0, minHeight: 0, alignItems: 'center', justifyContent: 'center' },
  // Portrait: explicit height, no flex (flex's basis would override the height).
  focusFixed: { minWidth: 0, alignItems: 'center', justifyContent: 'center' },
  // The pig sits BEHIND the element (its PNG has a solid background, so it can't
  // paint over the card): the row lets it hang past its bottom edge, and the
  // element's zIndex 1 covers that strip, leaving the hoof tips peeking above.
  pigRow: { flexDirection: 'row', alignItems: 'flex-start', overflow: 'visible', zIndex: 0 },
  // The rest of the pig's row, over the top element (zIndex 1).
  timer: { position: 'absolute', top: 0, right: 0, zIndex: 2, alignItems: 'center', justifyContent: 'center' },
  // Centred under the countdown, as wide as it needs, out of the layout.
  note: { position: 'absolute', top: '100%', left: 0, right: 0, alignItems: 'center' },
  buttons: { flexDirection: 'row' },
  // Over what's around it: a name held in the tray shows above it.
  tray: { zIndex: 2, overflow: 'visible' },
});
