import type { GlyphName } from '../components/Glyph';
import { ITEMS, type Item } from '../items/catalog';

// Everything a player can unlock, in one list. Rewards are earned by playing
// solo, never bought: there is no currency and no store. Every reward's art
// ships in the app; owning one only decides whether this player may USE it
// (anyone can see a color, sticker or outfit someone else is using).
//
// Ownership is kept on the phone (inventory.tsx), by id: a reward is owned
// once, for good, except an item, which is used up and won again, so the
// player holds a count of it (held.ts). An id is saved in AsyncStorage, so
// once a reward has shipped its id never changes; a label can. Ids are
// `<kind>.<name>`.
//
// To add a reward, add a line to its kind's list below. To add a kind of
// reward, add it to KINDS and give it a list (and a thumbnail in
// RewardThumb.tsx). This file is plain data with no React Native in it, so
// the previews build from it too (previews/_build-rewards.mjs).

// How hard a reward is to win. A solo run that banks more rounds draws from a
// higher tier: common at 3 wins, rare at 6, premium (unique prizes) for
// winning all 10 (src/arcade/engine.ts LADDER).
export type Tier = 'common' | 'rare' | 'premium';

// The kinds, in the order the Rewards screen lists them. `pick` is how an
// owned reward is used:
//   one — the player chooses one to wear or show (a theme, an outfit), and the
//         inventory remembers the choice; `none` names the default, what
//         shows with nothing chosen;
//   any — every one owned is available at once (brush colors, sticker packs,
//         tools, items), chosen in the moment.
// An outfit and a speech bubble dress the player's own pig: when they win a
// game, everyone sees it on the scoreboard (a tie lines up every winner's
// pig), saying what they wrote in the bubble (inventory.tsx bubbleText). No
// bubble is free: a player without one won shows none. A celebration plays
// over the scoreboard when this player wins a game outright (CELEBRATIONS,
// below).
export const KINDS = {
  theme: { label: 'Themes', glyph: 'palette', pick: 'one', none: 'Classic' },
  brush: { label: 'Brushes', glyph: 'brush', pick: 'any' },
  sticker: { label: 'Stickers', glyph: 'sticker', pick: 'any' },
  tool: { label: 'Tools', glyph: 'slider', pick: 'any' },
  outfit: { label: 'Outfits', glyph: 'hat', pick: 'one', none: 'No outfit' },
  bubble: { label: 'Speech bubbles', glyph: 'bubble', pick: 'one', none: 'No bubble' },
  celebration: { label: 'Celebrations', glyph: 'fireworks', pick: 'one', none: 'No celebration' },
  item: { label: 'Items', glyph: 'itemBox', pick: 'any' },
} as const satisfies Record<string, { label: string; glyph: GlyphName; pick: 'one' | 'any'; none?: string }>;

export type Kind = keyof typeof KINDS;

// The menu's Rewards rows that open a Rewards screen, each with just these
// kinds' tabs (app/rewards.tsx ?group=), named in the menu by the label, with
// the glyph beside it, in this order (src/components/MenuDrawer.tsx).
// Outfits, speech bubbles and celebrations are on the Rewards row before
// them, Your pig (app/pig.tsx).
// `go` names a button that opens the screen (homeOf, below). `show` is what
// fills the art pane, beside the cards: a drawing canvas to try out the
// brushes and stickers won ('canvas'); the home screen's pig, dressed as it
// is now, to see a theme on the whole pig ('pig'); or the item whose card was
// tapped, large, with what it does and how many the player has ('item').
export const GROUPS = {
  art: { label: 'Art supplies', glyph: 'brush', kinds: ['brush', 'sticker', 'tool'], go: 'See art supplies', show: 'canvas' },
  theme: { label: 'Themes', glyph: 'palette', kinds: ['theme'], go: 'See your themes', show: 'pig' },
  item: { label: 'Items', glyph: 'itemBox', kinds: ['item'], go: 'See your items', show: 'item' },
} as const satisfies Record<
  string,
  { label: string; glyph: GlyphName; kinds: readonly Kind[]; go: string; show: 'canvas' | 'pig' | 'item' }
