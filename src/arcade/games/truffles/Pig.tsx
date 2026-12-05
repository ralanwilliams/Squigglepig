import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform } from 'react-native';
import { SOUNDS } from '../../../assets/assets';
import { playSound } from '../../../lib/sound';
import { PIG_SPRITE } from '../../../components/PigSprite';
import { PIG, standAt, type Spot } from './layout';

// The little pig that trots to each truffle found and snuffles it up
// (PigSprite, src/components/PigSprite.tsx), dipping its head to it. The
// dip runs on the JS driver (SVG can't take the native one), a frame at a
// time for half a second.
//
// usePigWalk keeps the queue: a find goes on it at once (the tap has already
// marked the truffle), and the pig works through them in order, walking over
// so its snout is at the truffle, snuffling, and only then moving on (its
// size, pace and where it stops are layout.ts PIG and standAt, which the
// round's timing is worked out from). With
// reduced motion it doesn't walk or dip its head, but it takes as long: it
// waits out the walk where it is, then it's there, so the route the taps
// make costs the same time either way.

const SNUFFLE_MS = 520;
const NATIVE = Platform.OS !== 'web';
const W = PIG_SPRITE.w;

// The pig's walk through the finds. `spots` are where it may be sent (the
// truffles, then any empty piles); `onEat(i)` is called as the pig snuffles
// spot i up (or noses through it). `s` is the UI scale, `speed` its trot in
// dp a second before it. `stand` is where it's standing, once it's there.
export function usePigWalk(
  spots: Spot[],
  start: { x: number; y: number },
  s: number,
  reduced: boolean,
  onEat: (i: number) => void,
  speed = PIG.speed
) {
  const scale = (PIG.len * s) / W;
  const place = (p: { x: number; y: number }) => ({ x: p.x - (W / 2) * scale, y: p.y - 26 * scale });
  const pos = useRef(new Animated.ValueXY(place(start))).current;
  const head = useRef(new Animated.Value(0)).current;
  const at = useRef(start);
  const [stand, setStand] = useState(start);
  const queue = useRef<number[]>([]);
  const busy = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [facing, setFacing] = useState<1 | -1>(1);
  const [walking, setWalking] = useState(false);
  const eat = useRef(onEat);
  eat.current = onEat;
  const live = useRef({ spots, reduced, s, speed });
  live.current = { spots, reduced, s, speed };

  // A new field (the phone turned, so the truffles moved): start over from
  // the middle, the queue kept.
  const startKey = `${Math.round(start.x)},${Math.round(start.y)}`;
  useEffect(() => {
    at.current = start;
    setStand(start);
    pos.setValue(place(start));
  }, [startKey]);

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
      pos.stopAnimation();
      head.stopAnimation();
    },
    [pos, head]
  );

  const later = (ms: number, fn: () => void) => {
    timers.current.push(setTimeout(fn, ms));
  };

  const next = () => {
    const i = queue.current.shift();
    if (i === undefined) {
      busy.current = false;
      return;
    }
    busy.current = true;
    const { spots: list, reduced: still, s: k, speed: v } = live.current;
    const t = list[i];
    if (!t) return next();
    const { dir, ...to } = standAt(at.current, t, k);
    const ms = Math.max(PIG.minWalk, Math.hypot(to.x - at.current.x, to.y - at.current.y) / (v * k)) * 1000;
    at.current = to;
    setFacing(dir);
    const arrive = () => {
      setWalking(false);
      setStand(to);
      playSound(SOUNDS.grunt, 0.15);
      if (!still) {
        Animated.sequence(
          [1, 0.25, 1, 0].map((v) => Animated.timing(head, { toValue: v, duration: SNUFFLE_MS / 4, useNativeDriver: false }))
        ).start();
      }
      later(PIG.eatAt * 1000, () => eat.current(i));
      later(PIG.rest * 1000, next);
    };
    if (still) {
      later(ms, () => {
        pos.setValue(place(to));
        arrive();
      });
      return;
    }
    setWalking(true);
    Animated.timing(pos, { toValue: place(to), duration: ms, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }).start(({ finished }) => {
      if (finished) arrive();
    });
  };

  const go = (i: number) => {
    queue.current.push(i);
    if (!busy.current) next();
  };

  return { go, pos, head, facing, walking, scale, stand };
}
