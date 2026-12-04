import React from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { font } from '../theme/tokens';
import type { Item } from './catalog';
import { lookOf, type Look } from './look';

// An item's picture, `size` dp square, the same on every screen that shows
// one: its card on the Rewards screen and the payout (through RewardThumb),
// its Items page, and the game's. Which picture is worked out from what the
// item does (look.ts), so a new item that does what one already does needs
// nothing here.
//
// Drawn on a 24 × 24 grid, in fixed colors with a dark outline, like a
// sticker, so an item looks the same on every theme, light or dark.
const INK = '#1A1A1A';
const MUD = '#6B4A2B';
const SNOUT = '#F9BCCB';
const SAUSAGE = '#C8643F';
const BOLT = '#FFC83D';
const GAIN = '#1B7F3A'; // white on it is 5.1:1
const LOSS = '#C62828'; // white on it is 5.6:1

export function ItemArt({ item, size }: { item: Pick<Item, 'aim' | 'effect'>; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {draw(lookOf(item))}
    </Svg>
  );
}

// Typed, so a look added to look.ts without its art here doesn't build.
function draw(look: Look): React.ReactElement {
  switch (look.art) {
    case 'mud':
      return <MudArt />;
    case 'sausage':
      return <SausageArt />;
    case 'bolt':
      return <BoltArt />;
    case 'clock':
      return <ClockArt gain={look.gain} face={look.face} />;
  }
}

// A splat of mud, flecks flying off it, with a pig's snout in the middle.
function MudArt() {
  return (
    <>
      <G fill={MUD}>
        <Path d="M21.6 11.4Q22.2 14 20.4 17.4 18.6 20.9 16.7 21.7 14.9 22.5 12.1 20.5 9.3 18.5 6.3 18.7 3.3 19 3.8 14.4 4.2 9.8 5.2 8.3 6.1 6.9 8.7 5.1 11.3 3.4 14 5 16.6 6.6 18.8 7.7 21 8.8 21.6 11.4Z" />
        <Circle cx={3.2} cy={5} r={1.6} />
        <Circle cx={20.8} cy={4.4} r={1.3} />
        <Circle cx={21} cy={20.5} r={1.4} />
      </G>
      <Ellipse cx={12} cy={13.4} rx={4} ry={3} fill={SNOUT} stroke={INK} strokeWidth={1.1} />
      <Ellipse cx={10.6} cy={13.4} rx={0.7} ry={1.1} fill={INK} />
      <Ellipse cx={13.4} cy={13.4} rx={0.7} ry={1.1} fill={INK} />
    </>
  );
}

// A sausage on the slant, tied at both ends, with a shine along it.
function SausageArt() {
  return (
    <G transform="rotate(-35 12 12)">
      <Path d="M1.3 12h1.6M21.1 12h1.6" stroke={INK} strokeWidth={1.4} strokeLinecap="round" />
      <Rect x={2.8} y={8.2} width={18.4} height={7.6} rx={3.8} fill={SAUSAGE} stroke={INK} strokeWidth={1.3} />
      <Path d="M6.5 10.4h9" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={1.3} strokeLinecap="round" />
    </G>
  );
}

function BoltArt() {
  return <Path d="M14 1.5L4.5 13.5h6L8.5 22.5 19.5 9.5h-6.2l.7-8z" fill={BOLT} stroke={INK} strokeWidth={1.3} strokeLinejoin="round" />;
}

// A stopwatch, its button on top, with the seconds on its face: smaller type
// for a face with more than a sign and two digits.
function ClockArt({ gain, face }: { gain: boolean; face: string }) {
  return (
    <>
      <Rect x={10} y={1.6} width={4} height={3} rx={1} fill={INK} />
      <Circle cx={12} cy={13.6} r={9} fill={gain ? GAIN : LOSS} stroke={INK} strokeWidth={1.3} />
      <SvgText x={12} y={16.6} textAnchor="middle" fontSize={face.length > 3 ? 6.5 : 8.4} fontFamily={font.bold} fill="#FFFFFF">
        {face}
      </SvgText>
    </>
  );
}