>;

export type Group = keyof typeof GROUPS;

// The group a /rewards?group= link asks for, or Art supplies when it names
// none (or something that isn't a group, like `toString`).
export function groupOf(asked: string | string[] | undefined): Group {
  return typeof asked === 'string' && Object.prototype.hasOwnProperty.call(GROUPS, asked) ? (asked as Group) : 'art';
}

// Where a kind's rewards are kept: the Rewards screen for a GROUPS kind, or
// Your pig for what's put on the pig there (ON_THE_PIG); null for a kind
// added with nowhere to be seen yet. `path` is the route (the menu's Rewards
// rows, src/components/MenuDrawer.tsx) and `go` names a button that opens it
// (the payout's, src/arcade/PayoutScreen.tsx).
export type RewardsPath = '/pig' | `/rewards?group=${Group}`;

const ON_THE_PIG: readonly Kind[] = ['outfit', 'bubble', 'celebration'];

export function homeOf(kind: Kind): { path: RewardsPath; go: string } | null {
  for (const group of Object.keys(GROUPS) as Group[]) {
    if ((GROUPS[group].kinds as readonly Kind[]).includes(kind)) return { path: `/rewards?group=${group}`, go: GROUPS[group].go };
  }
  return ON_THE_PIG.includes(kind) ? { path: '/pig', go: 'Dress your pig' } : null;
}

// `soon` lists a reward before the feature that uses it is built: the Rewards
// screen shows it as coming soon, and nothing can award it yet. Remove the
// flag in the change that makes the reward work.
type Base = { id: string; label: string; tier: Tier; soon?: true };

export type ThemeReward = Base & { kind: 'theme' };
export type BrushReward = Base & { kind: 'brush'; color: string }; // ink on the white paper
export type StickerReward = Base & { kind: 'sticker' };
export type ToolReward = Base & { kind: 'tool' };
// Where an outfit goes on the pig. It wears one in each slot at once (a hat,
// sunglasses, a bow tie and something in its hoof), not two hats
// (inventory.tsx wear). 'hold' is a theme's held part's place too: one held
// takes the other's place, as a hat and a theme's hat do.
export const OUTFIT_SLOTS = ['head', 'eyes', 'neck', 'hold'] as const;
export type OutfitSlot = (typeof OUTFIT_SLOTS)[number];

export type OutfitReward = Base & { kind: 'outfit'; slot: OutfitSlot };
export type BubbleReward = Base & { kind: 'bubble' };
export type CelebrationReward = Base & { kind: 'celebration' };
export type ItemReward = Item & { kind: 'item' };
export type Reward = ThemeReward | BrushReward | StickerReward | ToolReward | OutfitReward | BubbleReward | CelebrationReward | ItemReward;

// The most a pig's speech bubble may say, in characters: about what fits on
// one line of the bubble on the scoreboard (the same cap as a name on the
// birthday cake).
export const BUBBLE_MAX = 24;

// Each kind's list, without its `kind` (added below).
type Entry<R extends Reward> = Omit<R, 'kind'>;

// Each one's art is a skin in src/theme/skins (index.ts UNLOCKABLE).
const THEMES: Entry<ThemeReward>[] = [
  { id: 'theme.railroad', label: 'Railroad', tier: 'premium' }, // src/theme/skins/railroad.ts
  { id: 'theme.paul', label: 'Paul', tier: 'premium' }, // src/theme/skins/paul.ts
  { id: 'theme.bobby', label: 'Bobby', tier: 'premium' }, // src/theme/skins/bobby.ts
  { id: 'theme.lukas', label: 'Lukas', tier: 'premium' }, // src/theme/skins/lukas.ts
  { id: 'theme.chris', label: 'Chris', tier: 'premium' }, // src/theme/skins/chris.ts
  { id: 'theme.ash', label: 'Ash', tier: 'premium' }, // src/theme/skins/ash.ts
];

