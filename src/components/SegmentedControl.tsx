import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { font, type Theme } from '../theme/tokens';
import { useThemedStyles } from '../theme/theme';
import { FONT_CAP, useUi } from '../theme/responsive';

// A choice of a few, side by side in a pill (Create's Party game / Two
// player), in the look of the lobby's points-to-win stepper (app/lobby.tsx
// pill, step): the one chosen raised in the surface color, its label bold in
// the link color; the others flat, in the muted text color. A tap chooses
// (`onChange`). The pill is 44dp tall, so every choice is a full tap target,
// and the choices share its width equally. In high contrast the pill and the
// chosen one are outlined (the theme's `edge`). A screen reader hears a radio
// group called `label`, each choice saying whether it's the one chosen.
export type Segment<T extends string> = { value: T; label: string };

export function SegmentedControl<T extends string>({
  label,
  segments,
  value,
  onChange,
}: {
  label: string;
  segments: readonly Segment<T>[];
  value: NoInfer<T>;
  // Typed by the segments alone, so a state setter can be passed as it is.
  onChange: (value: NoInfer<T>) => void;
}) {
  const ui = useUi();
  const styles = useThemedStyles(makeStyles);
  const inset = ui.sp(3);
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[styles.pill, { padding: inset, gap: ui.sp(2), minHeight: ui.sp(44) }]}
    >
      {segments.map((s) => {
        const on = s.value === value;
        return (
          <Pressable
            key={s.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(s.value)}
            hitSlop={{ top: inset, bottom: inset }}
            style={({ pressed }) => [
              styles.segment,
              { minHeight: ui.sp(38), paddingHorizontal: ui.sp(10), opacity: pressed ? 0.6 : 1 },
              on && styles.on,
            ]}
          >
            <Text
              style={[on ? styles.onText : styles.offText, { fontSize: ui.f(14) }]}
              maxFontSizeMultiplier={FONT_CAP}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {s.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    pill: {
      flexDirection: 'row',
      backgroundColor: t.surfaceInset,
      borderRadius: 999,
      borderWidth: t.edge,
      borderColor: t.surfaceBorder,
    },
    segment: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
    on: {
      backgroundColor: t.surface,
      borderWidth: t.edge,
      borderColor: t.link,
      shadowColor: t.shadow,
      shadowOpacity: 0.12,
      shadowRadius: 2,
      shadowOffset: { width: 0, height: 1 },
      elevation: 1,
    },
    onText: { fontFamily: font.bold, color: t.link },
    offText: { fontFamily: font.medium, color: t.textMuted },
  });
