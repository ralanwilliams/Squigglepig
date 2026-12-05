import React, { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { MUD, MUD_LIGHT } from '../items/palette';

// A little pig drawn side on, facing right, in the app pig's pink and black
// line, on a PIG_SPRITE grid (62 × 44), `scale` times that in dp. Walking,
// its legs swing in diagonal pairs and its body bobs. Its head is a group of
// its own, so it can dip (`head`: 0 up, 1 down), followed on the JS side
// (SVG can't take the native driver). Muddy, it's caked in mud: the Muddy
// Pig of the in-game Mud item (src/items/MudLayer.tsx).
//
// The arcade's Truffle Hunter and Pig Pen walk it about (usePigWalk,
// src/arcade/games/truffles/Pig.tsx).

export const PIG_SPRITE = { w: 62, h: 44 };
const INK = '#1a1a1a';
const PINK = '#F6A0B5';
const PINK_DARK = '#E3879E';
const STEP_MS = 110; // each swap of the legs while walking
const NECK = { x: 42, y: 22 }; // where the head turns, on the grid
const DIP = 16; // degrees, the head all the way down

function Leg({ x, swing, color }: { x: number; swing: number; color: string }) {
  return (
    <G transform={`rotate(${swing} ${x + 2.3} 27)`}>
      <Rect x={x} y={27} width={4.6} height={14} rx={1.6} fill={color} stroke={INK} strokeWidth={1.4} />
      <Rect x={x} y={38.6} width={4.6} height={3} rx={1} fill={INK} />
    </G>
  );
}

// The head's dip, in degrees, followed from `head` on the JS side so the
// head can stay in the body's drawing: rotating a separate layer over it lost
// the head on device. No `head`, no dip.
function useTilt(head?: Animated.Value) {
  const [tilt, setTilt] = useState(0);
  useEffect(() => {
    if (!head) return;
    const id = head.addListener(({ value }) => setTilt(value * DIP));
    return () => head.removeListener(id);
  }, [head]);
  return tilt;
}

// The pig's swinging legs, a step at a time while it walks.
function useStep(walking: boolean) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!walking) {
      setStep(0);
      return;
    }
    const id = setInterval(() => setStep((s) => s + 1), STEP_MS);
    return () => clearInterval(id);
  }, [walking]);
  return step;
}

export function PigSprite({
  walking,
  facing = 1,
  head,
  scale,
  muddy,
}: {
  walking: boolean;
  facing?: 1 | -1;
  head?: Animated.Value;
  scale: number;
  muddy?: boolean;
}) {
  const step = useStep(walking);
  const tilt = useTilt(head);
  // Diagonal pairs swing together; the body bobs on each step.
  const a = walking ? (step % 2 ? 24 : -24) : 0;
  const bob = walking && step % 2 ? -1.2 : 0;
  const w = PIG_SPRITE.w * scale;
  const h = PIG_SPRITE.h * scale;
  const far = muddy ? MUD : PINK_DARK;
  const near = muddy ? MUD_LIGHT : PINK;
  return (
    <View style={{ width: w, height: h, transform: [{ scaleX: facing }, { translateY: bob * scale }] }}>
      <Svg width={w} height={h} viewBox={`0 0 ${PIG_SPRITE.w} ${PIG_SPRITE.h}`}>
        <Path d="M11 21c-5 0-7-4-5-7s5-1 4 2-3 3-5 2" fill="none" stroke={INK} strokeWidth={1.5} strokeLinecap="round" />
        <Leg x={19} swing={-a} color={far} />
        <Leg x={41} swing={a} color={far} />
        <Leg x={13} swing={a} color={near} />
        <Leg x={35} swing={-a} color={near} />
        <Ellipse cx={29} cy={23} rx={19} ry={11.5} fill={PINK} stroke={INK} strokeWidth={1.6} />
        <Ellipse cx={25} cy={17} rx={9} ry={3} fill="#ffffff" opacity={0.35} />
        {muddy ? (
          <G fill={MUD}>
            <Path d="M12 25c2-5 9-6 12-2s0 9-5 8-9-2-7-6z" />
            <Ellipse cx={33} cy={30.5} rx={7} ry={3.4} />
            <Circle cx={29} cy={15.5} r={2.6} />
            <Circle cx={21} cy={16.5} r={1.4} />
            <Path d="M38 30.5q1 4 0 5.5q-1-2 0-5.5z" />
          </G>
        ) : null}
        <G transform={`rotate(${tilt} ${NECK.x} ${NECK.y})`}>
          <Path d="M45 9L50 2L53 11Z" fill={PINK_DARK} stroke={INK} strokeWidth={1.3} strokeLinejoin="round" />
          <Circle cx={47} cy={18} r={10.5} fill={PINK} stroke={INK} strokeWidth={1.6} />
          <Path d="M41 10L42 1L49 8Z" fill={PINK} stroke={INK} strokeWidth={1.3} strokeLinejoin="round" />
          {muddy ? (
            <G fill={MUD}>
              <Ellipse cx={44} cy={23.5} rx={3.8} ry={2.6} />
              <Circle cx={51} cy={10} r={1.5} />
              <Circle cx={40.5} cy={17} r={1.2} />
            </G>
          ) : (
            <Circle cx={46} cy={22} r={2.4} fill={PINK_DARK} opacity={0.7} />
          )}
          <Circle cx={50} cy={14.5} r={1.3} fill={INK} />
          <Ellipse cx={57} cy={19.5} rx={3.8} ry={5} fill="#F9BCCB" stroke={INK} strokeWidth={1.5} />
          <Ellipse cx={57.6} cy={17.8} rx={0.7} ry={1.1} fill={INK} />
          <Ellipse cx={57.6} cy={21.4} rx={0.7} ry={1.1} fill={INK} />
        </G>
      </Svg>
    </View>
  );
}
