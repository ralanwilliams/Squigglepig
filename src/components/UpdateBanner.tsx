import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Glyph } from './Glyph';
import { TextLink } from './TextLink';
import { font, type Theme } from '../theme/tokens';
import { useTheme, useThemedStyles } from '../theme/theme';
import { FONT_CAP, useUi } from '../theme/responsive';

// A quiet line saying a newer version is in the store: the words, an Update
// link that opens the store, and a ✕ that puts it away. Recessed and muted,
// like ButtonNote, so it doesn't compete with the buttons around it. It only
// draws; whether it shows and what its actions do come from the caller
// (src/lib/useUpdateNotice.ts on the home screen).
export function UpdateBanner({ onUpdate, onDismiss }: { onUpdate: () => void; onDismiss: () => void }) {
  const ui = useUi();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.row,
        { minHeight: ui.sp(44), paddingLeft: ui.sp(14), paddingRight: ui.sp(4), borderRadius: ui.sp(8), gap: ui.sp(8) },
      ]}
    >
      <Text style={[styles.text, { fontSize: ui.f(14) }]} maxFontSizeMultiplier={FONT_CAP}>
        A new version is available.
      </Text>
      <TextLink label="Update" spoken="Update the app" onPress={onUpdate} role="link" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss update notice"
        onPress={onDismiss}
        hitSlop={8}
        style={({ pressed }) => [styles.close, { width: ui.sp(40), height: ui.sp(40), opacity: pressed ? 0.6 : 1 }]}
      >
        <Glyph name="close" size={ui.sp(18)} color={theme.link} />
      </Pressable>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: { width: '100%', flexDirection: 'row', alignItems: 'center', backgroundColor: t.surfaceInset },
    text: { flex: 1, color: t.textMuted, fontFamily: font.medium },
    close: { alignItems: 'center', justifyContent: 'center' },
  });
