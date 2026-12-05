import type { Cell, Chain, Phase } from './rules';
import { cleanName, cleanPhrase } from '../lib/text';
import { AIMS, EFFECTS, type Aim, type Effect } from '../items/catalog';
import type { Ask, Play } from '../items/plays';
import { REFUSALS, type Refusal } from '../items/rules';

// What arrives on a room's live channel, read defensively. The channel only
// lets the room's members in (supabase/rooms.sql), but a member could be
// running a changed copy of the app and send anything: text past the text
// boxes' limits, a list where a number goes, nothing at all. Each reader here
// takes whatever came and gives back something of the right shape, with
// names and phrases cleaned (src/lib/text.ts) and numbers kept in sensible
// bounds, or null when there's nothing usable, which the handler ignores.
// The channel (./game/channel.ts) wraps every handler too, so even a message these don't foresee
// can't throw and close the app.

// Generous ceilings, far past any real game, so nothing real is cut.
const MAX_PLAYERS = 100; // names in a roster, chains in a round
const MAX_STAGES = 200; // cells in a chain
const MAX_TARGET = 99; // the points-to-win stepper
// A drawing is small JSON (src/lib/drawing.ts); one bigger than this is junk
// and counts as blank.
const MAX_DRAWING = 1_000_000;

const PHASES: Phase[] = ['lobby', 'prompts', 'draw', 'caption', 'reveal', 'pigoff', 'gameover'];

type Obj = Record<string, unknown>;
export const asObj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});

export function asInt(v: unknown, min: number, max: number): number | null {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null;
}

const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);

export const asNames = (v: unknown): string[] => list(v, MAX_PLAYERS).map(cleanName).filter(Boolean);

export const asIndex = (v: unknown) => asInt(v, 0, MAX_PLAYERS);
// The round a game message belongs to; null from an app that doesn't say.
export const asRound = (v: unknown) => asInt(v, 0, 100_000);
export const asStage = (v: unknown) => asInt(v, 0, MAX_STAGES);
export const asTarget = (v: unknown) => asInt(v, 1, MAX_TARGET);

// Lists matched to the roster by position (a round's roster, its chains): one
// bad entry would move everyone after it onto someone else's turn, so the
// whole list is refused instead.
function strict<T>(v: unknown, read: (x: unknown) => T | null): T[] | null {
  if (!Array.isArray(v) || v.length > MAX_PLAYERS) return null;
  const out = v.map(read);
  return out.every((x) => x !== null) ? (out as T[]) : null;
}
export const asRoster = (v: unknown) => strict(v, (x) => cleanName(x) || null);

// A turn. Empty guesses and blank drawings are real turns (they score), so
// they come through; only something that isn't a turn at all is null.
export function asCell(v: unknown): Cell | null {
  const c = asObj(v);
  const author = cleanName(c.author);
  const marks = {
    ...(c.skip === true ? { skip: true as const } : {}),
    ...(c.left === true ? { left: true as const } : {}),
  };
  if (c.kind === 'prompt') {
    const text = cleanPhrase(c.text);
    return text ? { kind: 'prompt', text, author } : null;
  }
  if (c.kind === 'drawing') {
    const data = typeof c.data === 'string' && c.data.length <= MAX_DRAWING ? c.data : '';
    return { kind: 'drawing', data, author, ...marks };
  }
  if (c.kind === 'caption') return { kind: 'caption', text: cleanPhrase(c.text), author, ...marks };
  return null;
}

// Cells in a chain keep their places: a turn not yet handed in is a gap
// (null), which every reader of a chain already passes over.
export const asCells = (v: unknown): Cell[] => list(v, MAX_STAGES).map(asCell) as Cell[];

// A chain starts from its prompt; one with no cells at all is a chain whose
// owner hasn't handed their prompt in yet (the round's prompts stage).
export function asChain(v: unknown): Chain | null {
  const cells = asCells(asObj(v).cells);
  return cells.length === 0 || cells[0]?.kind === 'prompt' ? { cells } : null;
}
export const asChains = (v: unknown) => strict(v, asChain);

