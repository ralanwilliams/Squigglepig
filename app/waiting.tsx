import React from 'react';
import { Stage } from '../src/components/Stage';
import { Logo, type ImageWindow } from '../src/components/Logo';
import { Heading } from '../src/components/Heading';
import { Countdown } from '../src/components/Countdown';
import { NoteCard } from '../src/components/NoteCard';
import { LeaveButton } from '../src/components/LeaveButton';
import { IMAGES } from '../src/assets/assets';
import { useGame } from '../src/state/GameContext';
import { TIMERS } from '../src/lib/timers';
import { useUi } from '../src/theme/responsive';

// squigglepig.gif (480 × 442) draws its pig inside a wide teal margin, unlike the
// PNG pigs which fill their frame edge to edge, and its thought cloud grows and
// bursts up-left of the ears.
//
// Two-pane: window the pig alone — body's left edge to the right edge, ear tips
// to the feet — which has the same aspect as the PNGs (≈ 954 : 900), so the pig
// lands at the same size and spot as on screen 8.
const PIG: ImageWindow = { x: 120 / 480, y: 100 / 442, w: 360 / 480, h: 342 / 442 };
// One column: the pane is only 377dp wide, so the burst would run off the left
// edge; window the pig AND the cloud instead. The pig comes out a little smaller.
const PIG_AND_CLOUD: ImageWindow = { x: 20 / 480, y: 45 / 442, w: 460 / 480, h: 397 / 442 };

// Names listed before the rest are counted ("and 3 more").
const NAMES = 6;

// Where a player lands after handing in their turn (or when spectating a round
// they aren't part of). While a round's prompts, or a drawing or guessing
// turn, are under way, it says who's still at it (and who of them is away),
// and how long until the last of them runs out of time (stageEndsAt: time
// items move it), which the keeper moves the game on by.
// Once everyone's in, that the game's moving on. Uses the shared two-pane
// Stage so the pig stays in the same spot as every other screen; the message
// and leave link sit on the right.
export default function Waiting() {
  const ui = useUi();
  const { phase, stillWorking, away, stageEndsAt } = useGame();
  const turn = phase === 'prompts' || phase === 'draw' || phase === 'caption';
  const seconds = phase === 'prompts' ? TIMERS.prompt : phase === 'draw' ? TIMERS.draw : TIMERS.caption;
  const label = phase === 'prompts' ? 'Still writing' : phase === 'draw' ? 'Still drawing' : 'Still guessing';
  const names = stillWorking.slice(0, NAMES).map((name) => (away.includes(name) ? `${name} (away)` : name));
  const more = stillWorking.length - names.length;
  return (
    <Stage
      focus={<Logo source={IMAGES.waiting} window={ui.twoPane ? PIG : PIG_AND_CLOUD} />}
      actions={
        <>
          <Heading>Please wait while the geniuses are at work.</Heading>
          {turn && stillWorking.length > 0 ? (
            <>
              {stageEndsAt > 0 ? (
                <Countdown seconds={seconds} until={stageEndsAt} />
              ) : null}
              <NoteCard label={label}>
                {names.join(', ') + (more > 0 ? ` and ${more} more` : '')}
              </NoteCard>
            </>
          ) : turn ? (
            <NoteCard label="Everyone's in">Moving on…</NoteCard>
          ) : null}
          <LeaveButton />
        </>
      }
    />
  );
}
