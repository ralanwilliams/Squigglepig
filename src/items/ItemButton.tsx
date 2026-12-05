import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Item } from './catalog';
import { ItemArt } from './ItemArt';
import { font, type Theme } from '../theme/tokens';
import { useThemedStyles } from '../theme/theme';
import { FONT_CAP, useUi } from '../theme/responsive';

// One item in the game's tray (ItemTray.tsx): its picture on a round button
// `size` across, how many the player holds on a badge at its corner, and its
// short name under it. As it stands:
//   ready  — it can be used: tap to use it, or to pick it up and aim it;
//   off    — it can't be used now: faded, without its count (a tap says why);
//   armed  — picked up to aim: ringed in the accent, ✕ in place of its count
//            (a tap puts it back);
//   asking — asked for, and waiting on the keeper's answer: ringed.
export type ItemState = 'ready' | 'off' | 'armed' | 'asking';

export function ItemButton({
  item,
  count,
  state,
  size,
  onPress,
}: {
  item: Item;
  count: number;
  state: ItemState;
  size: number;
  onPress: () => void;
}) {
  const ui = useUi();
  const styles = useThemedStyles(makeStyles);
  const ringed = state === 'armed' || state === 'asking';
  const badge = ui.sp(20);
  const label =
    state === 'armed'
      ? `Put ${item.label} back`
      : state === 'asking'
        ? `${item.label}, on its way`
        : `${item.label}, ${count}${state === 'off' ? ', can’t be used now' : ''}`;
  return (
    <Pressable
      style={[styles.slot, { gap: ui.sp(2) }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: state === 'off' || state === 'asking' }}
    >
      <View
        style={[
          styles.button,
          { width: size, height: size, borderRadius: size / 2 },
          ringed && [styles.ringed, { borderWidth: ui.sp(3) }],
          state === 'off' && styles.off,
        ]}
      >
        <ItemArt item={item} size={size * 0.7} />
        {state !== 'off' ? (
          <View
            style={[
              styles.badge,
              state === 'armed' && styles.armedBadge,
              { minWidth: badge, height: badge, borderRadius: badge / 2, top: -ui.sp(5), right: -ui.sp(7), paddingHorizontal: ui.sp(5) },
            ]}
          >
            <Text style={[styles.count, state === 'armed' && styles.armedCount, { fontSize: ui.f(11) }]} maxFontSizeMultiplier={1}>
              {state === 'armed' ? '✕' : count}
            </Text>
          </View>
        ) : null}
      </View>
      <Text
        style={[styles.name, ringed && styles.bold, { fontSize: ui.f(12) }]}
        maxFontSizeMultiplier={FONT_CAP}
        numberOfLines={1}
        importantForAccessibility="no"
      >
        {item.short}
      </Text>
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    slot: { width: '100%', alignItems: 'center' },
    // On the surface color, like a card, so the art reads on any theme.
    button: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.surface,
      borderWidth: Math.max(1, t.edge),
      borderColor: t.surfaceBorder,
      shadowColor: t.shadow,
      shadowOpacity: 0.16,
      shadowRadius: 3,
      shadowOffset: { width: 0, height: 1 },
      elevation: 2,
    },
    ringed: { borderColor: t.accent },
    off: { opacity: 0.4, shadowOpacity: 0, elevation: 0 },
    // How many: PigRoster's ✓ colors.
    badge: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.link,
      borderWidth: 2,
      borderColor: t.background,
    },
    armedBadge: { backgroundColor: t.accent },
    count: { color: t.background, fontFamily: font.bold },
    armedCount: { color: t.accentText },
    name: { maxWidth: '100%', paddingHorizontal: 2, color: t.text, fontFamily: font.medium },
    bold: { fontFamily: font.bold },
  });