// The judge's ✓ / ✗ by cell index.
export function asRulings(v: unknown): Record<number, boolean> {
  const out: Record<number, boolean> = {};
  for (const [k, r] of Object.entries(asObj(v))) {
    const i = Number(k);
    if (Number.isInteger(i) && i >= 0 && i <= MAX_STAGES && typeof r === 'boolean') out[i] = r;
  }
  return out;
}

function asScores(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, n] of Object.entries(asObj(v)).slice(0, MAX_PLAYERS)) {
    const name = cleanName(k);
    if (name && typeof n === 'number' && Number.isFinite(n)) out[name] = Math.max(-9999, Math.min(9999, Math.round(n)));
  }
  return out;
}

const asTime = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

// ---- Pig Off (./rules) ----
// A drawing from memory: its strokes, SVG paths in drawing units (as the
// solo game's DrawPad makes them). Anything else, or past these, is dropped.
const MAX_STROKES = 400;
const MAX_PATH = 20_000;
export const asStrokes = (v: unknown): string[] =>
  list(v, MAX_STROKES).filter((d): d is string => typeof d === 'string' && d.length <= MAX_PATH && /^M[\d\s.MQLe+-]*$/.test(d));
// Which of the pack's drawings it is (src/arcade/games/memory/pack.json).
export const asPackIndex = (v: unknown) => asInt(v, 0, 10_000);
export type PigOff = {
  attempt: number;
  players: string[];
  entry: number;
  drawings: Record<string, string[]>;
  // Each one's match, 0–100, once the result is in (null until then), and
  // who won (none: still tied).
  matches: Record<string, number> | null;
  winner: string;
};
export function asDrawings(v: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [k, d] of Object.entries(asObj(v)).slice(0, MAX_PLAYERS)) {
    const name = cleanName(k);
    if (name) out[name] = asStrokes(d);
  }
  return out;
}
export function asMatches(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, n] of Object.entries(asObj(v)).slice(0, MAX_PLAYERS)) {
    const name = cleanName(k);
    const m = asInt(n, 0, 100);
    if (name && m !== null) out[name] = m;
  }
  return out;
}
export function asPigOff(v: unknown): PigOff | null {
  const p = asObj(v);
  const attempt = asInt(p.attempt, 1, 100);
  const entry = asPackIndex(p.entry);
  const players = asNames(p.players);
  // Its results can have just one left in (the others tapped Leave game).
  if (attempt === null || entry === null || players.length < 1) return null;
  return {
    attempt,
    players,
    entry,
    drawings: asDrawings(p.drawings),
    matches: p.matches && typeof p.matches === 'object' ? asMatches(p.matches) : null,
    winner: cleanName(p.winner),
  };
}

// ---- In-game items (src/items/plays.ts) ----
// An ask's `req` (newReq); an item's id, which may be one this app doesn't
// know (a newer app's: the keeper turns an ask for it away, and a play of it
// is played by what it says it does); and why an ask was turned away.
// Anything else is nothing.
export const asReq = (v: unknown) => (typeof v === 'string' && /^[a-z0-9]{1,16}$/.test(v) ? v : '');
const asItemId = (v: unknown) => (typeof v === 'string' && /^item\.[a-zA-Z0-9]{1,32}$/.test(v) ? v : '');
const asAim = (v: unknown): Aim | null => (AIMS.includes(v as Aim) ? (v as Aim) : null);
// What a play's item does: an effect this app knows (src/items/catalog.ts
// EFFECTS), for a whole number of seconds, never none. Only time is ever
// taken away: mud and the widest brush last a while.
const MAX_EFFECT_SECONDS = 600;
function asEffect(v: unknown): Effect | null {
  const f = asObj(v);
  const seconds = asInt(f.seconds, -MAX_EFFECT_SECONDS, MAX_EFFECT_SECONDS);
  if (seconds === null || seconds === 0 || typeof f.type !== 'string' || !Object.keys(EFFECTS).includes(f.type)) return null;
  if (f.type !== 'time' && seconds < 0) return null;
  return { type: f.type, seconds } as Effect;
}
// How far a play moved each clock, by name (Play `seconds`): whole seconds,
// within what an item does. Anything else is left out.
function asMoves(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, n] of Object.entries(asObj(v)).slice(0, MAX_PLAYERS)) {
    const name = cleanName(k);
    const seconds = asInt(n, -MAX_EFFECT_SECONDS, MAX_EFFECT_SECONDS);
    if (name && seconds !== null) out[name] = seconds;
  }
  return out;
}
export const asRefusal = (v: unknown): Refusal | null => (REFUSALS.includes(v as Refusal) ? (v as Refusal) : null);
// The most plays a round can have: one a player a stage, far past any real game.
const MAX_PLAYS = 1000;

