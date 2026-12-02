import { DUEL_MAX_ROUNDS, PROTOCOL, duelWinner } from '../rules';
import type { Engine, EngineFns } from './engine';

// ---- Two player (../rules): a two-player room's game ----
// So far, the Pig Off (./pigOff.ts) played round after round to the points
// to win. Whoever taps Start sends 'duel' with the game, the points to win and
// the two players; every phone starts the game over (beginNewGame) and goes
// to the Pig Off's screen. The keeper starts each round, choosing its drawing,
// as it does each go of a Pig Off: with one phone choosing, the two players
// always see the same drawing, even when both tap New game at once.
export function installDuel(e: Engine) {
  const {
    modeRef,
    pigOffRef,
    roundRef,
    rosterRef,
    scoresRef,
    stageRef,
    targetRef,
    setRound,
    setRoster,
    setScores,
    setStage,
    setTurn,
  } = e;

  // Whether this room plays the two-player game: its mode, which never changes.
  const inDuel = () => modeRef.current === 'two';

  // Whoever started it (rounds.ts startGame), once the server has closed the
  // room to newcomers. The game is named, for the two-player games to come,
  // and takes a round one past the last game's (../rules verdictForDuel), so
  // nothing the last game sent late is taken for this one's.
  const sendDuel = (target: number) => {
    e.send('duel', { game: 'pigoff', target, players: e.orderedNames(), round: roundRef.current + 1, v: PROTOCOL });
  };

  // Every phone: a new two-player game at 0–0, on the Pig Off's screen until
  // the keeper starts its first round (duelNext), a moment later.
  const onDuel = (target: number, players: string[], round: number) => {
    e.beginNewGame(target);
    scoresRef.current = Object.fromEntries(players.map((n) => [n, 0]));
    setScores({ ...scoresRef.current });
    e.addGameNames(players);
    roundRef.current = round;
    setRound(round);
    rosterRef.current = players;
    setRoster(players);
    stageRef.current = 0; // the Pig Off's attempt: no round yet
    setStage(0);
    setTurn(null);
    e.go('/pigoff');
    e.beginStage('pigoff');
    e.changed();
    duelNext();
  };

  // The keeper (or a phone standing in for it: ./clock.ts), as a game starts
  // and when a round's results have had their time: the game is over if one
  // of them has reached the points to win (or one has left, or it's run to
  // DUEL_MAX_ROUNDS); otherwise the next round, both players, a new drawing.
  const duelNext = () => {
    if (!e.actsForClock()) return;
    const po = pigOffRef.current;
    if (po && !po.matches) return; // a round is still on
    const players = e.orderedNames();
    const round = po?.attempt ?? 0;
    const over = players.length < 2 || !!duelWinner(scoresRef.current, targetRef.current, players) || round >= DUEL_MAX_ROUNDS;
    if (over) e.endGame(roundRef.current);
    else e.startPigOff(players, round + 1);
  };

  Object.assign(e, { inDuel, sendDuel, onDuel, duelNext } satisfies Partial<EngineFns>);
}