// Colors drawn on the canvas's white paper, which is never themed, so each is
// dark enough to read as a line on white. Picked on the canvas (BrushPicker);
// a drawing names the brush of each stroke (src/lib/drawing.ts `inks`).
const BRUSHES: Entry<BrushReward>[] = [
  { id: 'brush.barnRed', label: 'Barn red', tier: 'common', color: '#C62828' },
  { id: 'brush.carrot', label: 'Carrot', tier: 'common', color: '#E8650A' },
  { id: 'brush.corn', label: 'Corn', tier: 'common', color: '#D9A300' },
  { id: 'brush.clover', label: 'Clover', tier: 'common', color: '#2E7D32' },
  { id: 'brush.pond', label: 'Pond', tier: 'common', color: '#1E6FD9' },
  { id: 'brush.grape', label: 'Grape', tier: 'common', color: '#6A1B9A' },
  { id: 'brush.pigPink', label: 'Pig pink', tier: 'common', color: '#E2577F' },
  { id: 'brush.mud', label: 'Mud', tier: 'common', color: '#6D4C41' },
];

// Packs of pre-drawn pictures a player can stamp onto the canvas in the main
// game, beside what they draw by hand. Owning a pack unlocks every sticker
// in it. The stickers in each are listed in src/stickers/art.ts.
const STICKERS: Entry<StickerReward>[] = [
  { id: 'sticker.eyes', label: 'Eyes', tier: 'rare' },
  { id: 'sticker.mouths', label: 'Mouths', tier: 'rare' },
  { id: 'sticker.hats', label: 'Hats', tier: 'rare' },
  { id: 'sticker.characters', label: 'Characters', tier: 'rare' },
];

// What a player draws with beyond the ink: each changes how the canvas works
// (DrawingBoard). Brush size puts a slider in the ink picker (BrushPicker)
// that sets how wide the lines are; a drawing gives each stroke's width
// (src/lib/drawing.ts `widths`).
export const BRUSH_SIZE = 'tool.brushSize';
const TOOLS: Entry<ToolReward>[] = [{ id: BRUSH_SIZE, label: 'Brush size', tier: 'premium' }];

// Worn by the pig on the scoreboard when this player wins. The art is in
// src/theme/skins/props.ts, placed by src/avatar/outfits.ts.
const OUTFITS: Entry<OutfitReward>[] = [
  { id: 'outfit.crown', label: 'Crown', tier: 'common', slot: 'head' },
  { id: 'outfit.topHat', label: 'Top hat', tier: 'common', slot: 'head' },
  { id: 'outfit.cowboyHat', label: 'Cowboy hat', tier: 'common', slot: 'head' },
  { id: 'outfit.chefHat', label: "Chef's hat", tier: 'common', slot: 'head' },
  { id: 'outfit.shades', label: 'Sunglasses', tier: 'common', slot: 'eyes' },
  { id: 'outfit.bowTie', label: 'Bow tie', tier: 'common', slot: 'neck' },
  { id: 'outfit.magicWand', label: 'Magic wand', tier: 'common', slot: 'hold' },
];

// The shape of the pig's speech bubble; the words in it are the player's own.
// The art is in src/theme/skins/props.ts (src/avatar/bubbles.ts).
const BUBBLES: Entry<BubbleReward>[] = [
  { id: 'bubble.speech', label: 'Speech', tier: 'rare' },
  { id: 'bubble.thought', label: 'Thought cloud', tier: 'rare' },
  { id: 'bubble.shout', label: 'Shout', tier: 'rare' },
  { id: 'bubble.heart', label: 'Heart', tier: 'rare' },
  { id: 'bubble.scroll', label: 'Royal scroll', tier: 'rare' },
];

