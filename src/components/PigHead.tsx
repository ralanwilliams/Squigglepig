import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Glyph, type GlyphName } from './Glyph';
import { PIG_HEAD, PigFace } from './PigRoster';
import type { Avatar } from '../avatar/avatar';
import { font, type Theme } from '../theme/tokens';
import { useTheme, useThemedStyles } from '../theme/theme';
import { FONT_CAP, useUi } from '../theme/responsive';

// A player as just their head, to tap: their pig, dressed as they've dressed
// it (PigFace), cropped to its head and hat in a disc `size` across, with
// their name under it on one line, cut with "…" where it's wider than the
// column it's in (the most of it a screen reader doesn't need: it's told
// the whole name, in `label`). The game's tray shows one per player to aim
// an item at (src/items/ItemTray.tsx).
//
// `ring`: dashed, in the accent, round one that can be tapped; solid while
// it's held. `faded`, for one that can't, with a `badge` saying why (a
// glyph on a disc at its lower right, like PigRoster's ✓). `onHold` fires
// on a long press and `onLetGo` when the finger lifts, whether or not it
// held; a tap is `onPress`.
export function PigHead({
  name,
  avatar,
  size,
  ring,
  faded,
  badge,
  label,
  onPress,
  onHold,
  onLetGo,
}: {
  name: string;
  avatar?: Avatar | null;
  size: number;
  ring?: 'dashed' | 'solid';
  faded?: boolean;
  badge?: GlyphName;
  label: string;
  onPress: () => void;
  onHold?: () => void;
  onLetGo?: () => void;
}) {
  const ui = useUi();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  // The ring sits just outside the disc, inside the box drawn round it.
  const out = ui.sp(3);
  const ringW = ring === 'solid' ? ui.sp(3) : ui.sp(2);
  const r = size / 2 + out - ringW / 2;
  const badgeD = ui.sp(18);
  return (
    <Pressable
      style={[styles.head, { gap: ui.sp(4) }]}
      onPress={onPress}
      onLongPress={onHold}
      onPressOut={onLetGo}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!faded }}
      hitSlop={ui.sp(4)}
    >
      <View style={{ width: size, height: size }}>
        <View style={[styles.disc, { width: size, height: size, borderRadius: size / 2 }, faded && styles.faded]}>
          <PigFace avatar={avatar} w={size} window={PIG_HEAD} />
        </View>
        {ring ? (
          <View pointerEvents="none" style={[styles.ring, { left: -out, top: -out }]}>
            <Svg width={size + out * 2} height={size + out * 2}>
              <Circle
                cx={size / 2 + out}
                cy={size / 2 + out}
                r={r}
                fill="none"
                stroke={theme.accent}
                strokeWidth={ringW}
                strokeDasharray={ring === 'dashed' ? [ui.sp(4), ui.sp(3)] : undefined}
              />
            </Svg>
          </View>
        ) : null}
        {badge ? (
          <View
            style={[
              styles.badge,
              { width: badgeD, height: badgeD, borderRadius: badgeD / 2, right: -ui.sp(5), bottom: -ui.sp(3) },
            ]}
          >
            <Glyph name={badge} size={badgeD * 0.62} color={theme.background} weight={3} />
          </View>
        ) : null}
      </View>
      <Text
        style={[styles.name, ring === 'solid' && styles.held, faded && styles.fadedName, { fontSize: ui.f(12) }]}
        maxFontSizeMultiplier={FONT_CAP}
        numberOfLines={1}
        importantForAccessibility="no"
      >
        {name}
      </Text>
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    head: { width: '100%', alignItems: 'center' },
    disc: {
      overflow: 'hidden',
      backgroundColor: t.surface,
      borderWidth: Math.max(1, t.edge),
      borderColor: t.surfaceBorder,
    },
    faded: { opacity: 0.4 },
    ring: { position: 'absolute' },
    // Why it can't be hit: a disc in the link color, ringed in the background.
    badge: {
      position: 'absolute',
      backgroundColor: t.link,
      borderWidth: 2,
      borderColor: t.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    name: { maxWidth: '100%', paddingHorizontal: 2, color: t.text, fontFamily: font.medium },
    held: { fontFamily: font.bold },
    fadedName: { color: t.textMuted },
  });
