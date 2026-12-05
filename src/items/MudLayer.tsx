import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { PIG_SPRITE, PigSprite } from '../components/PigSprite';
import { useReducedMotion } from '../theme/theme';
import { HOOFPRINTS, MUD_SPACE, SPLATS, WALKER } from './mudArt';
import { MUD, MUD_LIGHT } from './palette';

// Mud over a player's drawing, from a Mud item thrown at them: a muddy pig
// trots across the canvas from left to right, the mud showing behind it as
// it goes, and it stays till `until`, fading out at the end. On this screen
// only: the drawing handed in is the drawing as drawn. Laid over the canvas
// (DrawingBoard's `overlay`), so touches go through it to the drawing.
//
// It runs from `at` (when the phone heard it, by its clock), so a canvas
// that's drawn again part way through (the phone turned) carries on where
// it was. With reduce motion the mud is simply there, no pig.

const WALK_MS = 2500;
const FADE_MS = 800;
const NATIVE = Platform.OS !== 'web';
// Past the right edge the pig walks on, a share of the canvas, so it's gone.
const PAST = 20 / MUD_SPACE.w;

type Size = { w: number; h: number };

export function MudLayer({ at, until }: { at: number; until: number }) {
  const reduced = useReducedMotion();
  const [size, setSize] = useState<Size | null>(null);
  const walk = useRef(new Animated.Value(0)).current; // 0 → 1, across
  const opacity = useRef(new Animated.Value(1)).current;
  const [walking, setWalking] = useState(false);

  useEffect(() => {
    const now = Date.now();
    const done = reduced ? 1 : Math.min(1, Math.max(0, (now - at) / WALK_MS));
    walk.setValue(done);
    setWalking(done < 1);
    if (done < 1) {
      Animated.timing(walk, { toValue: 1, duration: (1 - done) * WALK_MS, easing: Easing.linear, useNativeDriver: NATIVE }).start(
        ({ finished }) => finished && setWalking(false)
      );
    }
    const left = until - now;
    opacity.setValue(Math.min(1, Math.max(0, left / FADE_MS)));
    if (left > 0) {
      Animated.timing(opacity, {
        toValue: 0,
        duration: Math.min(FADE_MS, left),
        delay: Math.max(0, left - FADE_MS),
        easing: Easing.in(Easing.quad),
        useNativeDriver: NATIVE,
      }).start();
    }
    return () => {
      walk.stopAnimation();
      opacity.stopAnimation();
    };
  }, [at, until, reduced, walk, opacity]);

  // Not drawn till the canvas has a size: the walk is worked out from it.
  const onLayout = (ev: LayoutChangeEvent) => {
    const { width: w, height: h } = ev.nativeEvent.layout;
    if (w > 0 && h > 0 && (!size || size.w !== w || size.h !== h)) setSize({ w, h });
  };

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity }]} onLayout={onLayout}>
      {size ? <Walk size={size} walk={walk} walking={walking} /> : null}
    </Animated.View>
  );
}

// The pig's walk across a canvas this size, and the mud it has left: the mud
// is in a window whose right edge follows the pig (WALKER.trail into it from
// its back), slid one way as the mud inside is slid back the other, so the
// mud stays put while more of it shows. Transforms only, so it runs on the
// native driver.
function Walk({ size: { w, h }, walk, walking }: { size: Size; walk: Animated.Value; walking: boolean }) {
  const pigW = WALKER.width * w;
  const { pigX, windowX, mudX } = useMemo(() => {
    const from = -pigW;
    const to = w * (1 + PAST);
    // The share of the walk at which the trail reaches the right edge: all
    // the mud shows from then on.
    const edgeFrom = from + WALKER.trail * w;
    const full = (w - edgeFrom) / (to - from);
    return {
      pigX: walk.interpolate({ inputRange: [0, 1], outputRange: [from, to] }),
      windowX: walk.interpolate({ inputRange: [0, full], outputRange: [edgeFrom - w, 0], extrapolate: 'clamp' }),
      mudX: walk.interpolate({ inputRange: [0, full], outputRange: [w - edgeFrom, 0], extrapolate: 'clamp' }),
    };
  }, [walk, w, pigW]);
  return (
    <>
      <Animated.View style={[styles.window, { width: w, height: h, transform: [{ translateX: windowX }] }]}>
        <Animated.View style={{ width: w, height: h, transform: [{ translateX: mudX }] }}>
          <Mud w={w} h={h} />
        </Animated.View>
      </Animated.View>
      {walking ? (
        <Animated.View style={[styles.pig, { top: WALKER.top * h, transform: [{ translateX: pigX }] }]}>
          <PigSprite walking muddy scale={pigW / PIG_SPRITE.w} />
        </Animated.View>
      ) : null}
    </>
  );
}

// The mud itself (mudArt.ts), drawn once for the canvas's size.
const Mud = memo(function Mud({ w, h }: Size) {
  return (
    <Svg width={w} height={h} viewBox={`0 0 ${MUD_SPACE.w} ${MUD_SPACE.h}`}>
      <G fill={MUD}>
        {SPLATS.map((s, i) => (
          <G key={`s${i}`}>
            <Path d={s.d} />
            {s.flecks.map((f, k) => (
              <Circle key={k} cx={f.cx} cy={f.cy} r={f.r} />
            ))}
            <Path d={s.shine} fill={MUD_LIGHT} opacity={0.7} />
          </G>
        ))}
        {HOOFPRINTS.map(({ x, y }) => (
          <G key={`h${x}`}>
            <Ellipse cx={x - 2.6} cy={y} rx={2.2} ry={3.6} />
            <Ellipse cx={x + 2.6} cy={y} rx={2.2} ry={3.6} />
          </G>
        ))}
      </G>
    </Svg>
  );
});

const styles = StyleSheet.create({
  window: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  pig: { position: 'absolute', left: 0 },
});