export function asAsk(v: unknown): Ask | null {
  const a = asObj(v);
  const req = asReq(a.req);
  const by = cleanName(a.by);
  const item = asItemId(a.item);
  const round = asRound(a.round);
  const stage = asStage(a.stage);
  if (!req || !by || !item || round === null || stage === null) return null;
  return { req, by, item, at: cleanName(a.at), round, stage };
}

export function asPlay(v: unknown): Play | null {
  const p = asObj(v);
  const req = asReq(p.req);
  const by = cleanName(p.by);
  const item = asItemId(p.item);
  const aim = asAim(p.aim);
  const effect = asEffect(p.effect);
  const on = asNames(p.on);
  const round = asRound(p.round);
  const stage = asStage(p.stage);
  if (!req || !by || !item || !aim || !effect || !on.length || round === null || stage === null) return null;
  return { req, by, item, aim, effect, on, seconds: asMoves(p.seconds), round, stage };
}
export const asPlays = (v: unknown): Play[] => list(v, MAX_PLAYS).map(asPlay).filter((p): p is Play => p !== null);

// Under the per-round scoring rule (./rules), who has lost this round's point
// and at which turn (`chain:cell`, or `chain:judge`).
function asDockedAt(v: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, w] of Object.entries(asObj(v)).slice(0, MAX_PLAYERS)) {
    const name = cleanName(k);
    if (name && typeof w === 'string' && /^\d{1,3}:(\d{1,3}|judge)$/.test(w)) out[name] = w;
  }
  return out;
}

// The whole game, as a caught-up phone sends it to one catching up (and the
// keeper saves it as the room's snapshot). Anything missing or malformed takes
// its starting value, as a fresh game would have it.
export function asState(v: unknown) {
  const st = asObj(v);
  const phase = PHASES.includes(st.phase as Phase) ? (st.phase as Phase) : 'lobby';
  return {
    to: st.to === '*' ? '*' : cleanName(st.to),
    phase,
    stage: asStage(st.stage) ?? 0,
    roster: asRoster(st.roster) ?? [],
    chains: asChains(st.chains) ?? [],
    scores: asScores(st.scores),
    target: asTarget(st.target) ?? 5,
    leader: cleanName(st.leader),
    round: asInt(st.round, 0, 100_000) ?? 0,
    revealIndex: asIndex(st.revealIndex) ?? 0,
    revealStep: asStage(st.revealStep) ?? 0,
    rulings: asRulings(st.rulings),
    // The game's scoring rules, null from an app that doesn't say (2.9.0,
    // which only knows the first: ./rules asRules), and under the per-round
    // rule who has lost this round's point, and where; whether someone has
    // stood in for the owner of the chain being judged.
    rules: asInt(st.rules, 1, 1000),
    docked: asNames(st.docked),
    dockedAt: asDockedAt(st.dockedAt),
    stoodIn: st.stoodIn === true,
    // The Pig Off on now, if any.
    pigOff: asPigOff(st.pigOff),
    // Whether the game has in-game items (none from an app that doesn't
    // know them), and the items used this round.
    items: st.items === true,
    plays: asPlays(st.plays),
    stageStartedAt: asTime(st.stageStartedAt),
    savedAt: asTime(st.savedAt),
    // When the clock stopped: the keeper went off screen, saving the game
    // (none while one is keeping it). If nobody carried on, the game is
    // picked up as it was then, its stage's time and all.
    pausedAt: asTime(st.pausedAt),
    // The sender's clock as it sent this (a snapshot has none: 0).
    sentAt: asTime(st.sentAt),
  };
}
export type GameState = ReturnType<typeof asState>;
