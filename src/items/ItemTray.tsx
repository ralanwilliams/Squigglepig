import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AvatarRow } from '../components/AvatarRow';
import { PigHead } from '../components/PigHead';
import type { GlyphName } from '../components/Glyph';
import type { Refusal } from './rules';
import { ItemButton, type ItemState } from './ItemButton';
import type { TraySlot } from './tray';
import type { TrayModel } from './useItemTray';
import { NO_ITEMS, aimLabel } from './words';
import { font, type Theme } from '../theme/tokens';
import { useThemedStyles } from '../theme/theme';
import { FONT_CAP, useUi } from '../theme/responsive';

// The game's tray of items, on the prompts, drawing and guessing screens
// (WorkStage's tray slot, which is as tall as the tray ever is, so nothing
// moves when it changes). Its model is useItemTray's.
//
// At rest it's the items the player holds, each a round button with how many
// (ItemButton). Tapping one aimed at one player turns the tray into the
// targets, right where it was: the item picked up in front (✕ puts it back),
// a rule, then every other player's head (PigHead), those it can hit ringed,
// the rest faded with why. Tapping a head throws it, and the tray turns back.
// The drawing is never covered.
//
// More than fit scroll sideways, the last one in view cut in half at the
// edge (AvatarRow); the item picked up stays put. A name longer than its
// column is cut with "…": holding the head shows the whole name over the
// tray, and letting go throws nothing.

// The room a button or a head takes (dp), its disc and the room either side,
// which its name may use.
const COLUMN = 58;

// Why a head is faded, on its badge (rules.ts REFUSALS). None for a reason
// the row never shows (it only has players still in the round).
const BADGES: Partial<Record<Refusal, GlyphName>> = { done: 'check', hits: 'shield', away: 'away', low: 'timer' };

const stateOf = (slot: TraySlot, asking: string | null): ItemState =>
  asking === slot.item.id ? 'asking' : slot.why || asking ? 'off' : 'ready';

// What every row in the tray is laid out by (AvatarRow): a column COLUMN
// wide per button or head, a 44 dp disc in it, and its name under it.
function useRow() {
  const ui = useUi();
  const size = ui.sp(44);
  const col = ui.sp(COLUMN);
  const below = ui.sp(4) + ui.f(12) * 1.35;
  return { size, col, row: { aspect: col / size, maxH: size, minH: size, gap: 0, below } };
}

export function ItemTray({ tray }: { tray: TrayModel }) {
  const ui = useUi();
  const styles = useThemedStyles(makeStyles);
  const { row } = useRow();

  if (tray.aiming) return <AimRow tray={tray} aiming={tray.aiming} />;

  if (!tray.slots.length) {
    return (
      <View style={styles.fill}>
        <Text style={[styles.empty, { fontSize: ui.f(14) }]} maxFontSizeMultiplier={FONT_CAP} numberOfLines={2}>
          {NO_ITEMS}
        </Text>
      </View>
    );
  }

  const { slots, asking } = tray;
  return (
    <View style={styles.fill}>
      <AvatarRow
        {...row}
        count={slots.length}
        label="Your items"
        item={(i, { h }) => (
          <ItemButton
            item={slots[i].item}
            count={slots[i].count}
            state={stateOf(slots[i], asking)}
            size={h}
            onPress={() => tray.tap(slots[i].item.id)}
          />
        )}
      />
    </View>
  );
}

// The tray turned into the targets. Its own component, so the head held
// goes with it when it closes, even mid-press.
function AimRow({ tray, aiming }: { tray: TrayModel; aiming: NonNullable<TrayModel['aiming']> }) {
  const ui = useUi();
  const styles = useThemedStyles(makeStyles);
  const { size, col, row } = useRow();
  // The head held: its whole name shows over the tray.
  const [held, setHeld] = useState<string | null>(null);
  const { slot, targets } = aiming;
  const shown = targets.some((t) => t.name === held) ? held : null;
  return (
    <View style={[styles.aiming, { borderRadius: ui.sp(16), paddingHorizontal: ui.sp(8), gap: ui.sp(6) }]}>
      <View style={[styles.armed, { width: col }]}>
        <ItemButton item={slot.item} count={slot.count} state="armed" size={size} onPress={tray.putBack} />
      </View>
      <View style={[styles.rule, { marginVertical: ui.sp(6) }]} />
      <View style={styles.heads}>
        <AvatarRow
          {...row}
          count={targets.length}
          label={`Who to throw ${slot.item.label} at`}
          item={(i, { h }) => {
            const { name, why } = targets[i];
            return (
              <PigHead
                name={name}
                avatar={tray.avatars[name]}
                size={h}
                ring={name === shown ? 'solid' : why ? undefined : 'dashed'}
                faded={!!why}
                badge={why ? BADGES[why] : undefined}
                label={aimLabel(slot.item, name, why)}
                onPress={() => tray.aimAt(name)}
                onHold={() => setHeld(name)}
                onLetGo={() => setHeld(null)}
              />
            );
          }}
        />
      </View>
      {shown ? (
        <View pointerEvents="none" style={[styles.tipRow, { bottom: '100%', marginBottom: ui.sp(4) }]}>
          <View style={[styles.tip, { borderRadius: ui.sp(8), paddingVertical: ui.sp(6), paddingHorizontal: ui.sp(12) }]}>
            <Text style={[styles.tipText, { fontSize: ui.f(14) }]} maxFontSizeMultiplier={FONT_CAP} numberOfLines={1}>
              {shown}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    fill: { flex: 1, justifyContent: 'center' },
    empty: { color: t.textMuted, fontFamily: font.regular, textAlign: 'center' },
    // Turned into the targets: on the inset chip panel.
    aiming: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      overflow: 'visible',
      zIndex: 2,
      backgroundColor: t.chip,
      borderWidth: Math.max(1, t.edge),
      borderColor: t.chipBorder,
    },
    armed: { alignItems: 'center' },
    rule: { width: 1, alignSelf: 'stretch', backgroundColor: t.divider },
    heads: { flex: 1, minWidth: 0, alignSelf: 'stretch', justifyContent: 'center' },
    // The whole name of the head held, over the tray, its middle.
    tipRow: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
    tip: {
      backgroundColor: t.surface,
      borderWidth: Math.max(1, t.edge),
      borderColor: t.surfaceBorder,
      shadowColor: t.shadow,
      shadowOpacity: 0.16,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
      elevation: 4,
    },
    tipText: { color: t.surfaceText, fontFamily: font.bold },
  });
