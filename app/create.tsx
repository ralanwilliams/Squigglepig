import React, { useState } from 'react';
import { View } from 'react-native';
import { Stage } from '../src/components/Stage';
import { Logo } from '../src/components/Logo';
import { PigButton } from '../src/components/PigButton';
import { PigInput } from '../src/components/PigInput';
import { Hint } from '../src/components/Hint';
import { SegmentedControl } from '../src/components/SegmentedControl';
import { IMAGES } from '../src/assets/assets';
import { MAX_PLAYERS, MIN_PLAYERS, NAME_MAX } from '../src/state/GameContext';
import { useRoomEntry } from '../src/state/useRoomEntry';
import { useLastName } from '../src/lib/useLastName';
import type { RoomMode } from '../src/lib/rooms';
import { useUi } from '../src/theme/responsive';

// Create a new game (was pages/CreateGame.js). The server makes the room and
// its code (supabase/rooms.sql), so no two rooms ever share one. Which kind of
// room comes first: Party game (the default) or Two player, with a line under
// the choice saying who it's for; a room keeps its kind for good, and
// everyone who joins gets it from the room. Then the name, which starts with
// the name last played under (src/lib/useLastName.ts), and going in is Join's
// way too (src/state/useRoomEntry.ts).

// The kinds of room Create makes (src/lib/rooms.ts RoomMode), and who each is for.
const MODES = [
  { value: 'party', label: 'Party game', who: `${MIN_PLAYERS} to ${MAX_PLAYERS} players, each on their own phone` },
  { value: 'two', label: 'Two player', who: 'You and one friend, head to head' },
] as const satisfies readonly { value: RoomMode; label: string; who: string }[];

// Secret switches typed as the username: an exact phrase (case and outer
// spaces ignored) runs its action instead of becoming the name, and the field
// clears. None at the moment — add entries as `'phrase': () => { … }` (a
// showToast from src/components/Toast is a good way to confirm it worked).
const SWITCHES: Record<string, () => void> = {};

export default function Create() {
  const ui = useUi();
  const [mode, setMode] = useState<RoomMode>('party');
  const [name, setName] = useLastName();
  const { busy, enter } = useRoomEntry(3500);
  const who = MODES.find((m) => m.value === mode)?.who;

  const onChangeName = (text: string) => {
    const action = SWITCHES[text.trim().toLowerCase()];
    if (!action) {
      setName(text);
      return;
    }
    setName('');
    action();
  };

  return (
    <Stage
      menu
      focus={<Logo source={IMAGES.home} />}
      actions={
        <>
          {/* The choice and its line, closer to each other than to the rest. */}
          <View style={{ gap: ui.sp(6) }}>
            <SegmentedControl label="Game" segments={MODES} value={mode} onChange={setMode} />
            <Hint>{who}</Hint>
          </View>
          <PigInput placeholder="Player Name" value={name} onChangeText={onChangeName} maxLength={NAME_MAX} />
          <PigButton name={busy ? 'Creating…' : 'Create'} onPress={() => enter(null, name, mode)} />
        </>
      }
    />
  );
}
