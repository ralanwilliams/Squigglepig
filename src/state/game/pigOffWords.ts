import { PIG_OFF_TRIES } from '../rules';

// What the Pig Off's screen (app/pigoff.tsx) says, as it breaks a tie at the
// end of a party game, or plays a round of a two-player game (`duel`: ../rules
// Two player). Apart from the screen so it can be tested
// (tests/pig-off-words.test.ts).

export type PigOffWords = {
  duel: boolean;
  attempt: number; // the Pig Off's go, or the two-player game's round
  players: string[]; // the ones in it, in the order they stood
  me: string; // this player ("you")
  scores: Record<string, number>;
  target: number; // the points to win
};

// "Ann", "Ann and Bob", "Ann, Bob and Cy".
export const list = (names: string[]) =>
  names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const called = (w: PigOffWords, name: string) => (name === w.me ? 'you' : name);
// Those in it, this player as "you".
export const namesOf = (w: PigOffWords) => list(w.players.map((n) => called(w, n)));

// A two-player game's score, this player first: "You 2 · Bob 1".
export function scoreLine(w: PigOffWords): string {
  const order = [...w.players].sort((a, b) => Number(b === w.me) - Number(a === w.me));
  return order.map((n) => `${capital(called(w, n))} ${w.scores[n] ?? 0}`).join(' · ');
}

// A two-player game's header, where a tie-break has the Pig Off's title: to
// its players it's a game of rounds, not a Pig Off, so nothing calls it one.
// The round, or before the first one starts, getting ready.
export const roundTitle = (attempt: number) => (attempt > 0 ? `Round ${attempt}` : 'Get ready…');

// The card on the announcement, before each go. (A two-player game's header
// already says which round it is: roundTitle.)
export function introCard(w: PigOffWords): { label: string; body: string } {
  if (w.duel) {
    return w.attempt > 1
      ? { label: 'Score', body: `${scoreLine(w)}. First to ${w.target} wins.` }
      : {
          label: 'How to play',
          body: `You each see a drawing for a moment, then draw it from memory. The closest match takes the round. First to ${w.target} wins!`,
        };
  }
  return w.attempt > 1
    ? { label: 'Still tied!', body: `Once more, just ${namesOf(w)}: a new drawing, the same rules.` }
    : { label: 'It’s a tie!', body: `${capital(namesOf(w))} each see a drawing for a moment, then draw it from memory. The closest match wins!` };
}

// While the others are still drawing, once this player has handed theirs in.
export function drawnLine(w: PigOffWords): string {
  if (!w.duel) return 'Drawn! Waiting for the others…';
  return `Drawn! Waiting for ${list(w.players.filter((n) => n !== w.me)) || 'the others'}…`;
}

// Whether this go ends the game with a winner: a tie-break won, or the round
// that takes a two-player game's winner to the points to win.
export function isFinale(w: PigOffWords, winner: string): boolean {
  if (!winner) return false;
  return !w.duel || (w.scores[winner] ?? 0) >= w.target;
}

// Whether the results end in the Pig Off's fireworks, the night falling into
// the scoreboard: a tie-break won. Never a two-player game: its winner is
// celebrated on the scoreboard as they chose to be (app/scoreboard.tsx), or
// not at all.
export const fireworksFor = (w: PigOffWords, winner: string) => !w.duel && isFinale(w, winner);

// What the results come to, under them. `still`: of the ones on the top
// match, those still in the room (a tie-break only goes again with them).
export function verdict(w: PigOffWords, winner: string, top: number, still: string[]): string {
  const who = (n: string) => (n === w.me ? 'You' : n);
  const wins = (n: string) => `${who(n)} ${n === w.me ? 'win' : 'wins'}`;
  if (w.duel) {
    if (!winner) return `Tied at ${top}%! Nobody scores this round. ${scoreLine(w)}`;
    if (isFinale(w, winner)) return `${wins(winner)} the game! ${scoreLine(w)}`;
    return `${who(winner)} ${winner === w.me ? 'take' : 'takes'} round ${w.attempt}! ${scoreLine(w)}`;
  }
  if (winner) return `${wins(winner)} the Pig Off! +1 point`;
  if (still.length === 1) return `${wins(still[0])}: the others have left.`;
  if (w.attempt >= PIG_OFF_TRIES || still.length === 0) {
    return `Still tied at ${top}%! ${capital(list(still.length ? still : w.players))} share the win.`;
  }
  return `Still tied at ${top}%! ${capital(list(still))} go again…`;
}
