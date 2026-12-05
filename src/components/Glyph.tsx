import React from 'react';
import Svg, { Circle, G, Path } from 'react-native-svg';

// Line icons for the menu drawer and the licenses and rewards screens:
// round-capped strokes on a 24-unit grid, no fill, drawn in whatever color the
// caller passes (the theme's `link`, so they follow light / dark mode).
const GLYPHS = {
  menu: <Path d="M4 7h16M4 12h16M4 17h16" />,
  close: <Path d="M6 6l12 12M18 6L6 18" />,
  home: <Path d="M3.5 11.5L12 4.5l8.5 7M6 9.5v10h12v-10M10 19.5v-5.5h4v5.5" />, // a house: back to the home screen
  play: (
    <>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M10 8.5v7l6-3.5z" />
    </>
  ),
  feedback: <Path d="M4 5.5h16v10.5H9l-5 4zM8 9.5h8M8 12.5h5" />,
  star: <Path d="M12 3.6l2.55 5.2 5.75.83-4.16 4.05.98 5.72L12 16.7l-5.12 2.7.98-5.72L3.7 9.63l5.75-.83z" />,
  help: (
    <>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M9.6 9.4a2.5 2.5 0 1 1 3.5 2.3c-.7.35-1.1.8-1.1 1.6v.3M12 16.8v.01" />
    </>
  ),
  contrast: (
    <>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M12 3v18M12 7.5h5M12 11h6.6M12 14.5h6.3M12 18h4" />
    </>
  ),
  motion: (
    <>
      <Circle cx="16.5" cy="12" r="4.5" />
      <Path d="M3 8.5h7M2 12h6M3 15.5h7" />
    </>
  ),
  season: <Path d="M4 6h16v14H4zM4 10h16M8 3.5v4M16 3.5v4M12 12.6l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z" />, // a calendar with a star
  lock: <Path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" />, // a reward not yet won
  bell: <Path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5a2 2 0 0 0 4 0" />, // room notifications
  // One per kind of reward (src/rewards/catalog.ts KINDS).
  palette: (
    <>
      <Path d="M12 3.5c-5 0-9 3.8-9 8.5s4 8.5 9 8.5c1.4 0 2.1-1 1.6-2.1-.5-1.2.3-2.4 1.6-2.4H17c2.2 0 4-1.8 4-4 0-4.7-4-8.5-9-8.5z" />
      <Circle cx="7.6" cy="11.4" r=".6" />
      <Circle cx="10" cy="7.6" r=".6" />
      <Circle cx="14.6" cy="7.6" r=".6" />
    </>
  ),
  brush: <Path d="M19.5 4.5l-7.2 7.2M10.6 10.6l2.8 2.8M10.6 10.6c-2.4-.5-4.6 1.2-4.6 3.9 0 1.5-.9 2.7-2.5 3.4 3.4 1.8 7.9.7 9.2-2.4.5-1.3.4-2.5-.3-3.5" />,
  sticker: <Path d="M5 4h14v9l-7 7H5zM19 13h-5.5a1.5 1.5 0 0 0-1.5 1.5V20M9 9.5v.01M14 9.5v.01" />, // a sticker peeling at one corner
  slider: (
    <>
      <Path d="M3 12h6.5M14.5 12H21" />
      <Circle cx="12" cy="12" r="2.5" />
    </>
  ), // a slider's track and knob: tools
  hat: <Path d="M8 4.5h8V16H8zM4 16h16M8 12.5h8" />, // a top hat
  fence: <Path d="M5 20V8l1.5-2.5L8 8v12M10.5 20V8L12 5.5 13.5 8v12M16 20V8l1.5-2.5L19 8v12M3 11h18M3 16h18" />, // Pigpen
  truffle: <Path d="M7.5 8.5c.4-2.6 3.3-4.2 5.9-3.4 2.4-.6 4.9 1.2 5 3.7 1.7 1.4 1.8 4.1.2 5.6.2 2.6-2.2 4.6-4.7 4.1-1.8 1.5-4.6 1.3-6-.5-2.5-.2-4-2.9-3-5.2-.9-1.7-.2-3.8 1.6-4.3zM10 11v.01M14 10v.01M12.5 14v.01" />, // Truffle Hunter
  bubble: <Path d="M4 5h16v11H10.5L6 20v-4H4z" />, // the pig's speech bubble
  fireworks: <Path d="M12 3.5v4M12 16.5v4M3.5 12h4M16.5 12h4M6 6l2.8 2.8M15.2 15.2L18 18M18 6l-2.8 2.8M8.8 15.2L6 18" />, // a burst: the winner's celebrations
  itemBox: <Path d="M4.5 4.5h15v15h-15zM9.6 9.8a2.4 2.4 0 1 1 3.4 2.2c-.6.3-1 .9-1 1.6v.5M12 16.6v.01" />, // a box with a question mark: in-game items
  // Why a player can't be aimed at in the game's tray (src/items/ItemTray.tsx),
  // besides check (handed in).
  shield: <Path d="M12 3l7.5 3v5.5c0 4.4-3.1 8.1-7.5 9.5-4.4-1.4-7.5-5.1-7.5-9.5V6z" />, // hit as often as a player can be in a turn
  away: <Path d="M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10z" />, // a crescent moon: the app isn't open
  timer: (
    <>
      <Circle cx="12" cy="13.5" r="7.5" />
      <Path d="M10 3h4M12 3v3M12 13.5V10" />
    </>
  ), // a stopwatch: down to the last few seconds
  // The drawing board's controls on the canvas (CanvasControls.tsx: the zoom,
  // Clear · Undo, a sticker's controls), drawn in white.
  minus: <Path d="M5 12h14" />,
  plus: <Path d="M5 12h14M12 5v14" />,
  undo: <Path d="M8 5L3 10l5 5M3 10h11a6 6 0 0 1 6 6v3" />, // a left arrow whose tail turns down (not turnLeft's U)
  turnLeft: <Path d="M9 4L5 8l4 4M5 8h8a6 6 0 0 1 0 12H9" />,
  turnRight: <Path d="M15 4l4 4-4 4M19 8h-8a6 6 0 0 0 0 12h4" />,
  trash: <Path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6" />,
  check: <Path d="M5 12l5 5 9-10" />,
  chevron: <Path d="M9 6l6 6-6 6" />, // opens a screen in the app
  external: <Path d="M14 4h6v6M20 4l-8.5 8.5M18 14v6H4V6h6" />, // leaves the app
};

export type GlyphName = keyof typeof GLYPHS;

export function Glyph({
  name,
  size,
  color,
  weight = 2,
}: {
  name: GlyphName;
  size: number;
  color: string;
  weight?: number; // stroke width, in grid units
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G fill="none" stroke={color} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round">
        {GLYPHS[name]}
      </G>
    </Svg>
  );
}
