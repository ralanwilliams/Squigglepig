// The mud a Muddy Pig leaves over a player's drawing (MudLayer.tsx), as
// shapes on the canvas: lumpy splats along the pig's walk, flecks round each,
// and its hoofprints. Worked out once, the same every time (a seeded random),
// in a 408 × 306 space laid over the canvas (its 4:3). From the previews' mud
// (previews/_items.js mudLayer). No React, so it's tested on its own
// (tests/item-effects.test.ts).

export const MUD_SPACE = { w: 408, h: 306 };

// The pig's walk, from off the left edge to off the right: the row it walks
// along (its top) and how wide it is, as shares of the canvas, and how far
// into it (from its back) the mud it leaves reaches.
export const WALKER = { top: 134 / MUD_SPACE.h, width: 100 / MUD_SPACE.w, trail: 24 / MUD_SPACE.w };

type Dot = { cx: number; cy: number; r: number };
export type Splat = { d: string; flecks: Dot[]; shine: string };
export type Hoofprint = { x: number; y: number };

// A random sequence from a seed: the same seed, the same numbers.
function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// A splat: a lumpy closed curve round (cx, cy) about r across, as an SVG
// path, smoothed through the midpoints of its lobes.
export function blob(cx: number, cy: number, r: number, seed: number, lobes = 9): string {
  const rand = seeded(seed);
  const pts: [number, number][] = [];
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2 + rand() * 0.4;
    const rr = r * (0.62 + rand() * 0.5);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  const mid = (p: [number, number], q: [number, number]) => `${((p[0] + q[0]) / 2).toFixed(1)} ${((p[1] + q[1]) / 2).toFixed(1)}`;
  let d = `M${mid(pts[lobes - 1], pts[0])}`;
  for (let j = 0; j < lobes; j++) d += ` Q${pts[j][0].toFixed(1)} ${pts[j][1].toFixed(1)} ${mid(pts[j], pts[(j + 1) % lobes])}`;
  return `${d}Z`;
}

// Where the splats land along the walk, and how big.
const SPOTS = [
  { x: 30, y: 176, r: 18 },
  { x: 72, y: 150, r: 24 },
  { x: 112, y: 192, r: 22 },
  { x: 152, y: 140, r: 30 },
  { x: 192, y: 198, r: 34 },
  { x: 216, y: 118, r: 28 },
  { x: 252, y: 168, r: 30 },
  { x: 296, y: 202, r: 22 },
  { x: 330, y: 140, r: 24 },
  { x: 374, y: 184, r: 20 },
];

export const SPLATS: Splat[] = SPOTS.map(({ x, y, r }, i) => {
  const rand = seeded(i * 97 + 13);
  const flecks: Dot[] = [];
  for (let k = 0; k < 4; k++) {
    const a = rand() * Math.PI * 2;
    const d = r * (1.15 + rand() * 0.5);
    flecks.push({ cx: x + Math.cos(a) * d, cy: y + Math.sin(a) * d, r: 2 + rand() * 3 });
  }
  return { d: blob(x, y, r, i + 3, 11), flecks, shine: blob(x - r * 0.15, y - r * 0.2, r * 0.45, i + 40, 8) };
});

// A pair of hoofprints every 28 units along the walk (the middle between
// them), the pairs a little up and down in turn.
export const HOOFPRINTS: Hoofprint[] = Array.from({ length: 14 }, (_, i) => ({ x: 18 + i * 28, y: 206 + (i % 2) * 9 }));
