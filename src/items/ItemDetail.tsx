import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Heading } from '../components/Heading';
import { Hint } from '../components/Hint';
import { useUi } from '../theme/responsive';
import type { Item } from './catalog';
import { ItemArt } from './ItemArt';
import { holding, whenUsed } from './words';

// One item, on its own: its picture, large, its name, what it does, when it
// can be used and how many the player has (or, with none, that it's coming
// soon, if it is: a development build can hold one before then). The
// Rewards screen's Items page shows the one whose card was tapped
// (app/rewards.tsx, catalog.ts GROUPS `show: 'item'`).
export function ItemDetail({ item, held }: { item: Item; held: number }) {
  const ui = useUi();
  return (
    <View style={[styles.box, { gap: ui.sp(10), maxWidth: ui.sp(360) }]}>
      <ItemArt item={item} size={ui.sp(88)} />
      <Heading size="h3">{item.label}</Heading>
      <Heading>{item.does}</Heading>
      <Hint>{whenUsed(item)}</Hint>
      <Hint>{item.soon && !held ? 'Coming soon.' : holding(held)}</Hint>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', alignSelf: 'center', alignItems: 'center' },
});