// What plays over the scoreboard, for everyone in the room, when this player
// wins a game outright: on their own, at the end of the regular game. Not
// after a tie, settled by a Pig Off or shared: the Pig Off has its own
// fireworks, and a shared win has no one winner. The player chooses one on
// Your pig; it travels with their pig (src/avatar avatar.ts `celebrate`).
//   Fireworks: the win's fireworks over the whole scoreboard, then an encore
//              on a loop until everyone's left it (src/components/Fireworks.tsx);
//              no fall to black, unlike the Pig Off's.
//   Disco:     a mirror ball drops in from the top, turning, with beams of
//              colored light swinging across the screen and its spots sliding
//              over everything, until everyone's left (src/components/Disco.tsx).
//   Rave:      neon laser fans from the four corners sweeping on a beat, the
//              screen's edges glowing on it, glow sticks tumbling down; no
//              strobe (src/components/Rave.tsx).
//   Balloon:   a trap door opens in the top of the screen and a balloon drops
//              out with the player's own words on it (like the speech
//              bubble's: inventory.tsx balloonText), drifting down and away
//              (src/components/Balloon.tsx).
//   Doves:     a box in the bottom corner of the screen pops its lid and white
//              doves fly out of it, up and away off the top of the screen
//              (src/components/Doves.tsx).
// Each is drawn by src/components/Celebration.tsx.
export const BALLOON = 'celebration.balloon';
export const DOVES = 'celebration.doves';
export const FIREWORKS = 'celebration.fireworks';
export const DISCO = 'celebration.disco';
export const RAVE = 'celebration.rave';
const CELEBRATIONS: Entry<CelebrationReward>[] = [
  { id: BALLOON, label: 'Balloon', tier: 'common' },
  { id: DOVES, label: 'Doves', tier: 'rare' },
  { id: FIREWORKS, label: 'Fireworks', tier: 'premium' },
  { id: DISCO, label: 'Disco', tier: 'premium' },
  { id: RAVE, label: 'Rave', tier: 'premium' },
];

const tag = <R extends Reward>(kind: R['kind'], list: Entry<R>[]): R[] => list.map((r) => ({ ...r, kind }) as R);

// Every reward, grouped by kind in KINDS order.
export const REWARDS: Reward[] = [
  ...tag<ThemeReward>('theme', THEMES),
  ...tag<BrushReward>('brush', BRUSHES),
  ...tag<StickerReward>('sticker', STICKERS),
  ...tag<ToolReward>('tool', TOOLS),
  ...tag<OutfitReward>('outfit', OUTFITS),
  ...tag<BubbleReward>('bubble', BUBBLES),
  ...tag<CelebrationReward>('celebration', CELEBRATIONS),
  // One-time things to use in a multiplayer game, listed in src/items/catalog.ts.
  ...tag<ItemReward>('item', ITEMS),
];

const BY_ID = new Map(REWARDS.map((r) => [r.id, r]));

export const rewardById = (id: string): Reward | undefined => BY_ID.get(id);

// Whether an id is an item the catalog knows: one held by the count, not owned.
export const isItem = (id: string) => rewardById(id)?.kind === 'item';

// An outfit's slot, or undefined for an id that isn't an outfit.
export const slotOf = (id: string): OutfitSlot | undefined => {
  const r = rewardById(id);
  return r?.kind === 'outfit' ? r.slot : undefined;
};

// Outfit ids as the pig wears them: known outfits only, one per slot (the
// first given wins), in slot order (head first).
export function oneEach(ids: readonly string[]): string[] {
  const bySlot = new Map<OutfitSlot, string>();
  for (const id of ids) {
    const slot = slotOf(id);
    if (slot && !bySlot.has(slot)) bySlot.set(slot, id);
  }
  return OUTFIT_SLOTS.flatMap((s) => (bySlot.has(s) ? [bySlot.get(s)!] : []));
}

// A card standing for a pick-one kind's default (KINDS `none`): what shows
// with nothing chosen. Not a real reward: every player has it, and choosing
// it saves no id (inventory.tsx choose(kind, null)).
export function noneOf(kind: Kind): Reward | null {
  const label = (KINDS[kind] as { none?: string }).none;
  return label ? ({ id: `${kind}.none`, kind, label, tier: 'common' } as Reward) : null;
}

export const isNone = (r: Reward) => r.id === `${r.kind}.none`;

export const rewardsOf = <K extends Kind>(kind: K) => REWARDS.filter((r): r is Extract<Reward, { kind: K }> => r.kind === kind);
